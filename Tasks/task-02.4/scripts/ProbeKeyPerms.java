import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.sql.PreparedStatement;

public class ProbeKeyPerms {
    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection conn = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", "Huike@2406")) {
            conn.setReadOnly(true);
            String[] codes = {"task:view","task:execute","task:submit","template:view","template:edit",
                              "result:view","icd:view","report:view","judgement:task:add","judgement:task:query"};
            for (String c : codes) {
                try (PreparedStatement ps = conn.prepareStatement(
                        "SELECT COUNT(*) FROM FLIGHT.sys_menu WHERE perms = ?")) {
                    ps.setString(1, c);
                    try (ResultSet rs = ps.executeQuery()) {
                        rs.next();
                        System.out.printf("  %-22s sys_menu 命中 %d 条%n", c, rs.getLong(1));
                    }
                }
            }
        }
    }
}
