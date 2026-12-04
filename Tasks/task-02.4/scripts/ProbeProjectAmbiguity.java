import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * task-02.4 只读探针：核对「按机型自动关联规则工程」的歧义度。
 *
 * <p>目的：量化一个机型下有多少个未删除的规则工程，以及它们绑定机型/ICD 版本的情况，
 * 为 D2-a（自动关联到哪个工程）提供实库依据。</p>
 * <p>只读：全部 SELECT。</p>
 */
public class ProbeProjectAmbiguity {

    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection conn = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", "Huike@2406")) {
            conn.setReadOnly(true);

            System.out.println("=== 1) 机型 → 未删除工程数（自动关联歧义度） ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT p.air_id, a.air_code, a.air_name, COUNT(*) cnt "
                                    + "FROM FLIGHT.fp_rule_project p "
                                    + "LEFT JOIN FLIGHT.air_plane a ON a.id = p.air_id "
                                    + "WHERE p.is_deleted = 0 GROUP BY p.air_id, a.air_code, a.air_name")) {
                while (rs.next()) {
                    System.out.printf("  air_id=%-8s air_code=%-14s name=%-14s 工程数=%d  ⇒ %s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getLong(4),
                            rs.getLong(4) == 1 ? "唯一 ⇒ 可自动关联" : "多个 ⇒ 按机型无法自动确定");
                }
            }

            System.out.println("=== 2) (机型, ICD版本) 组合能否唯一确定工程 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT air_id, icd_version_id, COUNT(*) cnt "
                                    + "FROM FLIGHT.fp_rule_project WHERE is_deleted = 0 "
                                    + "GROUP BY air_id, icd_version_id ORDER BY cnt DESC")) {
                while (rs.next()) {
                    System.out.printf("  (air_id=%-8s, icd_version_id=%-8s) 工程数=%d  ⇒ %s%n",
                            rs.getString(1), rs.getString(2), rs.getLong(3),
                            rs.getLong(3) == 1 ? "唯一" : "仍不唯一 ⇒ 加 ICD 版本也不够");
                }
            }

            System.out.println("=== 3) 机型清单 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery("SELECT id, air_code, air_name FROM FLIGHT.air_plane ORDER BY id")) {
                while (rs.next()) System.out.printf("  id=%-8s air_code=%-14s name=%s%n",
                        rs.getString(1), rs.getString(2), rs.getString(3));
            }
        }
    }
}
