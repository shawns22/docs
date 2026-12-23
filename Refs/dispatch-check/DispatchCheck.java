import java.io.*;
import java.sql.*;
import java.time.*;
import java.util.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** JDK 17. Only the four SELECT statements bundled in the jar are executed. */
public class DispatchCheck {
    static final PrintStream out = System.out;
    static final Map<String,List<Map<String,String>>> tables = new LinkedHashMap<>();
    static boolean partial;
    static String safe(String s) {
        if (s == null) return "-";
        return s.replaceAll("\\p{Cntrl}", " ")
                .replaceAll("(?i)(password|passwd|token|authorization|secret)\\s*[:=]\\s*\\S+", "$1=***");
    }
    static Map<String,String> find(String table,String col,String value) {
        return tables.getOrDefault(table,List.of()).stream()
                .filter(r -> value.equals(r.get(col))).findFirst().orElse(Map.of());
    }
    static void query(Connection c,String section,String sql) {
        out.println("\n[" + section + "]");
        List<Map<String,String>> rows = new ArrayList<>();
        try (Statement st=c.createStatement()) {
            st.setQueryTimeout(15);
            long start=System.currentTimeMillis();
            try (ResultSet r=st.executeQuery(sql)) {
                var md=r.getMetaData();
                List<String> names=new ArrayList<>();
                for(int i=1;i<=md.getColumnCount();i++)
                    names.add(md.getColumnLabel(i).toLowerCase(Locale.ROOT));
                out.println(String.join("\t",names));
                while(r.next()) {
                    Map<String,String> row=new LinkedHashMap<>();
                    for(int i=1;i<=names.size();i++) row.put(names.get(i-1),r.getString(i));
                    rows.add(row);
                    out.println(String.join("\t",row.values().stream().map(DispatchCheck::safe).toList()));
                    if(section.equals("clock")) {
                        long end=System.currentTimeMillis();
                        long db=Timestamp.valueOf(row.get("dm_utc")).toLocalDateTime()
                                .toInstant(ZoneOffset.UTC).toEpochMilli();
                        out.printf("采集端 UTC=%s，达梦减采集端=%+d ms，查询往返=%d ms%n",
                                Instant.ofEpochMilli(end),db-(start+(end-start)/2),end-start);
                        out.println("正数表示达梦快。仅在实际调度节点采集才代表该节点，误差受往返耗时影响。");
                    }
                }
            }
            tables.put(section,rows);
            if(rows.isEmpty()) out.println("（无记录）");
        } catch(Exception e) {
            partial=true;
            out.println("查询失败，请核对驱动、表字段及权限：" + safe(e.getMessage()));
        }
    }
    static Long gap(String title,String from,String to) {
        if(from==null || to==null) {
            out.println(title+"：缺少时间戳");
            return null;
        }
        long ms=Duration.between(Timestamp.valueOf(from).toLocalDateTime(),
                Timestamp.valueOf(to).toLocalDateTime()).toMillis();
        out.println(title+"："+ms+" ms"+(ms<0?"（负值，先核对时区及各节点时钟）":""));
        return ms;
    }
    static void report(String task) {
        out.println("\n[首阶段定位] "+task);
        var stage=find("stage","task_id",task);
        var created=find("events","event_key","TASK_CREATED:"+task);
        var attempt=find("attempts","attempt_no","1");
        String source=stage.get("source_task_id");
        if(source!=null && !source.equals(task)) {
            out.println("来源任务："+source+"，请用该 ID 单独复查。共享结果为空且来源仍在运行时可能等待来源。");
        }
        if(!tables.containsKey("events") || !tables.containsKey("attempts")) {
            out.println("证据不完整，不能判断等待环节。");
            return;
        }
        String t0=created.get("event_created_at");
        if(t0==null) out.println("未见 TASK_CREATED，请核对任务 ID、业务库、事务提交和数据保留周期。");
        gap("历史达梦步骤创建 − 提交应用事件创建（非调度节点实时时差）",t0,stage.get("step_created_by_dm"));
        if(attempt.isEmpty()) {
            if (!created.isEmpty() && tables.get("events").size()==1)
                out.println("仅见创建事件。检查调度节点时钟、共享来源、扫描候选积压、锁等待及派发事务回滚。");
            else out.println("未找到首阶段第 1 次尝试，不用其他阶段或重试代替。");
            return;
        }
        String key="STEP_DISPATCHED:"+attempt.get("attempt_id");
        var first=find("events","event_key",key);
        if(first.isEmpty()) {
            out.println("未匹配到 "+key+"，检查数据保留、跨查询状态变化或版本差异，稍后重新采集。");
            return;
        }
        out.println("首派发 "+key+"，eventId="+first.get("event_id")+"，topic="+safe(first.get("topic_name")));
        String t1=first.get("event_created_at"), t2=first.get("kafka_published_at"),
                t3=first.get("inbox_received_at"), t4=attempt.get("started_time");
        Long[] times={gap("任务创建 → 首派发创建",t0,t1),gap("首派发创建 → 发布回写",t1,t2),
                gap("发布回写 → Inbox 接收",t2,t3),gap("Inbox 接收 → worker 启动",t3,t4)};
        gap("首派发创建 → Inbox 接收",t1,t3);
        String[] parts={"调度、时钟与共享等待","Outbox、Kafka 确认与达梦回写","消费组、监听器与 Inbox 入库","worker 领取与执行尝试"};
        int max=-1;
        for(int i=0;i<times.length;i++) if(times[i]!=null && times[i]>0 && (max<0 || times[i]>times[max])) max=i;
        if(max>=0) out.println("已测最长正间隔："+parts[max]+"（"+times[max]+" ms，仅定位，不代表异常）");
        if(t2==null) out.println("缺发布回写时间，检查投递状态、重试及回写失败；不能据此断言消息未发送。");
        if(t3==null && t2!=null) out.println("未见 Inbox，请对照两次消费组快照和监听器日志。");
        if(t3!=null && t4==null) out.println("未见领取开始时间，请检查 Inbox 状态、worker 和尝试错误码。");
    }
    public static void main(String[] args) {
        try {
            String task=args[0];
            if(!task.matches("[1-9][0-9]{0,18}") || Long.parseLong(task)<=0) throw new IllegalArgumentException();
            String password=new BufferedReader(new InputStreamReader(System.in,UTF_8)).readLine();
            if(password==null || password.isEmpty()) throw new IllegalArgumentException();
            Class.forName("dm.jdbc.driver.DmDriver");
            DriverManager.setLoginTimeout(10);
            try(Connection c=DriverManager.getConnection("jdbc:dm://"+args[1]+"?schema=FLIGHT",args[2],password);
                InputStream in=DispatchCheck.class.getResourceAsStream("/queries.sql")) {
                String queries=new String(in.readAllBytes(),UTF_8).replace("TASK_ID_HERE",task);
                for(String part:queries.split("(?m)^-- @")) {
                    if(part.isBlank()) continue;
                    String[] lines=part.split("\\R",2);
                    query(c,lines[0],lines[1].trim().replaceFirst(";$",""));
                }
                report(task);
            }
            if(partial) System.exit(2);
        } catch(Exception | LinkageError e) {
            System.err.println("达梦采集失败："+e.getClass().getSimpleName()+
                (e instanceof SQLException s ? " 错误码="+s.getErrorCode() : "")+
                "，请核对地址、账号、驱动、JRE 和 SQL 文件。");
            System.exit(2);
        }
    }
}
