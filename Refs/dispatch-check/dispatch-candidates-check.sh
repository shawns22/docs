#!/usr/bin/env bash
# Linux / Bash 4+. 对业务系统只读，报告保存在新建的私有目录。
set +x
unset password
set -euo pipefail
umask 077
usage() {
  cat <<'HELP'
用法：bash dispatch-candidates-check.sh 任务ID [选项]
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

-- @target
SELECT t.task_id, t.status, t.current_phase, t.created_time, s.next_run_time, src.task_id AS source_task_id, st.status AS source_status, src.shared_stage_result_id FROM FLIGHT.fp_judgement_task t LEFT JOIN FLIGHT.fp_task_step s ON s.task_id=t.task_id AND s.step_type=t.current_phase LEFT JOIN FLIGHT.fp_task_step src ON src.step_id=s.shared_stage_source_step_id LEFT JOIN FLIGHT.fp_judgement_task st ON st.task_id=src.task_id WHERE t.task_id=TASK_ID_HERE;

-- @candidates
SELECT t.task_id, t.status, t.current_phase, t.created_time, s.next_run_time, src.task_id AS source_task_id, st.status AS source_status, src.shared_stage_result_id
    FROM fp_judgement_task t
    JOIN fp_task_step s ON s.task_id = t.task_id AND s.step_type = t.current_phase
    LEFT JOIN fp_task_execution_attempt a ON a.step_id = s.step_id
      AND a.attempt_no = (
        SELECT MAX(b.attempt_no) FROM fp_task_execution_attempt b WHERE b.step_id = s.step_id
      )
    LEFT JOIN fp_task_step src ON src.step_id=s.shared_stage_source_step_id
    LEFT JOIN fp_judgement_task st ON st.task_id=src.task_id
    WHERE (
      t.status = 'PENDING' AND s.next_run_time <= CURRENT_TIMESTAMP
      AND (
        a.attempt_id IS NULL OR a.status NOT IN ('CREATED', 'RUNNING')
        OR (a.status = 'CREATED' AND (a.claim_deadline_time IS NULL OR a.claim_deadline_time <= CURRENT_TIMESTAMP))
        OR (a.status = 'RUNNING' AND (a.lease_expire_time IS NULL OR a.execution_deadline_time IS NULL
            OR a.lease_expire_time <= CURRENT_TIMESTAMP OR a.execution_deadline_time <= CURRENT_TIMESTAMP))
      )
    ) OR (
      t.status IN ('RUNNING', 'CANCELLING')
      AND a.status = 'RUNNING' AND (a.lease_expire_time IS NULL OR a.execution_deadline_time IS NULL
        OR a.lease_expire_time <= CURRENT_TIMESTAMP OR a.execution_deadline_time <= CURRENT_TIMESTAMP)
    )
    ORDER BY t.created_time
    FETCH FIRST 20 ROWS ONLY;
DISPATCH_SQL
if [[ -n $dm ]]; then
  echo "达梦 $dm / FLIGHT"
  # 内嵌 Java 17 只读查询工具。仅在新建的私有目录内解包。
  base=$dir
  cleanup() { rm -f -- "$dir/check.jar" "$dir/dm-driver.jar"; }
  trap cleanup EXIT
  if ! base64 -d >"$dir/check.jar" <<'DISPATCH_JAR'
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
AAAAAAQABAD3AAAAZxgAAAAA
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

printf '结束 %s，采集退出码 %s\n' "$(stamp)" "$rc"
printf '采集结束（%s），请查看 %s/report.txt。报告可能含业务信息，外发前请脱敏。\n' "$rc" "$dir" >&3
exit "$rc"
