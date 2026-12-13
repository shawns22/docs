# fix-55 · 现场服务器时间校准操作手册

2026-12-13 ｜ 适用角色：现场运维 / 实施工程师 ｜ 预计停机影响：无（校准动作不停服务），建议维护窗口执行

## 1. 背景与目标

现场 DM8 数据库时钟领先应用服务器 **551 秒（约 9.2 分钟）**，与判读任务的调度判断混用双时钟，导致任务首派发延迟约 9 分钟（详见 [issue.md](issue.md)）。

后端代码修复（透传创建时间）消除了调度链路的混用点，但**时钟偏差本身必须由本手册消除**，否则仍存在四项残余影响：

1. 页面展示与审计时间（步骤的 created/updated/started/finished）比真实时间快 9 分钟；
2. 同表跨字段耗时统计得出假差值（spec.md「跨时钟计算耗时须先校正偏差」）；
3. 多实例部署时实例间时钟不一致仍会造成任务排队；
4. 后续新功能若再引入双时钟比较，同型 bug 复发。

**目标**：所有相关机器与可信内网时间源的偏差 ≤ 1 秒，且 NTP 常开（自动维持）。

**覆盖机器清单**（现场按实际部署增删）：

| 角色 | 说明 |
|---|---|
| 应用服务器 ×N | 飞参判读平台后端（可能多实例） |
| DM8 数据库服务器 | 主库，可能为容器部署 |
| Kafka 服务器 | Outbox/Inbox 事件链路 |
| Node 渲染服务宿主机 | 报告图表渲染（如有独立宿主） |

## 2. 校准前必读（风险与约束）

1. **方向原则：把「领先」的机器调慢，避免把落后机器大幅调快。** 大幅向前校时会使运行中任务的租约提前到期，可能触发重复领取（spec.md 明确警告）。
2. **维护窗口执行**：暂停新任务提交，确认无运行中任务后再校时（见阶段二）。
3. **先校时，再部署代码修复版**（spec.md 定的发布顺序）。只校时不发版：调度混用点仍在但现象消失；只发版不校时：四项残余影响持续存在。
4. **不批量重写 `next_run_time`**：校时后积压任务会自然恢复派发，逐任务核对即可，绕过正常退避会引发异常。
5. 每一步留存命令输出（截图或粘贴），填入附录 A 偏差表，作为交付证据。
6. 时钟校准不修改业务数据，无需数据库备份；但校时窗口内的日志时间线会跳变，需在交付记录中注明。

## 3. 阶段一：取证（不停机，随时可做）

### 3.1 时区核对（全部机器，含数据库会话）

```powershell
# Windows
Get-TimeZone | Select-Object Id, BaseUtcOffset
```

```bash
# Linux
timedatectl
```

```sql
-- 达梦（任意客户端，含 disql / JDBC 工具）
SELECT CURRENT_TIMESTAMP FROM DUAL;
```

判定：Windows/Linux 时区必须为 `Asia/Shanghai`（UTC+8）；达梦返回值尾缀必须为 `+08:00`。不一致先改时区再继续（Windows：`Set-TimeZone "China Standard Time"`；Linux：`timedatectl set-timezone Asia/Shanghai`）。

### 3.2 偏差测量（逐台机器）

在同一时刻（相互间隔 ≤10 秒）采集所有机器与达梦的时钟：

```powershell
# Windows 应用宿主机
Get-Date -Format "yyyy-MM-dd HH:mm:ss.fff"
```

```bash
# Linux 宿主机
date '+%F %T.%3N %z'
```

```sql
-- 达梦
SELECT CURRENT_TIMESTAMP FROM DUAL;
```

以可信时间源（NTP 服务器或运营商授时 App）为基准，记录每台机器的偏差，填入附录 A。

**判定**：偏差绝对值 ≤ 1 秒的机器跳过阶段三，但仍需完成 NTP 常开配置（5.2 / 5.3）；偏差 > 1 秒的机器进入阶段二、三。

### 3.3 在途任务盘点（取证快照）

```sql
SELECT task_id, status, current_phase, next_run_time, created_time
FROM fp_judgement_task
WHERE status NOT IN ('COMPLETED', 'FAILED', 'CANCELLED');
```

留存结果：这些任务在阶段四逐一核对恢复情况。

## 4. 阶段二：维护窗口准备

1. 通知业务方暂停提交，前端停止新建判读任务。
2. 等待在途任务收敛：执行 3.3 的 SQL，确认无 `RUNNING` / `CANCELLING` 状态任务（运行中任务跑完或到达终态；卡死的按平台既有预案处理）。
3. 对仍处于 `PENDING` / `RETRY_WAIT` 的排队任务：不做任何数据修改，仅记录清单（校时后它们会在应用时钟追上 `next_run_time` 时自然恢复派发）。
4. 确认校时窗口内无定时批处理（飞参接入、报告定时生成等）落在窗口内。

## 5. 阶段三：执行校准

### 5.1 确定可信时间源

- 优先使用现场已有的内网 NTP 服务器（北斗/GPS 授时或上级专网 NTP），向现场网络管理员确认地址与 UDP 123 端口可达性。
- 若现场没有 NTP 源：指定一台常开宿主机作为**主时钟源**（先手工校准它，再让其余机器指向它），并尽快立项建设正式 NTP 源——主时钟源方案只能短期使用。

### 5.2 Windows 机器（应用服务器等）

管理员 PowerShell：

```powershell
# 1. 确认时间服务在运行
Get-Service W32Time

# 2. 指向内网 NTP 源（把 192.168.x.x 换成实际地址；0x8 表示客户端模式）
w32tm /config /manualpeerlist:"192.168.x.x,0x8" /syncfromflags:manual /update
w32tm /resync /force

# 3. 查看同步状态与偏差
w32tm /query /status
w32tm /query /peers
Get-Date -Format "yyyy-MM-dd HH:mm:ss.fff"
```

期望：`w32tm /query /status` 显示「成功执行命令」且最后一次成功同步时间为刚才；偏差 ≤ 1 秒。

**偏差过大时（> 5 分钟）**：`w32tm` 默认拒绝大跨度跳变，先手工设置再让 NTP 维持：

```powershell
# 管理员权限；目标时间取可信源当前时刻（按本手册方向原则：领先机器往回拨）
Set-Date -Date "2026-12-13 18:30:00"
w32tm /resync /force
```

### 5.3 Linux 机器（DM8 / Kafka 宿主机等）

```bash
# 1. 配置内网 NTP 源（chrony；RHEL/CentOS 路径 /etc/chrony.conf，Debian/Ubuntu 为 /etc/chrony/chrony.conf）
echo "server 192.168.x.x iburst" >> /etc/chrony.conf
systemctl restart chronyd
systemctl enable chronyd

# 2. 立即跳变对齐（大偏差时必须；小幅偏差 NTP 会自动渐进 slew）
chronyc makestep

# 3. 验证
chronyc sources -v          # ^* 标记的源为当前同步源
chronyc tracking            # System time 偏差应在秒级以内
date '+%F %T.%3N %z'
```

期望：`chronyc tracking` 的 System time 偏差绝对值 ≤ 1 秒，且 NTP 源正常。

### 5.4 达梦数据库

- **容器部署**（现场为 `dm8_single` 镜像）：容器与宿主机共享内核时钟，**校准宿主机即可**，无需进容器操作。校后用 JDBC 工具或 disql 验证：

```sql
SELECT CURRENT_TIMESTAMP FROM DUAL;
```

期望：与 Windows/Linux 机器的 `Get-Date` / `date` 输出偏差 ≤ 1 秒。

- **物理/虚机直装**：按 5.2 或 5.3 校准所在 OS。
- 注：现场 disql 可能缺 `libdisql_dll.so` 无法启动，此时用项目随附的达梦 JDBC 驱动（`DmJdbcDriver18`）通过任意客户端执行上述 SQL 验证。

### 5.5 无 NTP 源时的手动兜底（仅应急）

逐台按方向原则手工设置（领先往回拨），并立即进入阶段四验证。**手动校时不会维持精度，漂移会复发**——必须在一周内补建 NTP 源并按 5.2/5.3 配置常开同步。

```powershell
Set-Date -Date "2026-12-13 18:30:00"   # Windows
```

```bash
date -s "2026-12-13 18:30:00"          # Linux
```

### 5.6 校后即时复测

校准完成后 5 分钟内，重做 3.2 的全量偏差测量，确认所有机器 ≤ 1 秒；不达标的机器重复 5.2/5.3 并检查 NTP 连通性（防火墙 UDP 123）。

## 6. 阶段四：校后验证

### 6.1 新任务复测

恢复提交前，先提交一个异步判读任务（空载）：

```sql
SELECT t.task_id, t.status, t.current_phase, s.next_run_time,
       s.started_time, CURRENT_TIMESTAMP AS db_now
FROM fp_judgement_task t
JOIN fp_task_step s ON s.task_id = t.task_id AND s.step_type = t.current_phase
WHERE t.task_id = <新任务ID>;
```

**验收**：提交后两轮扫描（≤ 10 秒）内 `status` 从 `PENDING` 变为 `RUNNING`（或后续阶段），`next_run_time` 与提交时刻一致（不再比应用时钟快 9 分钟）。

### 6.2 积压任务核对（逐任务，不批量改数）

对 3.3 记录的排队任务逐个核对：`next_run_time` 已早于当前时间的，应在两轮扫描内自动恢复派发；仍长时间未派发的，查后端扫描日志与执行尝试状态（`fp_task_execution_attempt`），保留待查证据。

### 6.3 恢复提交

前端恢复正常提交。观察 30 分钟内新任务全部正常派发与执行。

### 6.4 连续观察

- Windows：`w32tm /query /status` 每日一次，确认「最后一次成功同步」持续更新；
- Linux：`chronyc tracking` 每日一次，确认偏差无回升；
- 一周内偏差稳定 ≤ 1 秒即视为闭环。

## 7. 交付物清单

1. 附录 A 偏差表（校时前 + 校时后两份）；
2. 阶段一 3.3 的在途任务快照与 6.2 的恢复记录；
3. 6.1 新任务复测的 SQL 输出与后端日志时间线；
4. NTP 配置生效证明（`w32tm /query /status` 或 `chronyc sources -v` 输出）。

证据建议归档至 `docs/Fixs/fix-55/`，并在 issue.md 勾选 tasks.md 对应取证项。

## 附录 A：偏差记录表模板

| 机器 | 角色 | OS | 时区 | 校时前偏差(s) | 校时方式 | 校时后偏差(s) | NTP 源 |
|---|---|---|---|---|---|---|---|
|  | 应用实例1 |  |  |  |  |  |  |
|  | DM8 |  |  |  |  |  |  |
|  | Kafka |  |  |  |  |  |  |

## 附录 B：异常处置

| 现象 | 处置 |
|---|---|
| 校时后出现任务重复领取 / 提前重试 | 检查是否存在把落后机器大幅调快的情况；对受影响任务确认执行尝试状态，必要时按平台预案处理；下次校时遵循「领先调慢」方向原则 |
| NTP 同步失败 | 验证 UDP 123 连通性（`w32tm /query /peers` 报错或 `chronyc sources` 无 `^*`）；检查防火墙与 NTP 服务端白名单 |
| 容器化 DM8 校后仍有偏差 | 确认校准的是容器宿主机；虚拟化环境（WSL2/嵌套虚拟化）重启 docker 服务或虚拟机后复测 |
| 排队任务校时后仍不派发 | 查后端日志 `task recovery failed` 与 `fp_task_execution_attempt` 最新尝试状态；确认为时钟以外原因（如租约卡死）单独立项处理 |
| 页面时间仍偏差 | 确认浏览器所在工作站时钟（页面显示取本地时钟渲染，需一并校准操作员终端） |
