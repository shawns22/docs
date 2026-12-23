#!/usr/bin/env bash
set -eu
umask 077

usage() {
  echo '用法: bash dispatch-runtime-check.sh 后端JVM_PID [--samples 次数] [--interval 秒] [--tcp 主机:端口] [--jcmd] [--out 目录]'
}
case ${1:-} in ''|--help|-h) usage; exit 0;; esac
pid=$1
shift
[[ $pid =~ ^[1-9][0-9]*$ ]] || { usage; exit 1; }
samples=6
interval=5
parent=.
jvm=0
targets=()
while (($#)); do
  if [[ $1 == --jcmd ]]; then jvm=1; shift; continue; fi
  (($# >= 2)) || { usage; exit 1; }
  case $1 in
    --samples) samples=$2;;
    --interval) interval=$2;;
    --out) parent=$2;;
    --tcp)
      [[ $2 =~ ^[A-Za-z0-9_.-]+:[0-9]{1,5}$ && $2 != -* ]] || { usage; exit 1; }
      targets+=("$2");;
    *) usage; exit 1;;
  esac
  shift 2
done
[[ $samples =~ ^[1-9][0-9]?$ && $interval =~ ^[1-9][0-9]?$ ]] || { usage; exit 1; }
proc=/proc/$pid
[[ -r $proc/stat ]] || { echo '当前 PID 命名空间内找不到该进程'; exit 1; }
start_ticks() { sed 's/^.*) //' "$proc/stat" | awk '{print $20}'; }
start=$(start_ticks)
[[ -n $start ]] || exit 1
mkdir -p -- "$parent"
dir=$(mktemp -d -- "$parent/dispatch-runtime-$pid-XXXXXX")
echo "报告目录 $dir"

snapshot() {
  date '+%FT%T.%3N%z'
  ps -p "$pid" -o pid,etimes,nlwp,%cpu,%mem,rss,stat,comm || :
  for file in "$proc/status" "$proc/io" "$proc/cgroup" /proc/loadavg /proc/pressure/{cpu,memory,io}; do
    if [[ -r $file ]]; then
      printf '\n[%s]\n' "$file"
      if [[ $file == "$proc/status" ]]; then
        awk '/^(Threads|VmRSS|VmSwap|voluntary_ctxt_switches|nonvoluntary_ctxt_switches):/' "$file"
      else
        cat -- "$file" || :
      fi
    fi
  done
  relative=$(awk -F: '$1=="0" {print $3}' "$proc/cgroup" 2>/dev/null || :)
  if [[ $relative == /* && $relative != *..* ]]; then
    cg=/sys/fs/cgroup${relative%/}
    for name in cpu.max cpu.stat memory.current memory.max memory.events io.stat; do
      if [[ -r $cg/$name ]]; then
        printf '\n[cgroup v2 %s]\n' "$name"
        cat -- "$cg/$name" || :
      fi
    done
  fi
  for endpoint in "${targets[@]}"; do
    before=$(date +%s%3N)
    if timeout 3 bash -c 'exec 9<>"/dev/tcp/$1/$2"' _ "${endpoint%:*}" "${endpoint##*:}" 2>/dev/null; then
      printf 'TCP %s 可连接 %s ms\n' "$endpoint" "$(( $(date +%s%3N) - before ))"
    else
      printf 'TCP %s 连接失败或超时\n' "$endpoint"
    fi
  done
}

for ((n=1; n<=samples; n++)); do
  actual=$(start_ticks 2>/dev/null || :)
  if [[ $actual != "$start" ]]; then
    echo '进程退出或 PID 已复用，采样中止' | tee "$dir/interrupted.txt"
    exit 2
  fi
  snapshot >"$dir/sample-$n.txt" 2>&1
  if ((jvm && (n==1 || n==samples))); then
    if command -v jcmd >/dev/null; then
      timeout -k 2 12 jcmd "$pid" Thread.print -l >"$dir/threads-$n.txt" 2>&1 || echo 'jcmd 失败或超时' >>"$dir/threads-$n.txt"
    else
      echo '找不到 jcmd' >"$dir/threads-$n.txt"
    fi
  fi
  if ((n<samples)); then sleep "$interval"; fi
done
cat >"$dir/readme.txt" <<'END'
按采样时刻和已有的 dispatch-check.sh 报告对照。
cpu.stat 的 nr_throttled、throttled_usec 持续增长，结合 cpu.max 检查 CPU 配额。
memory.events 的 high、oom、oom_kill 增量提示内存压力，结合 memory.current 与 memory.max。
/proc/pressure 是采集环境指标。io 压力增加时结合进程 I/O 和 JVM 线程栈判断。
两份线程栈里同一个调度线程长期阻塞时，核对锁、JDBC 或消息调用。线程栈不能证明发生 GC 停顿，需对照现有 GC 日志。
TCP 只验证采集进程所在网络命名空间的连通性。成功不能证明认证、数据库查询或 Kafka 消费正常。
采样应在后端进程所在容器或同网络命名空间执行。cgroup v1 环境仅输出进程归属，需结合宿主机指标。
END
echo "采集完成 $dir"
