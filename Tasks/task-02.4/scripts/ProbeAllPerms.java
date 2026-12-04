import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

public class ProbeAllPerms {
    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection conn = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", "Huike@2406")) {
            conn.setReadOnly(true);
            System.out.println("=== sys_menu 全部权限码 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT perms, menu_name, menu_type, visible, status FROM FLIGHT.sys_menu "
                                    + "WHERE perms IS NOT NULL AND perms <> '' ORDER BY menu_type, perms")) {
                int n = 0;
                while (rs.next()) {
                    n++;
                    System.out.printf("  %-30s %-24s type=%s visible=%s status=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5));
                }
                System.out.println("  有权限码的菜单数 = " + n);
            }
            System.out.println("=== sys_menu 总行数 / 类型分布 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT menu_type, COUNT(*) FROM FLIGHT.sys_menu GROUP BY menu_type ORDER BY menu_type")) {
                while (rs.next()) System.out.printf("  type=%s count=%d%n", rs.getString(1), rs.getLong(2));
            }
        }
    }
}
