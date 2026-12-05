import java.sql.*;

public class ProbeStageCatalog {
    public static void main(String[] a) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection c = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", System.getenv("DM_PASSWORD"))) {
            c.setReadOnly(true);

            System.out.println("=== A) 越界 stage_id 实际属于哪个阶段模板 ===");
            String q1 = "SELECT rs.stage_id, s.template_id, s.stage_name "
                    + "FROM FLIGHT.fp_template_rule_stage rs "
                    + "JOIN FLIGHT.fp_template_rule r ON r.rule_id = rs.rule_id "
                    + "LEFT JOIN FLIGHT.fp_template_stage s ON s.stage_id = rs.stage_id "
                    + "WHERE r.template_id IN (386719096890200064, 385973378248347648, 386727681409945600, 386727685604249600) "
                    + "GROUP BY rs.stage_id, s.template_id, s.stage_name ORDER BY rs.stage_id";
            try (Statement s = c.createStatement(); ResultSet rs = s.executeQuery(q1)) {
                while (rs.next()) {
                    System.out.printf("  stage_id=%-20s 所属阶段模板=%-20s name='%s'%n",
                            rs.getString(1), rs.getString(2), rs.getString(3));
                }
            }

            System.out.println("\n=== B) 绑定阶段模板里的阶段（validateRuleStageBindings 的合法集合）===");
            long[] tpls = {385974571582361600L, 386470709393625088L};
            for (long tpl : tpls) {
                try (PreparedStatement ps = c.prepareStatement(
                        "SELECT stage_id, stage_name FROM FLIGHT.fp_template_stage WHERE template_id = ? ORDER BY stage_id")) {
                    ps.setLong(1, tpl);
                    try (ResultSet rs = ps.executeQuery()) {
                        int n = 0;
                        System.out.println("  -- 阶段模板 " + tpl + " --");
                        while (rs.next()) {
                            n++;
                            System.out.printf("     stage_id=%-20s name='%s'%n", rs.getString(1), rs.getString(2));
                        }
                        if (n == 0) System.out.println("     (无阶段行)");
                    }
                }
            }

            System.out.println("\n=== C) fp_template_stage 的 template_id 分布 ===");
            try (Statement s = c.createStatement();
                    ResultSet rs = s.executeQuery(
                            "SELECT template_id, COUNT(*) FROM FLIGHT.fp_template_stage GROUP BY template_id ORDER BY 2 DESC")) {
                while (rs.next()) System.out.printf("  template_id=%-22s stages=%d%n", rs.getString(1), rs.getLong(2));
            }

            System.out.println("\n=== D) fp_rule_project 清单（stage_template_id = 绑定；为空 = 绑定已被清掉）===");
            try (Statement s = c.createStatement();
                    ResultSet rs = s.executeQuery(
                            "SELECT project_id, name, stage_template_id, is_deleted FROM FLIGHT.fp_rule_project ORDER BY project_id")) {
                while (rs.next()) {
                    System.out.printf("  project_id=%-20s name='%-24s' stage_template_id=%-20s is_deleted=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4));
                }
            }
        }
    }
}
