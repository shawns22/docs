import java.sql.*;
public class ProbeCols {
  public static void main(String[] a) throws Exception {
    Class.forName("dm.jdbc.driver.DmDriver");
    try (Connection c = DriverManager.getConnection("jdbc:dm://localhost:5237","SYSDBA",System.getenv("DM_PASSWORD"))) {
      c.setReadOnly(true);
      for (String t : new String[]{"FP_RULE_PROJECT","FP_TEMPLATE","FP_TEMPLATE_RULE","FP_TEMPLATE_STAGE","FP_TEMPLATE_RULE_STAGE"}) {
        System.out.println("=== " + t + " ===");
        try (Statement s = c.createStatement();
             ResultSet rs = s.executeQuery("SELECT column_name, data_type FROM all_tab_columns WHERE owner='FLIGHT' AND table_name='"+t+"' ORDER BY column_id")) {
          while (rs.next()) System.out.printf("  %-28s %s%n", rs.getString(1), rs.getString(2));
        }
      }
    }
  }
}
