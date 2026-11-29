/* ============================================================
 * mock.js — task-01.3 原型 v2.1 单一数据源
 *
 * 数据源口径（已与需求方确认）：ClickHouse flight_platform.DATA_INFO
 * 本文件按 DATA_INFO 字段构造拟真 mock（仅保留本次界面用到的字段，
 * parse_priority / associated_state / data_path / packages / health_degree
 * 等未展示字段暂不携带）。
 *
 * 字段映射：
 *   机型       ← plane_type            机号   ← plane_code
 *   飞机号     ← aircraft_number       出厂编号 ← factory_number
 *   文件名称   ← data_name             文件大小 ← data_size（字节）
 *   ICD 版本名称 ← icd_version（解算版本）
 *   处理状态   ← parse_status（1 已解析 / 2 未解析）
 *   故障信息   ← error_message（未解析且报错 → 界面标「处理失败」红色）
 *   上传时间   ← create_time
 *  需求中的「任务类型」列：DATA_INFO 无对应字段，按确认不展示。
 * ============================================================ */

const MOCK_DB = {
  // 机型目录（树一级节点）
  planeTypes: ['J-10A', 'JH-7A', 'JL-9', 'Y-8C'],

  // 数据文件（DATA_INFO 行）—— 确定性生成器产出，纯静态、每次打开完全一致
  files: (() => {
    // 简单 LCG：固定种子保证可复现（不引入随机 API）
    let seed = 20261127;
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
    // 状态按机号内序号确定性分配（1 已解析 / 2 未解析 / 3 失败），
    // 保证每个机号都有「已解析 / 未解析 / 处理失败」三种样本，整体约 58/26/16 分布
    const statusPattern = [1, 2, 1, 3, 1, 1, 2, 1];
    const failReasons = [
      'ICD 版本与数据帧格式不匹配，解算中断（帧头校验失败）',
      '数据文件不完整：记录时长不足，末尾数据块缺失',
      '参数通道 CH-17 时间戳回退，解算器中止',
      '文件传输中断：校验和不一致，需重新上传',
      '解算版本未发布，文件等待关联可用版本',
      '采样率超出发解算器上限（>2MHz），解析终止'
    ];

    let seq = 0;
    const day0 = new Date('2026-11-12T08:00:00').getTime();
    const out = [];
    for (const unit of fleet) {
      for (let i = 0; i < unit.count; i++) {
        seq++;
        const st = statusPattern[i % statusPattern.length];
        const isFailed = st === 3;
        const isParsed = st === 1;
        // 上传时间：2026-11-12 ~ 11-27 区间推进，保持机号内先后
        const ts = day0 + Math.floor(rand() * 15) * 86400e3 + seq * 37e5;
        const d = new Date(ts);
        const pad = (n) => String(n).padStart(2, '0');
        const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
        const create = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        const sizeMB = Math.round((60 + rand() * 1140) * 10) / 10;
        out.push({
          data_id: `D${ymd}${String(1000 + seq)}`,
          data_name: `${unit.type.replace('-', '')}_${ymd}_${String(i + 1).padStart(3, '0')}.dat`,
          data_type: 'DAT',
          data_size: Math.round(sizeMB * 1024 * 1024),
          parse_status: isParsed ? 1 : 2,
          error_message: isFailed ? failReasons[seq % failReasons.length] : '',
          plane_type: unit.type,
          plane_code: unit.code,
          aircraft_number: unit.aircraft,
          factory_number: unit.factory,
          aircraft_type_alias: '',
          record_type: pick(recordTypes),
          icd_version: pick(icdByType[unit.type]),
          create_time: create
        });
      }
    }
    // 按上传时间倒序（与查询默认序一致），data_id 依序单调化
    out.sort((a, b) => (a.create_time < b.create_time ? 1 : -1));
    out.forEach((f, i) => { f.data_id = `D${f.create_time.slice(0, 10).replace(/-/g, '')}${String(1000 + i)}`; });
    return out;
  })()
};

/* ---------- 处理状态派生口径（已确认） ----------
 * parse_status = 1                → 已解析（绿）
 * parse_status = 2 且无 error     → 未解析（灰）
 * parse_status = 2 且有 error     → 处理失败（红），故障信息列展示 error_message
 */
function fileStatusOf(f) {
  if (f.parse_status === 1) return { key: 'parsed', label: '已解析' };
  if (f.error_message) return { key: 'failed', label: '处理失败' };
  return { key: 'unparsed', label: '未解析' };
}

/* 状态筛选组：全部 / 已解析 / 未解析 / 处理失败 */
const STATUS_GROUPS = [
  { label: '全部', value: '' },
  { label: '已解析', value: 'parsed' },
  { label: '未解析', value: 'unparsed' },
  { label: '处理失败', value: 'failed' }
];

/* 字节 → 人类可读大小 */
function formatSize(bytes) {
  if (bytes == null) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
