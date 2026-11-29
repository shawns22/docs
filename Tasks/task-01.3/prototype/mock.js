/* ============================================================
 * mock.js — task-01.3 原型 v3 单一数据源
 *
 * v3 口径变更（2026-11-28 需求方确认）：
 *  - 本页定位是「飞机数据判读任务管理」，处理状态 = 已判读 / 未判读
 *    （不再使用「已解析 / 未解析」的解析口径）
 *  - 新增 任务类型：手动（manual）/ 自动（auto）
 *  - 新增 通过情况：判读结果汇总「N通过，N未通过，N异常」
 *    （通过=绿 / 未通过=红 / 异常=黄），由 rules 明细统计派生
 *  - 新增 规则详情：逐条规则判定清单（弹层展示），与汇总列严格一致
 *  - 表头统一 8 列：日期 / 文件名称 / 文件大小 / 任务类型 / 处理状态 /
 *    通过情况 / 规则详情 / 操作（两种视图共用同一表格）
 *
 * 基础字段映射（沿用 DATA_INFO）：
 *   机型 ← plane_type   机号 ← plane_code
 *   飞机号 ← aircraft_number   出厂编号 ← factory_number
 *   文件名称 ← data_name   文件大小 ← data_size（字节）
 *   日期 ← create_time
 * ============================================================ */

const MOCK_DB = {
  // 机型目录（树一级节点）
  planeTypes: ['J-10A', 'JH-7A', 'JL-9', 'Y-8C'],

  // 数据文件（DATA_INFO 行）—— 确定性生成器产出，纯静态、每次打开完全一致
  files: (() => {
    // 简单 LCG：固定种子保证可复现（不引入随机 API）
    let seed = 20261128;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];

    // 机号目录：机型 → 机号（飞机号 / 出厂编号与机号一一绑定）
    const fleet = [
      { type: 'J-10A', code: '0207', aircraft: '4021',  factory: 'C0721',     count: 6 },
      { type: 'J-10A', code: '0208', aircraft: '4022',  factory: 'C0722',     count: 4 },
      { type: 'J-10A', code: '0209', aircraft: '4023',  factory: 'C0723',     count: 3 },
      { type: 'JH-7A', code: '0512', aircraft: '21351', factory: '9631A',     count: 5 },
      { type: 'JH-7A', code: '0515', aircraft: '21354', factory: '9634A',     count: 4 },
      { type: 'JH-7A', code: '0521', aircraft: '21360', factory: '9640A',     count: 2 },
      { type: 'Y-8C',  code: '3105', aircraft: '55210', factory: 'Y8C-3105',  count: 6 },
      { type: 'Y-8C',  code: '3106', aircraft: '55211', factory: 'Y8C-3106',  count: 3 },
      { type: 'JL-9',  code: '4408', aircraft: '0908',  factory: 'JL9-4408',  count: 4 },
      { type: 'JL-9',  code: '4412', aircraft: '0912',  factory: 'JL9-4412',  count: 2 }
    ];
    const recordTypes = ['例行试飞', '武器试验', '海上巡防', '教练飞行', '科研试飞', '构型改装后检查'];
    const icdByType = {
      'J-10A': ['3.1', '3.2'],
      'JH-7A': ['2.1', '2.2'],
      'Y-8C': ['4.0', '4.1'],
      'JL-9': ['1.3', '1.4']
    };

    // 判读规则目录（按 ICD 版本挂载；明细从目录确定性抽取）
    const ruleCatalog = [
      { name: '参数超限判读',     noteOk: '全部采样点在包线范围内',        noteFail: '14 个采样点超出包线上限',        noteAbn: '信号短时丢失 3 次，样本不足' },
      { name: '高度通道一致性',   noteOk: '三通道高度差 ≤ 8m',            noteFail: '左右高度通道最大偏差 42m',       noteAbn: '大气机数据间歇无效' },
      { name: '姿态角包线检查',   noteOk: '俯仰 / 滚转均在限制值内',       noteFail: '滚转角瞬时 62° 超限',           noteAbn: '姿态基准短时漂移' },
      { name: '速度包线检查',     noteOk: '表速未超最大使用速度',          noteFail: '表速 1.8 秒超出颤振边界',       noteAbn: '总压传感器疑似堵塞' },
      { name: '过载包线检查',     noteOk: '法向过载峰值 4.1g 在限内',      noteFail: '法向过载 7.3g 超结构限制',      noteAbn: '过载传感器量程饱和' },
      { name: '油量变化趋势',     noteOk: '耗油曲线与预期一致',            noteFail: '油量突降 320kg 无对应动作',     noteAbn: '油量信号阶梯跳变' },
      { name: '发动机参数判读',   noteOk: '转速 / 温度曲线正常',           noteFail: 'N2 转速超转 104%',             noteAbn: '振动值趋势异常待复核' },
      { name: '舵面偏度检查',     noteOk: '舵面响应与杆量一致',            noteFail: '方向舵回中偏差 2.4°',          noteAbn: '舵面指令丢失 2 帧' }
    ];
    // 异常 / 未通过原因提示（弹层用）
    const judgeAbnNotes = ['判读规则部分条件缺失，建议人工复核'];

    // 判读状态模式：1 已判读 / 2 未判读 / 3 判读中（机号内三态交错出现）
    const judgePattern = [1, 1, 2, 3, 1, 2, 1, 3];
    // 任务类型模式：auto / manual 交替（确定性）
    const taskTypePattern = ['auto', 'manual', 'auto', 'auto', 'manual'];

    let seq = 0;
    const day0 = new Date('2026-11-12T08:00:00').getTime();
    const out = [];
    for (const unit of fleet) {
      for (let i = 0; i < unit.count; i++) {
        seq++;
        const judged = judgePattern[i % judgePattern.length] === 1;
        const taskType = taskTypePattern[seq % taskTypePattern.length];
        const icd = pick(icdByType[unit.type]);

        // 规则明细：已判读 → 从目录取 4~6 条并分配结果；未判读 → 空
        const rules = [];
        if (judged) {
          const n = 4 + Math.floor(rand() * 3); // 4~6 条
          for (let r = 0; r < n; r++) {
            const def = ruleCatalog[(seq * 3 + r) % ruleCatalog.length];
            const roll = rand();
            const result = roll < 0.7 ? 'passed' : roll < 0.88 ? 'failed' : 'abnormal';
            rules.push({
              name: def.name,
              result,
              note: result === 'passed' ? def.noteOk : result === 'failed' ? def.noteFail : pick(judgeAbnNotes)
            });
          }
        }

        // 上传时间：2026-11-12 ~ 11-27 区间推进，保持机号内先后
        const ts = day0 + Math.floor(rand() * 15) * 86400e3 + seq * 37e5;
        const d = new Date(ts);
        const pad = (nn) => String(nn).padStart(2, '0');
        const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
        const create = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        const sizeMB = Math.round((60 + rand() * 1140) * 10) / 10;
        out.push({
          data_id: `D${ymd}${String(1000 + seq)}`,
          data_name: `${unit.type.replace('-', '')}_${ymd}_${String(i + 1).padStart(3, '0')}.dat`,
          data_type: 'DAT',
          data_size: Math.round(sizeMB * 1024 * 1024),
          judge_status: judged ? 1 : 2,
          task_type: taskType,                       // manual 手动 / auto 自动
          rules,                                     // 判读规则明细（通过情况列由此派生）
          plane_type: unit.type,
          plane_code: unit.code,
          aircraft_number: unit.aircraft,
          factory_number: unit.factory,
          record_type: pick(recordTypes),
          icd_version: icd,
          create_time: create
        });
      }
    }
    // 按日期倒序（与查询默认序一致），data_id 依序单调化
    out.sort((a, b) => (a.create_time < b.create_time ? 1 : -1));
    out.forEach((f, i) => { f.data_id = `D${f.create_time.slice(0, 10).replace(/-/g, '')}${String(1000 + i)}`; });
    return out;
  })()
};

/* ---------- 处理状态派生口径（v3.2） ----------
 * judge_status = 1 → 已判读（绿）
 * judge_status = 2 → 未判读（灰）
 * judge_status = 3 → 判读中（蓝，规则明细尚未生成）
 */
function fileStatusOf(f) {
  if (f.judge_status === 1) return { key: 'judged', label: '已判读' };
  if (f.judge_status === 3) return { key: 'judging', label: '判读中' };
  return { key: 'unjudged', label: '未判读' };
}

/* 任务类型派生 */
function taskTypeOf(f) {
  return f.task_type === 'manual'
    ? { key: 'manual', label: '手动' }
    : { key: 'auto', label: '自动' };
}

/* 通过情况汇总：由规则明细统计派生（列显示与弹层明细严格一致）
 * 未判读 → null；已判读 → { passed, failed, abnormal, total }
 */
function judgeSummaryOf(f) {
  if (f.judge_status !== 1) return null;
  const passed = f.rules.filter((r) => r.result === 'passed').length;
  const failed = f.rules.filter((r) => r.result === 'failed').length;
  const abnormal = f.rules.filter((r) => r.result === 'abnormal').length;
  return { passed, failed, abnormal, total: f.rules.length };
}

/* 状态筛选组：全部 / 已判读 / 判读中 / 未判读 */
const STATUS_GROUPS = [
  { label: '全部', value: '' },
  { label: '已判读', value: 'judged' },
  { label: '判读中', value: 'judging' },
  { label: '未判读', value: 'unjudged' }
];

/* 任务类型筛选组：全部 / 手动 / 自动 */
const TASK_TYPE_GROUPS = [
  { label: '全部', value: '' },
  { label: '手动', value: 'manual' },
  { label: '自动', value: 'auto' }
];

/* 字节 → 人类可读大小 */
function formatSize(bytes) {
  if (bytes == null) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
