#!/usr/bin/env bash
# Linux / Bash 4+. 对业务系统只读，报告保存在新建的私有目录。
set +x
unset password
set -euo pipefail
umask 077
usage() {
  cat <<'HELP'
用法：bash dispatch-check.sh 任务ID [选项]
  --dm HOST:PORT --user 用户名 --driver /path/DmJdbcDriver18.jar
       启用达梦 FLIGHT 只读查询。交互输入密码，自动化可从标准输入传一行。
  --app-jar /path/backend.jar  可替代 --driver，从 Spring Boot 包提取达梦驱动（需 unzip）
  --log /path/app.log       可多次指定，普通日志取末 10 万行，.gz 最多读取 45 秒
  --broker HOST:PORT        启用 Kafka 消费组两次采样，支持逗号分隔地址
  --group GROUP             默认 flight-judgement-task
  --kafka-cli PATH          默认 kafka-consumer-groups.sh
  --kafka-config FILE       已有 Kafka 认证配置
  --interval 秒             两次采样间隔，默认 5 秒
  --version 版本号          写入报告的后端部署版本
  --out DIR                 报告父目录，默认当前目录
未配置达梦时仍生成查询 SQL；未指定的日志及 Kafka 采集会明确跳过。
退出码 0=所选采集完成，1=参数或本地错误，2=部分采集失败。退出码不表示业务是否正常。
HELP
}
fail() { printf '错误：%s\n' "$*" >&2; exit 1; }
(( $# )) || { usage; exit 1; }
case $1 in -h|--help) usage; exit 0;; esac
task=$1; shift
[[ $task =~ ^[1-9][0-9]{0,18}$ ]] || fail "任务 ID 必须是完整正整数"
[[ ${#task} -lt 19 || $task < 9223372036854775808 ]] || fail "任务 ID 超出 Long 范围"
appjar=''
dm='' user='' driver='' broker='' cfg='' version=未填写 parent=. interval=5
group=flight-judgement-task cli=kafka-consumer-groups.sh
logs=()
while (( $# )); do
  (( $# >= 2 )) && [[ -n $2 && $2 != --* ]] || fail "选项 $1 缺少参数"
  case $1 in
    --app-jar) appjar=$2;; --dm) dm=$2;; --user) user=$2;; --driver) driver=$2;;
    --broker) broker=$2;; --group) group=$2;; --kafka-cli) cli=$2;;
    --kafka-config) cfg=$2;; --interval) interval=$2;; --out) parent=$2;;
    --version) version=$2;; --log) logs+=("$2");;
    *) fail "未知选项 $1，请用 --help 查看用法";;
  esac
  shift 2
done
[[ $interval =~ ^[1-9][0-9]{0,2}$ ]] || fail "间隔应为 1～999 秒"
[[ -z $driver || -z $appjar ]] || fail "--driver 与 --app-jar 任选一个"
if [[ -n $dm$user$driver$appjar ]]; then
  [[ $dm =~ ^[A-Za-z0-9_.-]+:[0-9]{1,5}$ && -n $user && -n $driver$appjar ]] ||
    fail "请同时指定 --dm HOST:PORT --user 用户名 --driver 驱动路径（或 --app-jar 后端包）"
fi
[[ -z $cfg || -n $broker ]] || fail "--kafka-config 需要 --broker"

mkdir -p -- "$parent"
dir=$(mktemp -d -- "$parent/dispatch-$task-$(date +%Y%m%d-%H%M%S)-XXXXXX")
printf '报告目录：%s\n' "$dir"
exec 3>&1
exec >"$dir/report.txt" 2>&1
rc=0
warn() { printf '⚠ %s\n' "$*"; printf '⚠ %s\n' "$*" >&3; rc=2; }
stamp() { date '+%Y-%m-%d %H:%M:%S.%3N %z %Z'; }
printf '任务 %s | 主机 %s | 部署版本 %s | 开始 %s\n' "$task" "$(hostname)" "$version" "$(stamp)"
sed "s/TASK_ID_HERE/$task/g" >"$dir/task.sql" <<'DISPATCH_SQL'
-- @clock
SELECT CURRENT_TIMESTAMP AS dm_now, SYS_EXTRACT_UTC(CURRENT_TIMESTAMP) AS dm_utc FROM DUAL;

-- @events
SELECT o.event_type, o.event_key, o.event_id, o.created_at AS event_created_at,
       o.published_at AS kafka_published_at, o.status AS outbox_status,
       o.publish_attempts, o.last_error_message, o.topic_name,
       i.partition_no, i.offset_no, i.received_at AS inbox_received_at, i.status AS inbox_status
FROM FLIGHT.fp_event_outbox o
LEFT JOIN FLIGHT.fp_event_inbox i ON i.event_id=o.event_id
 AND i.consumer_code='JUDGEMENT_TASK_WORKER'
WHERE o.partition_key='TASK_ID_HERE' AND o.event_type IN ('TASK_CREATED','STEP_DISPATCHED')
ORDER BY o.created_at, o.event_id;

-- @stage
SELECT m.task_id, t.status AS task_status, t.current_phase, m.status AS step_status,
       m.created_time AS step_created_by_dm, m.next_run_time,
       src.task_id AS source_task_id, st.status AS source_task_status, src.shared_stage_result_id
FROM FLIGHT.fp_task_step m
JOIN FLIGHT.fp_judgement_task t ON t.task_id=m.task_id
LEFT JOIN FLIGHT.fp_task_step src ON src.step_id=m.shared_stage_source_step_id
LEFT JOIN FLIGHT.fp_judgement_task st ON st.task_id=src.task_id
WHERE m.task_id=TASK_ID_HERE AND m.step_type='STAGE_ANALYSIS';

-- @attempts
SELECT a.attempt_id, a.attempt_no, a.status, a.created_time, a.started_time,
       a.finished_time, a.error_code, a.claim_deadline_time, a.execution_deadline_time
FROM FLIGHT.fp_task_execution_attempt a JOIN FLIGHT.fp_task_step s ON s.step_id=a.step_id
WHERE a.task_id=TASK_ID_HERE AND s.step_type='STAGE_ANALYSIS'
ORDER BY a.attempt_no;
DISPATCH_SQL
if [[ -n $dm ]]; then
  echo "达梦 $dm / FLIGHT"
  # 内嵌 Java 17 只读查询工具。仅在新建的私有目录内解包。
  base=$dir
  cleanup() { rm -f -- "$dir/check.jar" "$dir/dm-driver.jar"; }
  trap cleanup EXIT
  if ! base64 -d >"$dir/check.jar" <<'DISPATCH_JAR'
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
AA==
DISPATCH_JAR
  then
    warn '无法解包查询工具，请检查 base64。'
  fi
  if [[ -n $appjar ]]; then
    if [[ -r $appjar ]] && command -v unzip >/dev/null && unzip -p "$appjar" 'BOOT-INF/lib/DmJdbcDriver18*.jar' >"$dir/dm-driver.jar" && [[ -s $dir/dm-driver.jar ]]; then
      driver=$dir/dm-driver.jar
    else
      warn '无法从后端包提取达梦驱动，可直接指定 --driver。'
    fi
  fi
  if ! command -v java >/dev/null || [[ ! -r $driver || ! -f $driver || ! -s $base/check.jar ]]; then
    warn '缺少 Java 17、达梦 JDBC 驱动或 check.jar。可以用 task.sql 手工取证。'
  else
    password=''
    if [[ -t 0 ]]; then
      printf '达梦密码（不回显）：' >&3
      IFS= read -rs password || :
      printf '\n' >&3
    else
      IFS= read -r password || :
    fi
    if [[ -z $password ]]; then
      warn '没有收到达梦密码，跳过数据库。'
    else
      if ! printf '%s\n' "$password" | timeout -k 5 90 java -Dfile.encoding=UTF-8 \
         -cp "$base/check.jar:$driver" DispatchCheck "$task" "$dm" "$user" >"$dir/database.txt" 2>&1; then
        warn '达梦采集失败、超时或不完整，详见 database.txt。'
      fi
      cat "$dir/database.txt"
      sed -n '/^\[首阶段定位\]/,$p' "$dir/database.txt" >&3
    fi
    unset password
  fi
else
  echo '未连接达梦。请在后端实际使用的业务库执行 task.sql。'
fi

if [[ -n $broker ]]; then
  if ! command -v "$cli" >/dev/null || [[ -n $cfg && ! -r $cfg ]]; then
    warn 'Kafka CLI 不可用或配置不可读。'
  else
    args=(--bootstrap-server "$broker" --group "$group" --describe)
    if [[ -n $cfg ]]; then args+=(--command-config "$cfg"); fi
    echo "Kafka 消费组 $group，间隔 $interval 秒。按首派发 topic 比较位点与 LAG。"
    for n in 1 2; do
      if (( n == 2 )); then sleep "$interval"; fi
      file="$dir/kafka-$n.txt"
      stamp >"$file"
      if ! timeout -k 5 40 "$cli" "${args[@]}" >>"$file" 2>&1; then
        warn "Kafka 第 $n 次采集失败或超时。"
      fi
      cat "$file"
    done
  fi
else
  echo '未指定 --broker，跳过 Kafka 采集。'
fi

if (( ${#logs[@]} )); then
  for file in "${logs[@]}"; do
    if [[ ! -f $file || ! -r $file ]]; then warn "日志不可读：$file"; continue; fi
    echo "日志：$file" >>"$dir/logs.txt"
    reader=(tail -n 100000 -- "$file")
    if [[ $file == *.gz ]]; then reader=(gzip -cd -- "$file"); fi
    if ! timeout -k 3 45 "${reader[@]}" | awk -v id="$task" '
      $0 ~ ("(^|[^0-9])" id "([^0-9]|$)") || /准备派发任务阶段|task recovery failed task=|派发 Kafka 代次尚未配置|已发送但发布状态更新失败|收到STEP_DISPATCHED Kafka消息|STEP_DISPATCHED已处理至Inbox|暂停判读消息消费|Inbox事件领取成功|任务阶段领取成功/ {
        print FNR ":" substr($0,1,1800)
      }' | tail -n 400 | sed -E "s/((password|passwd|token|secret|authorization)[[:space:]]*[:=][[:space:]]*)(Bearer[[:space:]]+)?[^ ,;]+/\1***/Ig" >>"$dir/logs.txt"; then
      warn "读取日志失败：$file"
    fi
  done
  echo '详见 logs.txt。每个文件仅保留末 400 条匹配，包含其他任务的全局线索，必须以任务和事件标识交叉核对。'
else
  echo '未指定 --log，跳过日志。'
fi

cat <<'END'
复核：
1. 在每台调度节点运行。历史创建差反映提交实例，微小负值可能来自事务顺序。不能仅凭时差断言原因。
2. 首派发创建慢时检查 tasks-enabled、recovery-interval-ms、dispatch-stream、共享来源及前 20 候选和达梦锁等待。
3. 按 eventId / executionId / topic / partition / offset 核对投递、消费、Inbox 和 worker。TASK_CREATED 无 worker Inbox 属正常。
4. 保存调整前证据。复测独立异步任务，对比任务创建到首派发、首派发到 Inbox 两段耗时。工具不修改系统时间。
END
printf '结束 %s，采集退出码 %s\n' "$(stamp)" "$rc"
printf '采集结束（%s），请查看 %s/report.txt。报告可能含业务信息，外发前请脱敏。\n' "$rc" "$dir" >&3
exit "$rc"
