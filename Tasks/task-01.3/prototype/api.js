/* ============================================================
 * api.js — API stub 层 v3（签名即未来真实接口的形状）
 *
 * 对接点（落地时替换实现、保持形状不变）：
 *  - fetchFilePage     → 数据源为 ClickHouse flight_platform.DATA_INFO
 *    （只读库；树形范围过滤由前端把机型/机号折算成查询条件，
 *     若后端提供聚合接口可改为直连，前端不再本地分组）
 *  - fetchPlaneTree    → 机型 → 机号 两级分组（DATA_INFO 按 plane_type / plane_code 聚合）
 *
 * v3：处理状态口径改为 已判读/未判读；新增任务类型过滤。
 * ============================================================ */

const API_DELAY_MS = 320;

function apiDelay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms == null ? API_DELAY_MS : ms));
}

/**
 * 分页查询数据文件（stub）。
 * @param {object} query
 *   pageNum / pageSize        分页
 *   planeType / planeCode     树形范围或列表筛选（机号精确匹配）
 *   taskType                  '' | manual | auto
 *   statusGroup               '' | judged | unjudged
 *   dateStart / dateEnd       日期范围 'yyyy-MM-dd'
 *   sortKey / sortDir         createTime | dataName | dataSize | status（判读状态）
 */
async function fetchFilePage(query) {
  await apiDelay();
  const q = query || {};
  let rows = MOCK_DB.files.slice();

  if (q.planeType) rows = rows.filter((f) => f.plane_type === q.planeType);
  if (q.planeCode) rows = rows.filter((f) => f.plane_code === q.planeCode);
  if (q.taskType) rows = rows.filter((f) => f.task_type === q.taskType);
  if (q.statusGroup) rows = rows.filter((f) => fileStatusOf(f).key === q.statusGroup);
  if (q.dateStart) rows = rows.filter((f) => f.create_time.slice(0, 10) >= q.dateStart);
  if (q.dateEnd) rows = rows.filter((f) => f.create_time.slice(0, 10) <= q.dateEnd);

  // 排序（默认 日期倒序）
  const statusOrder = { judged: 0, judging: 1, unjudged: 2 };
  const key = q.sortKey;
  if (key) {
    const dir = q.sortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      let va; let vb;
      if (key === 'status') { va = statusOrder[fileStatusOf(a).key]; vb = statusOrder[fileStatusOf(b).key]; }
      else if (key === 'dataName') { va = a.data_name; vb = b.data_name; }
      else if (key === 'dataSize') { va = a.data_size; vb = b.data_size; }
      else { va = a.create_time; vb = b.create_time; }
      return va < vb ? -dir : va > vb ? dir : 0;
    });
  } else {
    rows.sort((a, b) => (a.create_time < b.create_time ? 1 : -1));
  }

  const total = rows.length;
  const pageSize = q.pageSize || 20;
  const pageNum = Math.min(Math.max(1, q.pageNum || 1), Math.max(1, Math.ceil(total / pageSize)));
  const items = rows.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  return { items, total, pageNum, pageSize };
}

/** 机型 → 机号 树（stub）：DATA_INFO 按 plane_type / plane_code 两级聚合，带文件计数 */
async function fetchPlaneTree() {
  await apiDelay(120);
  const types = new Map();
  for (const f of MOCK_DB.files) {
    if (!types.has(f.plane_type)) types.set(f.plane_type, new Map());
    const codes = types.get(f.plane_type);
    codes.set(f.plane_code, (codes.get(f.plane_code) || 0) + 1);
  }
  return types;
}

/** 机型目录（stub） */
async function fetchPlaneTypes() {
  await apiDelay(80);
  return MOCK_DB.planeTypes.slice().sort();
}
