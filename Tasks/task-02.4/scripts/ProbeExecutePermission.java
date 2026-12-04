import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * task-02.4 只读探针：核对「执行」相关权限在实库里的分布。
 *
 * <p>目的：确认执行入口所需的 task:execute 权限有没有角色拥有，
 * 以及 template:* / task:* 各权限的角色归属 —— 决定规则列表的「执行」按钮能不能直接接后端。</p>
 * <p>只读：全部 SELECT。</p>
 */
public class ProbeExecutePermission {

    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection conn = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", "Huike@2406")) {
            conn.setReadOnly(true);

            System.out.println("=== 1) sys_menu 里 task / template / judgement 相关权限码 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT perms, menu_name, menu_type FROM FLIGHT.sys_menu "
                                    + "WHERE perms IS NOT NULL AND perms <> '' "
                                    + "AND (perms LIKE '%task%' OR perms LIKE '%template%' OR perms LIKE '%judgement%') "
                                    + "ORDER BY perms")) {
                while (rs.next()) {
                    System.out.printf("  %-34s %-28s type=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3));
                }
            }

            System.out.println("=== 2) 各权限码被哪些角色拥有（role_key） ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT m.perms, r.role_key, r.role_name "
                                    + "FROM FLIGHT.sys_menu m "
                                    + "JOIN FLIGHT.sys_role_menu rm ON rm.menu_id = m.menu_id "
                                    + "JOIN FLIGHT.sys_role r ON r.role_id = rm.role_id "
                                    + "WHERE m.perms IS NOT NULL AND m.perms <> '' "
                                    + "AND (m.perms LIKE '%task%' OR m.perms LIKE '%template%' OR m.perms LIKE '%judgement%') "
                                    + "ORDER BY m.perms, r.role_key")) {
                while (rs.next()) {
                    System.out.printf("  %-34s → %-14s %s%n", rs.getString(1), rs.getString(2), rs.getString(3));
                }
            }

            System.out.println("=== 3) 全部角色 ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT role_key, role_name, status FROM FLIGHT.sys_role ORDER BY role_key")) {
                while (rs.next()) {
                    System.out.printf("  %-14s %-20s status=%s%n", rs.getString(1), rs.getString(2), rs.getString(3));
                }
            }
        }
    }
}
