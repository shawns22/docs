import java.sql.*;
public class ProbeOrphans {
  public static void main(String[] a) throws Exception {
    Class.forName("dm.jdbc.driver.DmDriver");
    try (Connection c = DriverManager.getConnection("jdbc:dm://localhost:5237","SYSDBA",System.getenv("DM_PASSWORD"))) {
      c.setReadOnly(true);
      String[] qs = {
        "孤儿绑定行（rule_id 已不存在）", "SELECT COUNT(*) FROM FLIGHT.fp_template_rule_stage rs WHERE NOT EXISTS (SELECT 1 FROM FLIGHT.fp_template_rule r WHERE r.rule_id = rs.rule_id)",
        "悬空绑定行（stage_id 已不存在）", "SELECT COUNT(*) FROM FLIGHT.fp_template_rule_stage rs WHERE NOT EXISTS (SELECT 1 FROM FLIGHT.fp_template_stage s WHERE s.stage_id = rs.stage_id)",
        "绑定行总数", "SELECT COUNT(*) FROM FLIGHT.fp_template_rule_stage",
        "385974571582361600 在 fp_template 中", "SELECT template_id, template_name, template_type, is_deleted FROM FLIGHT.fp_template WHERE template_id = 385974571582361600",
        "project_id 为空且 template_type=judgement 的模板数", "SELECT COUNT(*) FROM FLIGHT.fp_template WHERE template_type = 'judgement' AND project_id IS NULL AND is_deleted = 0",
        "其中 fp_template.stage_template_id 有值的", "SELECT COUNT(*) FROM FLIGHT.fp_template WHERE template_type = 'judgement' AND project_id IS NULL AND is_deleted = 0 AND stage_template_id IS NOT NULL",
        "有规则但零关联的判读模板", "SELECT COUNT(*) FROM FLIGHT.fp_template t WHERE t.template_type='judgement' AND t.is_deleted=0 AND EXISTS (SELECT 1 FROM FLIGHT.fp_template_rule r WHERE r.template_id=t.template_id) AND NOT EXISTS (SELECT 1 FROM FLIGHT.fp_template_rule r JOIN FLIGHT.fp_template_rule_stage rs ON rs.rule_id=r.rule_id WHERE r.template_id=t.template_id)"
      };
      for (int i = 0; i < qs.length; i += 2) {
        try (Statement s = c.createStatement(); ResultSet rs = s.executeQuery(qs[i+1])) {
          System.out.println("=== " + qs[i] + " ===");
          while (rs.next()) {
            ResultSetMetaData md = rs.getMetaData();
            StringBuilder sb = new StringBuilder("  ");
            for (int k = 1; k <= md.getColumnCount(); k++) sb.append(md.getColumnName(k)).append('=').append(rs.getString(k)).append("  ");
            System.out.println(sb);
          }
        }
      }
    }
  }
}
