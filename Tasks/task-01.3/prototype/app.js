/* ============================================================
 * app.js — task-01.3 多视图原型 v3：状态 / 渲染 / 交互
 *
 * 交互契约（v3，2026-11-28 需求方确认口径）：
 *  - 表头两种视图统一 8 列：日期 / 文件名称 / 文件大小 / 任务类型 /
 *    处理状态 / 通过情况 / 规则详情 / 操作
 *  - 处理状态 = 已判读 / 未判读（判读任务管理口径，非解析口径）
 *  - 任务类型 = 手动 / 自动（筛选条同样支持）
 *  - 通过情况 = 判读结果汇总「N通过，N未通过，N异常」，
 *    通过=绿 / 未通过=红 / 异常=黄；未判读显示 —
 *  - 规则详情 = 点击打开逐条规则判定弹层（与汇总列严格一致）
 *  - 树两级：机型(plane_type) → 机号(plane_code)；点机号右侧展示该机号文件
 *  - 视图模式（tree/list）持久化 localStorage，刷新恢复
 *  - 树形模式：范围由资源树控制（筛选条 机型/机号 禁用）
 *    列表模式：独立条件查询（机型/机号/任务类型/处理状态/日期）
 *  - 排序：日期 / 文件名称 / 文件大小 / 处理状态，升→降→取消循环
 *  - 操作入口：预览报告（预留，点击 toast）+ 下载报告（预留禁用）
 *  - 行右键菜单（文件维度）：查看详情 / 预览报告 / 下载报告（预留禁用）
 * ============================================================ */

/* ---------- Lucide 内联 SVG（零外部依赖，离线可开） ---------- */
const ICONS = {
  chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
  plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
  fileIcon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
  listChecks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>'
};

const VIEW_STATE_KEY = 'fp-task-proto:viewMode';
let loadSerial = 0; // 查询序号：仅最新一次查询允许写回视图

/* ---------- 状态 ---------- */
const state = {
  viewMode: 'tree',            // tree | list（localStorage 持久化）
  treeExpanded: {},            // 机型节点展开状态
  treeSel: { planeType: null, planeCode: null }, // 树形选择（仅 tree 模式生效）
  filters: { planeType: '', planeCode: '', taskType: '', statusGroup: '', dateStart: '', dateEnd: '' },
  sort: { key: null, dir: 'asc' },
  pageNum: 1,
  pageSize: 20,
  currentFileId: null
};

/* ---------- 工具 ---------- */
const $ = (sel) => document.querySelector(sel);
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function display(v) { return v == null || v === '' ? '—' : v; }

function toast(msg) {
  const host = $('#toastHost');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

/* ---------- 树形资源树（机型 → 机号） ---------- */
async function renderTree() {
  const root = $('#treeRoot');
  const types = await fetchPlaneTree();
  const sel = state.treeSel;
  const selectedCls = (type, code) =>
    sel.planeType === type && sel.planeCode === code ? ' is-selected' : '';

  let html = `
    <button type="button" class="tree-node-row${sel.planeType === null ? ' is-selected' : ''}" data-action="tree-all">
      <span class="node-icon">${ICONS.folder}</span><span>全部机号</span>
      <span class="node-count">(${MOCK_DB.files.length} 文件)</span>
    </button>
    <ul style="margin:4px 0 0;padding:0;list-style:none">`;

  for (const [type, codes] of types) {
    const expanded = !!state.treeExpanded[type];
    const typeCount = [...codes.values()].reduce((a, b) => a + b, 0);
    html += `
      <li class="tree-node${expanded ? ' is-expanded' : ''}">
        <button type="button" class="tree-node-row${selectedCls(type, null)}" data-action="tree-type" data-type="${esc(type)}">
          <span class="twisty">${ICONS.chevronRight}</span>
          <span class="node-icon">${ICONS.folder}</span>
          <span title="${esc(type)}">${esc(type)}</span>
          <span class="node-count">(${typeCount} 文件)</span>
        </button>
        <ul class="tree-node-children">`;
    for (const [code, count] of codes) {
      html += `
          <li class="tree-node">
            <button type="button" class="tree-node-row${selectedCls(type, code)}" data-action="tree-code" data-type="${esc(type)}" data-code="${esc(code)}">
              <span class="twisty leaf-hidden">${ICONS.chevronRight}</span>
              <span class="node-icon">${ICONS.plane}</span>
              <span title="机号 ${esc(code)}">${esc(code)}</span>
              <span class="node-count">(${count})</span>
            </button>
          </li>`;
    }
    html += '</ul></li>';
  }
  html += '</ul>';
  root.innerHTML = html;

  root.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (action === 'tree-all') {
        state.treeSel = { planeType: null, planeCode: null };
      } else if (action === 'tree-type') {
        const type = btn.dataset.type;
        state.treeExpanded[type] = !state.treeExpanded[type];
        state.treeSel = { planeType: type, planeCode: null };
      } else if (action === 'tree-code') {
        state.treeSel = { planeType: btn.dataset.type, planeCode: btn.dataset.code };
      }
      state.pageNum = 1;
      renderTree();
      renderBreadcrumb();
      loadTasks();
    });
  });
}

function renderBreadcrumb() {
  const sel = state.treeSel;
  let html;
  if (!sel.planeType) {
    html = `全部机号<span class="crumb-count">${MOCK_DB.files.length} 个数据文件</span>`;
  } else if (!sel.planeCode) {
    html = `${esc(sel.planeType)}<span class="crumb-count">机型下全部机号</span>`;
  } else {
    html = `${esc(sel.planeType)}<span class="crumb-sep">/</span>机号 ${esc(sel.planeCode)}<span class="crumb-count">数据文件</span>`;
  }
  $('#breadcrumb').innerHTML = html;
}

/* ---------- 表格单元格渲染 ---------- */
function statusBadge(status) {
  return `<span class="status-badge ${status.key}"><i></i>${esc(status.label)}</span>`;
}

function taskTypeBadge(tt) {
  return `<span class="type-badge ${tt.key}">${esc(tt.label)}</span>`;
}

/* 通过情况：三色汇总「N通过，N未通过，N异常」；未判读显示 — */
function judgeSummaryCell(summary) {
  if (!summary) return '<span class="judge-empty">—</span>';
  const parts = [];
  if (summary.passed) parts.push(`<span class="j-pass">${summary.passed}通过</span>`);
  if (summary.failed) parts.push(`<span class="j-fail">${summary.failed}未通过</span>`);
  if (summary.abnormal) parts.push(`<span class="j-abn">${summary.abnormal}异常</span>`);
  return `<span class="judge-summary" title="共 ${summary.total} 条判读规则">${parts.join('<span class="j-sep">，</span>')}</span>`;
}

/* ---------- 查询 ---------- */
function buildQuery() {
  const q = {
    pageNum: state.pageNum,
    pageSize: state.pageSize,
    taskType: state.filters.taskType,
    statusGroup: state.filters.statusGroup,
    dateStart: state.filters.dateStart || undefined,
    dateEnd: state.filters.dateEnd || undefined,
    sortKey: state.sort.key || undefined,
    sortDir: state.sort.dir
  };
  if (state.viewMode === 'tree') {
    // 树形模式：范围由资源树选择控制
    q.planeType = state.treeSel.planeType || undefined;
    q.planeCode = state.treeSel.planeCode || undefined;
  } else {
    // 列表模式：范围由筛选条控制
    q.planeType = state.filters.planeType || undefined;
    q.planeCode = state.filters.planeCode.trim() || undefined;
  }
  return q;
}

async function loadTasks() {
  const serial = ++loadSerial; // P6：丢弃过期响应，避免连续切换时空态/旧数据互串
  $('#tableSkeleton').hidden = false;
  $('#emptyState').hidden = true;
  try {
    const resp = await fetchFilePage(buildQuery());
    if (serial !== loadSerial) return;
    renderTable(resp);
  } finally {
    if (serial === loadSerial) $('#tableSkeleton').hidden = true;
  }
}

function renderTable(resp) {
  const { items, total, pageNum, pageSize } = resp;
  const tbody = $('#taskTbody');

  if (!items.length) {
    tbody.innerHTML = '';
    $('#emptyState').hidden = false;
  } else {
    $('#emptyState').hidden = true;
    tbody.innerHTML = items.map((f) => {
      const st = fileStatusOf(f);
      const tt = taskTypeOf(f);
      const summary = judgeSummaryOf(f);
      const dateText = f.create_time.slice(0, 10);
      const clickable = summary ? '' : 'is-static';
      return `
      <tr data-file-id="${esc(f.data_id)}" class="${f.data_id === state.currentFileId ? 'is-current' : ''}">
        <td class="code-text" title="${esc(display(f.plane_type))}">${esc(display(f.plane_type))}</td>
        <td class="code-text" title="${esc(display(f.plane_code))}">${esc(display(f.plane_code))}</td>
        <td class="code-text">${esc(dateText)}</td>
        <td class="filename-text" title="${esc(f.data_name)}">${esc(f.data_name)}</td>
        <td class="size-text">${esc(formatSize(f.data_size))}</td>
        <td>${taskTypeBadge(tt)}</td>
        <td>${statusBadge(st)}</td>
        <td>${judgeSummaryCell(summary)}</td>
        <td><button type="button" class="rule-link ${clickable}" data-op="rules" data-file-id="${esc(f.data_id)}" ${summary ? '' : 'disabled'} title="${summary ? '查看逐条规则判定' : '未判读，暂无规则判定结果'}">${ICONS.listChecks}<span>详情</span></button></td>
        <td><div class="op-cell">
          <button type="button" class="op-btn" data-op="preview" title="预览报告（预留入口）">${ICONS.eye}</button>
          <button type="button" class="op-btn is-disabled" data-op="download" title="下载报告（预留：本期不实现）">${ICONS.download}</button>
        </div></td>
      </tr>`;
    }).join('');
  }

  const from = total ? (pageNum - 1) * pageSize + 1 : 0;
  const to = Math.min(pageNum * pageSize, total);
  $('#rangeText').textContent = `显示 ${from}–${to} 条，共 ${total} 项`;
  renderPager(pageNum, pageSize, total);
}

/* ---------- 规则详情弹层 ---------- */
const RESULT_LABEL = { passed: '通过', failed: '未通过', abnormal: '异常' };

function openRuleModal(file) {
  const summary = judgeSummaryOf(file);
  if (!summary) { toast('该文件未判读，暂无规则判定结果'); return; }

  $('#ruleModalName').textContent = file.data_name;
  $('#ruleModalSub').textContent =
    `${file.plane_type} · 机号 ${file.plane_code} · ICD v${file.icd_version} · ` +
    `${file.task_type === 'manual' ? '手动' : '自动'}判读 · 判读日期 ${file.create_time.slice(0, 10)}`;

  $('#ruleModalSummary').innerHTML = `
    <span class="j-pass">${summary.passed} 通过</span>
    <span class="j-sep">/</span>
    <span class="j-fail">${summary.failed} 未通过</span>
    <span class="j-sep">/</span>
    <span class="j-abn">${summary.abnormal} 异常</span>
    <span class="rule-total">共 ${summary.total} 条规则</span>`;

  $('#ruleModalBody').innerHTML = file.rules.map((r) => `
    <div class="rule-row">
      <span class="rule-dot ${r.result}"></span>
      <div class="rule-row-main">
        <div class="rule-row-name">${esc(r.name)}<span class="rule-tag ${r.result}">${RESULT_LABEL[r.result]}</span></div>
        <div class="rule-row-note">${esc(r.note)}</div>
      </div>
    </div>`).join('');

  $('#ruleModalMask').hidden = false;
}

function closeRuleModal() { $('#ruleModalMask').hidden = true; }

function initRuleModal() {
  $('#ruleModalClose').addEventListener('click', closeRuleModal);
  $('#ruleModalMask').addEventListener('click', (e) => {
    if (e.target === $('#ruleModalMask')) closeRuleModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#ruleModalMask').hidden) closeRuleModal();
  });
}

/* ---------- 分页 ---------- */
function renderPager(pageNum, pageSize, total) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const pager = $('#pager');
  const btn = (label, target, opts = {}) =>
    `<button type="button" data-page="${target}" ${opts.disabled ? 'disabled' : ''} class="${opts.current ? 'is-current' : ''}">${label}</button>`;

  const nums = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - pageNum) <= 2) nums.push(p);
  }
  let html = btn('‹', pageNum - 1, { disabled: pageNum <= 1 });
  let prev = 0;
  for (const p of nums) {
    if (p - prev > 1) html += '<span class="pager-gap">…</span>';
    html += btn(String(p), p, { current: p === pageNum });
    prev = p;
  }
  html += btn('›', pageNum + 1, { disabled: pageNum >= pages });
  pager.innerHTML = html;
  pager.querySelectorAll('button[data-page]').forEach((b) => {
    b.addEventListener('click', () => {
      state.pageNum = Number(b.dataset.page);
      loadTasks();
    });
  });
}

/* ---------- 筛选条 ---------- */
function setFiltersDisabled(treeMode) {
  // 树形模式：范围由资源树控制 → 机型/机号筛选项整体隐藏；列表模式显示
  document.querySelectorAll('.filter-item.id-filter').forEach((el) => {
    el.hidden = treeMode;
  });
}

/* 段选筛选组通用初始化（处理状态 / 任务类型共用） */
function initSegGroup(hostSel, groups, onPick) {
  const host = $(hostSel);
  host.innerHTML = groups.map((g, i) =>
    `<button type="button" class="seg-btn${i === 0 ? ' is-active' : ''}" data-group="${g.value}">${g.label}</button>`
  ).join('');
  host.querySelectorAll('.seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      host.querySelectorAll('.seg-btn').forEach((x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      onPick(b.dataset.group);
    });
  });
}

function initFilters() {
  $('#fPlaneType').innerHTML = '<option value="">全部机型</option>' +
    MOCK_DB.planeTypes.slice().sort().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('');

  initSegGroup('#fStatus', STATUS_GROUPS, (v) => {
    state.filters.statusGroup = v;
    state.pageNum = 1; loadTasks();
  });
  initSegGroup('#fTaskType', TASK_TYPE_GROUPS, (v) => {
    state.filters.taskType = v;
    state.pageNum = 1; loadTasks();
  });

  $('#fPlaneType').addEventListener('change', (e) => {
    state.filters.planeType = e.target.value;
    state.pageNum = 1; loadTasks();
  });
  let codeTimer = null;
  $('#fPlaneCode').addEventListener('input', (e) => {
    clearTimeout(codeTimer);
    codeTimer = setTimeout(() => {
      state.filters.planeCode = e.target.value;
      state.pageNum = 1; loadTasks();
    }, 300);
  });
  $('#fDateStart').addEventListener('change', (e) => {
    state.filters.dateStart = e.target.value; state.pageNum = 1; loadTasks();
  });
  $('#fDateEnd').addEventListener('change', (e) => {
    state.filters.dateEnd = e.target.value; state.pageNum = 1; loadTasks();
  });
  $('#fReset').addEventListener('click', () => {
    state.filters = { planeType: '', planeCode: '', taskType: '', statusGroup: '', dateStart: '', dateEnd: '' };
    $('#fPlaneType').value = ''; $('#fPlaneCode').value = '';
    $('#fDateStart').value = ''; $('#fDateEnd').value = '';
    document.querySelectorAll('.filter-bar .status-seg').forEach((seg) => {
      seg.querySelectorAll('.seg-btn').forEach((x, i) => x.classList.toggle('is-active', i === 0));
    });
    state.pageNum = 1; loadTasks();
  });
}

/* ---------- 排序 ---------- */
function initSort() {
  document.querySelectorAll('th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sort.key !== key) state.sort = { key, dir: 'asc' };
      else if (state.sort.dir === 'asc') state.sort.dir = 'desc';
      else state.sort = { key: null, dir: 'asc' };
      document.querySelectorAll('th.sortable').forEach((x) => {
        x.querySelector('.sort-mark').textContent = '';
      });
      if (state.sort.key) th.querySelector('.sort-mark').textContent = state.sort.dir === 'asc' ? '▲' : '▼';
      state.pageNum = 1;
      loadTasks();
    });
  });
}

/* ---------- 视图切换 ---------- */
function applyViewMode(mode) {
  state.viewMode = mode;
  document.body.dataset.view = mode;
  document.querySelectorAll('.view-seg .seg-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.mode === mode);
  });
  setFiltersDisabled(mode === 'tree');
  try { localStorage.setItem(VIEW_STATE_KEY, mode); } catch { /* 隐私模式忽略 */ }
}

function initViewToggle() {
  let saved = 'tree';
  try { saved = localStorage.getItem(VIEW_STATE_KEY) || 'tree'; } catch { /* 忽略 */ }
  applyViewMode(saved === 'list' ? 'list' : 'tree');

  document.querySelectorAll('.view-seg .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (state.viewMode === b.dataset.mode) return;
      applyViewMode(b.dataset.mode);
      state.pageNum = 1;
      renderBreadcrumb();
      loadTasks();
    });
  });
}

/* ---------- 分栏拖拽 ---------- */
function initDividerDrag() {
  const divider = $('#treeDivider');
  const panel = $('#treePanel');
  divider.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    divider.classList.add('is-dragging');
    const startX = e.clientX;
    const startW = panel.getBoundingClientRect().width;
    const move = (ev) => {
      const w = Math.min(440, Math.max(180, startW + ev.clientX - startX));
      panel.style.width = `${w}px`;
    };
    const up = () => {
      divider.classList.remove('is-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
}

/* ---------- 上下文菜单（文件维度） ---------- */
const OPS = [
  { op: 'detail',  label: '查看详情',   icon: 'fileIcon', when: () => true },
  { op: 'rules',   label: '规则详情',   icon: 'listChecks', when: (f) => f.judge_status === 1, sepBefore: true },
  { op: 'preview', label: '预览报告',   icon: 'eye',      when: () => true, sepBefore: true },
  { op: 'download', label: '下载报告',  icon: 'download', when: () => false }
];

function findFile(fileId) {
  return MOCK_DB.files.find((f) => f.data_id === fileId);
}

function showCtxMenu(x, y, file) {
  const menu = $('#ctxMenu');
  menu.innerHTML = OPS.map((o) => {
    const enabled = o.when(file);
    return `${o.sepBefore && enabled ? '<div class="ctx-sep"></div>' : ''}
      <button type="button" class="ctx-item" data-op="${o.op}" ${enabled ? '' : 'disabled'}>
        ${ICONS[o.icon]}<span>${o.label}</span>
      </button>`;
  }).join('');
  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(x, window.innerWidth - rect.width - 8)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - rect.height - 8)}px`;

  menu.querySelectorAll('.ctx-item:not(:disabled)').forEach((b) => {
    b.addEventListener('click', () => {
      menu.hidden = true;
      runFileOp(b.dataset.op, file);
    });
  });
}

/* 文件维度操作（stub：均为预留入口，落地时按业务补充） */
function runFileOp(op, file) {
  if (op === 'detail') { toast(`查看文件详情：${file.data_name}（原型不跳转）`); return; }
  if (op === 'rules') { openRuleModal(file); return; }
  if (op === 'preview') { toast('预览报告：预留入口，报告预览本期不实现'); return; }
  if (op === 'download') { toast('下载报告：预留入口，本期不实现'); return; }
}

function initCtxMenu() {
  const tbody = $('#taskTbody');
  tbody.addEventListener('contextmenu', (e) => {
    const tr = e.target.closest('tr[data-file-id]');
    if (!tr) return;
    e.preventDefault();
    state.currentFileId = tr.dataset.fileId;
    tbody.querySelectorAll('tr').forEach((x) => x.classList.toggle('is-current', x === tr));
    showCtxMenu(e.clientX, e.clientY, findFile(tr.dataset.fileId));
  });
  tbody.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-file-id]');
    if (tr) {
      state.currentFileId = tr.dataset.fileId;
      tbody.querySelectorAll('tr').forEach((x) => x.classList.toggle('is-current', x === tr));
    }
    const opBtn = e.target.closest('[data-op]');
    if (opBtn && tr) {
      if (opBtn.classList.contains('is-disabled')) {
        toast(opBtn.dataset.op === 'download' ? '下载报告：预留入口，本期不实现' : '该文件未判读，暂无规则判定结果');
        return;
      }
      runFileOp(opBtn.dataset.op, findFile(tr.dataset.fileId));
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#ctxMenu')) $('#ctxMenu').hidden = true;
  });
  document.addEventListener('scroll', () => { $('#ctxMenu').hidden = true; }, true);
}

/* ---------- 刷新 / 分页大小 ---------- */
function initMisc() {
  $('#refreshBtn').addEventListener('click', () => {
    loadTasks();
    toast('列表已刷新（原型模拟）');
  });
  $('#pageSizeSel').addEventListener('change', (e) => {
    state.pageSize = Number(e.target.value);
    state.pageNum = 1;
    loadTasks();
  });
}

/* ---------- 启动 ---------- */
async function init() {
  initViewToggle();
  initFilters();
  initSort();
  initDividerDrag();
  initCtxMenu();
  initRuleModal();
  initMisc();
  await renderTree();
  renderBreadcrumb();
  await loadTasks();
}

init();
