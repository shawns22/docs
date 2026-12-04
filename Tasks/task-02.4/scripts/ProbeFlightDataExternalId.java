import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * task-02.4 只读探针：核对「数据列表行 → 飞参数据」的映射键。
 *
 * <p>目的：证明 ClickHouse DATA_INFO.data_id ≡ 达梦 fp_flight_data.EXTERNAL_DATA_ID，
 * 从而判定「给 /task-files/page 的 item 补 flightDataId」是可行且不需要新表新接口的。</p>
 * <p>只读：全部 SELECT。DATA_INFO 一侧的值取自运行中的后端接口
 * （GET /task-files/page 返回的 items[].dataId）。</p>
 */
public class ProbeFlightDataExternalId {

    public static void main(String[] args) throws Exception {
        Class.forName("dm.jdbc.driver.DmDriver");
        try (Connection conn = DriverManager.getConnection("jdbc:dm://localhost:5237", "SYSDBA", "Huike@2406")) {
            conn.setReadOnly(true);

            System.out.println("=== 1) fp_flight_data 的 id 对照 ===");
            System.out.println("    flight_data_id = 提交接口要的 Long");
            System.out.println("    external_data_id = ClickHouse DATA_INFO.data_id（UUID 字符串）");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT flight_data_id, external_data_id, data_name, plane_type_code, "
                                    + "plane_code, icd_version, status FROM FLIGHT.fp_flight_data "
                                    + "ORDER BY flight_data_id")) {
                while (rs.next()) {
                    System.out.printf("    flight_data_id=%s%n      external_data_id=%s%n      name=%s  plane=%s  code=%s  icd=%s  status=%s%n",
                            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                            rs.getString(5), rs.getString(6), rs.getString(7));
                }
            }

            System.out.println("=== 2) 现有反查方法（代码里已有）验证 ===");
            System.out.println("    FlightDataRegistrationMapper.selectByExternalDataId(externalDataId)");
            System.out.println("    → SELECT flight_data_id, status FROM fp_flight_data WHERE external_data_id = ?");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT external_data_id, flight_data_id FROM FLIGHT.fp_flight_data "
                                    + "WHERE external_data_id IS NOT NULL AND external_data_id <> ''")) {
                while (rs.next()) {
                    System.out.printf("    external_data_id=%s ⇒ flight_data_id=%s%n",
                            rs.getString(1), rs.getString(2));
                }
            }

            System.out.println("=== 3) 有多少行还没被登记（external_data_id 为空） ===");
            try (Statement st = conn.createStatement();
                    ResultSet rs = st.executeQuery(
                            "SELECT COUNT(*) total, "
                                    + "SUM(CASE WHEN external_data_id IS NULL OR external_data_id = '' THEN 1 ELSE 0 END) unmapped "
                                    + "FROM FLIGHT.fp_flight_data")) {
                rs.next();
                System.out.printf("    总行数=%d  未映射=%d%n", rs.getLong(1), rs.getLong(2));
            }
        }
    }
}
