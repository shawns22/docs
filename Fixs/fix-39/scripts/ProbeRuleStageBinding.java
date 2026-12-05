import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * fix-39 只读探针：核对「规则 ↔ 阶段引用」的库内真值。
 *
 * <p>只读：全部 SELECT，不做任何写操作。</p>
 */
public class ProbeRuleStageBinding {

    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection conn = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", System.getenv("DM_PASSWORD"))) {
            conn.setReadOnly(true);

            System.out.println("=== 1) fp_template_rule_stage 总行数 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM FLIGHT.fp_template_rule_stage")) {
                rs.next();
                System.out.println("  关联行数 = " + rs.getLong(1));
            }

            System.out.println("\n=== 2) 判读模板清单：模板自带的 stage_template_id vs 所属工程的 stage_template_id ===");
            String tplSql =
                    "SELECT t.template_id, t.template_name, t.template_type, t.visibility, t.project_id, "
                    + "       t.stage_template_id tpl_stage_tpl, p.stage_template_id prj_stage_tpl "
                    + "FROM FLIGHT.fp_template t "
                    + "LEFT JOIN FLIGHT.fp_rule_project p ON p.project_id = t.project_id "
                    + "WHERE t.template_type <> 'stage' "
                    + "ORDER BY t.template_id";
            try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(tplSql)) {
                while (rs.next()) {
                    String tpl = rs.getString(6);
                    String prj = rs.getString(7);
                    String flag = (tpl == null && prj != null) ? "  <== 模板无绑定、工程有"
                            : (tpl != null && prj == null) ? "  <== 模板有绑定、工程无"
                            : (tpl != null && !tpl.equals(prj)) ? "  <== 两者不一致" : "";
                    System.out.printf("  template_id=%-20s name=%-26s type=%-11s vis=%-8s project_id=%-10s tpl_stage_tpl=%-20s prj_stage_tpl=%-20s%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), tpl, prj, flag);
                }
            }

            System.out.println("\n=== 3) 每个判读模板：规则数 / 阶段关联行数 ===");
            String cntSql =
                    "SELECT t.template_id, t.template_name, "
                    + "  (SELECT COUNT(*) FROM FLIGHT.fp_template_rule r WHERE r.template_id = t.template_id) rule_cnt, "
                    + "  (SELECT COUNT(*) FROM FLIGHT.fp_template_rule_stage rs "
                    + "     JOIN FLIGHT.fp_template_rule r ON r.rule_id = rs.rule_id "
                    + "    WHERE r.template_id = t.template_id) binding_cnt "
                    + "FROM FLIGHT.fp_template t "
                    + "WHERE t.template_type <> 'stage' "
                    + "ORDER BY t.template_id";
            try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(cntSql)) {
                while (rs.next()) {
                    long rc = rs.getLong(3), bc = rs.getLong(4);
                    System.out.printf("  template_id=%-20s name=%-26s rules=%-4d bindings=%-4d%s%n",
                            rs.getString(1), rs.getString(2), rc, bc,
                            rc > 0 && bc == 0 ? "   <== 有规则但零关联（保存时被清空）" : "");
                }
            }

            System.out.println("\n=== 4) 越界核对：规则绑定的阶段是否属于该模板绑定的 stage_template ===");
            String chkSql =
                    "SELECT r.template_id rule_tpl, t.stage_template_id tpl_stage_tpl, "
                    + "       p.stage_template_id prj_stage_tpl, COUNT(*) bad_cnt "
                    + "FROM FLIGHT.fp_template_rule_stage rs "
                    + "JOIN FLIGHT.fp_template_rule r ON r.rule_id = rs.rule_id "
                    + "JOIN FLIGHT.fp_template t ON t.template_id = r.template_id "
                    + "LEFT JOIN FLIGHT.fp_rule_project p ON p.project_id = t.project_id "
                    + "WHERE NOT EXISTS (SELECT 1 FROM FLIGHT.fp_template_stage s "
                    + "                   WHERE s.stage_id = rs.stage_id "
                    + "                     AND s.template_id = COALESCE(p.stage_template_id, t.stage_template_id)) "
                    + "GROUP BY r.template_id, t.stage_template_id, p.stage_template_id "
                    + "ORDER BY r.template_id";
            try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(chkSql)) {
                int n = 0;
                while (rs.next()) {
                    n++;
                    System.out.printf("  rule_tpl=%-20s tpl_stage_tpl=%-20s prj_stage_tpl=%-20s 越界=%d%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getLong(4));
                }
                if (n == 0) System.out.println("  无越界关联");
            }

            System.out.println("\n=== 5) 绑定关系明细（前 30 行）===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT rs.rule_id, rs.stage_id, r.template_id rule_tpl, r.rule_name, "
                                    + "       s.template_id stage_tpl, s.stage_name "
                                    + "FROM FLIGHT.fp_template_rule_stage rs "
                                    + "LEFT JOIN FLIGHT.fp_template_rule r ON r.rule_id = rs.rule_id "
                                    + "LEFT JOIN FLIGHT.fp_template_stage s ON s.stage_id = rs.stage_id "
                                    + "ORDER BY r.template_id, rs.rule_id, rs.stage_id")) {
                int n = 0;
                while (rs.next() && n < 30) {
                    n++;
                    System.out.printf("  rule_id=%-20s -> stage_id=%-20s | rule_tpl=%-20s '%s' | stage_tpl=%-20s '%s'%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                            rs.getString(5), rs.getString(6),
                            rs.getString(5) == null ? "  <== 阶段已不存在" : "");
                }
            }

            System.out.println("\n=== 6) 阶段模板清单 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT template_id, template_name, template_type, status, stage_template_id "
                                    + "FROM FLIGHT.fp_template WHERE template_type = 'stage' ORDER BY template_id")) {
                while (rs.next()) {
                    System.out.printf("  template_id=%-20s name=%-26s type=%-7s vis=%-8s stage_template_id=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5));
                }
            }
        }
    }
}
