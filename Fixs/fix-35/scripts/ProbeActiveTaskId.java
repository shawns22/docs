import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * fix-35 只读探针：核对「活跃任务 id」口径。
 *
 * <p>目的：证明 /task-files/page 的 activeTaskId 能取到值，且与 taskId（最新已完成）口径不同。</p>
 * <p>只读：全部 SELECT，不做任何写操作。</p>
 */
public class ProbeActiveTaskId {

    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        String url = "jdbc:dm://localhost:5237";
        try (Connection conn = DriverManager.getConnection(url, "SYSDBA", "Huike@2406")) {
            conn.setReadOnly(true);

            System.out.println("=== 1) fp_judgement_task 按状态分布 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT status, COUNT(*) cnt FROM FLIGHT.fp_judgement_task GROUP BY status ORDER BY cnt DESC")) {
                while (rs.next()) {
                    System.out.printf("  status=%-12s count=%d%n", rs.getString(1), rs.getLong(2));
                }
            }

            System.out.println("=== 2) 活跃任务（PENDING/RUNNING/CANCELLING）= activeTaskId 的来源 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT task_id, data_id, status, current_phase, created_time "
                                    + "FROM FLIGHT.fp_judgement_task "
                                    + "WHERE status IN ('PENDING','RUNNING','CANCELLING') "
                                    + "ORDER BY created_time DESC")) {
                int n = 0;
                while (rs.next()) {
                    n++;
                    System.out.printf("  task_id=%-20s data_id=%-38s status=%-11s phase=%-16s created=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5));
                }
                System.out.println("  活跃行数 = " + n);
            }

            System.out.println("=== 3) 同一 data_id 的「活跃任务」与「最新已完成任务」对照（= taskId 口径） ===");
            String sql = "SELECT a.data_id, a.task_id active_task, c.task_id latest_completed "
                    + "FROM (SELECT data_id, task_id FROM FLIGHT.fp_judgement_task "
                    + "      WHERE status IN ('PENDING','RUNNING','CANCELLING')) a "
                    + "LEFT JOIN (SELECT data_id, task_id FROM FLIGHT.fp_judgement_task "
                    + "      WHERE status = 'COMPLETED' "
                    + "      AND task_id = (SELECT MAX(t2.task_id) FROM FLIGHT.fp_judgement_task t2 "
                    + "                     WHERE t2.data_id = FLIGHT.fp_judgement_task.data_id "
                    + "                       AND t2.status = 'COMPLETED')) c "
                    + "  ON c.data_id = a.data_id";
            try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(sql)) {
                int n = 0;
                while (rs.next()) {
                    n++;
                    System.out.printf("  data_id=%-38s 活跃=%-20s 最新已完成=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3));
                }
                System.out.println("  对照行数 = " + n);
            }

            System.out.println("=== 4) judgeStatus=judging 的判定依据：有活跃任务即 judging ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT data_id, SUM(CASE WHEN status IN ('PENDING','RUNNING','CANCELLING') THEN 1 ELSE 0 END) active_cnt, "
                                    + "       SUM(CASE WHEN status='COMPLETED' THEN 1 ELSE 0 END) completed_cnt "
                                    + "FROM FLIGHT.fp_judgement_task GROUP BY data_id")) {
                while (rs.next()) {
                    System.out.printf("  data_id=%-38s active=%d completed=%d  ⇒ judgeStatus=%s%n",
                            rs.getString(1), rs.getLong(2), rs.getLong(3),
                            rs.getLong(2) > 0 ? "judging" : (rs.getLong(3) > 0 ? "judged" : "unjudged"));
                }
            }
        }
    }
}
