/* task-02.1 原型交互 —— 规则工程树头部单行 + 模板多标签（三态互斥 / main 池同款示例） */
'use strict'

/* ═══════════ mock 数据 ═══════════ */
const TREE = [
  {
    key: 'P1', type: 'PROJECT', name: '测试工程', air: '机型1', stage: true,
    children: [
      {
        key: 'P1-F1', type: 'FOLDER', name: '结构规范',
        children: [
          { key: 'P1-T1', type: 'TEMPLATE', name: '巡航振动检查模板', stage: true, rules: 12 },
          { key: 'P1-T2', type: 'TEMPLATE', name: '发动机参数判读模板', rules: 34 },
          { key: 'P1-F2', type: 'FOLDER', name: '起落架专题', children: [
            { key: 'P1-T3', type: 'TEMPLATE', name: '着陆冲击分析模板', rules: 8 }
          ] }
        ]
      },
      { key: 'P1-F3', type: 'FOLDER', name: '飞控专项', children: [
        { key: 'P1-T4', type: 'TEMPLATE', name: '舵面偏转判读模板', rules: 21 }
      ] }
    ]
  },
  {
    key: 'P2', type: 'PROJECT', name: '试飞验证工程', air: '机型2', stage: false,
    children: [
      { key: 'P2-F1', type: 'FOLDER', name: '默认文件夹', children: [
        { key: 'P2-T1', type: 'TEMPLATE', name: '首飞基线模板', rules: 15 }
      ] }
    ]
  }
]

const ICD_TAB_SEED = {
  id: 'icd-12', kind: 'icd', refKey: null,
  title: 'FlightData-V1 · 报文#12',
  icd: {
    rows: [
      ['ALT_STD', 'int', '标准气压高度', 'm'],
      ['MACH', 'float', '马赫数', '—'],
      ['AOA_L', 'float', '左迎角', '°'],
      ['GEAR_LDW', 'bool', '左主起落架放下', '—'],
      ['ENG_N1', 'float', '左发低压转子转速', '%']
    ]
  }
}

/* ═══════════ 状态 ═══════════ */
const state = {
  expanded: new Set(['P1', 'P1-F1']),
  selectedKey: null,          // 树选中节点
  tabs: [],                   // { id, kind:'template'|'icd', refKey, title, dirty, node }
  activeTabId: null,
  seq: 1,
  closingTabId: null,
  follow: false,              // 定位按钮跟随态（对齐 ICD：常亮=跟随激活标签自动定位）
  propsOpen: true             // 模板编辑器下方属性视图开合
}

/* ═══════════ 工具 ═══════════ */
const $ = (id) => document.getElementById(id)
const el = (tag, cls, html) => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (html != null) n.innerHTML = html
  return n
}

function eachNode(nodes, fn, depth = 0, parentChain = []) {
  for (const n of nodes) {
    fn(n, depth, parentChain)
    if (n.children) eachNode(n.children, fn, depth + 1, [...parentChain, n])
  }
}
function findNode(key) {
  let hit = null
  eachNode(TREE, (n, d, chain) => { if (n.key === key) hit = { node: n, depth: d, chain } })
  return hit
}
function nodeIcon(type) {
  if (type === 'PROJECT') return '<svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M2 6h12M6 6v7.5"/></svg>'
  if (type === 'FOLDER') return '<svg viewBox="0 0 16 16"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3H6l1.5 2H13a1 1 0 0 1 1 1v6.5A1.5 1.5 0 0 1 12.5 14h-9A1.5 1.5 0 0 1 2 12.5z"/></svg>'
  return '<svg viewBox="0 0 16 16"><rect x="3" y="2.5" width="10" height="11" rx="1.5"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/></svg>'
}
function tabIcon(kind) {
  return kind === 'icd'
    ? '<svg viewBox="0 0 16 16"><path d="M2 8c2-3.4 4-5 6-5s4 1.6 6 5c-2 3.4-4 5-6 5s-4-1.6-6-5z"/><circle cx="8" cy="8" r="1.6"/></svg>'
    : '<svg viewBox="0 0 16 16"><rect x="3" y="2.5" width="10" height="11" rx="1.5"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/></svg>'
}
let toastTimer = null
function toast(msg) {
  const t = $('toast')
  t.textContent = msg
  t.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { t.hidden = true }, 2200)
}
function setStatus(msg) { $('statusText').textContent = msg }

/* ═══════════ 树渲染 ═══════════ */
function matchesFilter(node, kw) {
  if (!kw) return true
  return node.name.toLowerCase().includes(kw)
}
function subtreeHasMatch(node, kw) {
  if (matchesFilter(node, kw)) return true
  return (node.children || []).some((c) => subtreeHasMatch(c, kw))
}

function renderTree() {
  const body = $('treeBody')
  body.innerHTML = ''
  const kw = $('searchInput').value.trim().toLowerCase()

  const render = (nodes, depth, parentChain) => {
    for (const n of nodes) {
      if (kw && !subtreeHasMatch(n, kw)) continue
      const hasChildren = Array.isArray(n.children) && n.children.length > 0
      const expanded = state.expanded.has(n.key) || Boolean(kw)

      const row = el('div', 'tree-node-row node-row-' + n.type.toLowerCase())
      row.dataset.key = n.key
      row.style.paddingLeft = 8 + depth * 16 + 'px'
      if (n.key === state.selectedKey) row.classList.add('is-selected')

      const indent = el('span', 'node-indent')
      indent.style.width = '0px'
      row.appendChild(indent)

      const toggle = el('button', 'node-toggle' + (hasChildren ? (expanded ? ' expanded' : '') : ' is-leaf'))
      toggle.innerHTML = '<svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>'
      toggle.title = expanded ? '收起' : '展开'
      if (hasChildren) {
        toggle.addEventListener('click', (e) => {
          e.stopPropagation()
          if (state.expanded.has(n.key)) state.expanded.delete(n.key)
          else state.expanded.add(n.key)
          renderTree()
        })
      }
      row.appendChild(toggle)

      const icon = el('span', 'node-icon is-' + n.type.toLowerCase(), nodeIcon(n.type))
      row.appendChild(icon)

      const label = el('span', 'node-label')
      label.textContent = n.name
      label.title = n.name
      row.appendChild(label)

      if (n.type === 'PROJECT' && n.air) {
        const air = el('span', 'node-air')
        air.textContent = n.air
        row.appendChild(air)
      }

      const dot = el('span', 'node-stage-dot' + ((n.type === 'PROJECT' && n.stage) || (n.type === 'TEMPLATE' && n.stage) ? '' : ' spacer'))
      dot.title = n.stage ? '已绑定默认阶段' : ''
      row.appendChild(dot)

      /* 交互：单击选中（工程/文件夹切详情）；双击模板开标签 */
      row.addEventListener('click', () => onNodeClick(n))
      row.addEventListener('dblclick', () => onNodeDblclick(n))
      row.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        e.stopPropagation()
        openCtxMenu(e.clientX, e.clientY, n)
      })

      body.appendChild(row)
      if (hasChildren && expanded) render(n.children, depth + 1, [...parentChain, n])
    }
  }
  render(TREE, 0, [])

  if (kw && !body.children.length) {
    body.appendChild(el('div', 'tree-filter-empty', '没有匹配的节点'))
  }
}

/* ═══════════ 节点交互（D2：单击选中 / 双击开标签） ═══════════ */
function onNodeClick(node) {
  state.selectedKey = node.key
  if (node.type === 'TEMPLATE') {
    /* 单击模板：仅选中，不切右侧（若当前在详情/空态保持原样） */
    renderTree()
    setStatus('已选中模板：' + node.name + '（双击打开标签）')
    return
  }
  state.selectedKey = node.key
  renderTree()
  showDetail(node)
}

function onNodeDblclick(node) {
  if (node.type !== 'TEMPLATE') return
  openTemplateTab(node)
}

/* ═══════════ 标签（R2：main 池） ═══════════ */
function openTemplateTab(node, opts = {}) {
  const exist = state.tabs.find((t) => t.kind === 'template' && t.refKey === node.key)
  if (exist) {
    state.activeTabId = exist.id
    if (!opts.silent) toast('已切换到已打开的标签：' + node.name)
  } else {
    const tab = {
      id: 't' + state.seq++, kind: 'template', refKey: node.key,
      title: node.name, dirty: false, node
    }
    state.tabs.push(tab)
    state.activeTabId = tab.id
    if (!opts.silent) setStatus('打开模板标签：' + node.name)
  }
  state.selectedKey = node.key
  renderAll()
}

function openIcdSeedTab() {
  if (state.tabs.some((t) => t.id === ICD_TAB_SEED.id)) return
  state.tabs.push({ ...ICD_TAB_SEED, dirty: false })
}

function closeTab(id) {
  const tab = state.tabs.find((t) => t.id === id)
  if (!tab) return
  if (tab.dirty) {
    state.closingTabId = id
    $('confirmDesc').textContent = '「' + tab.title + '」有未保存的修改，关闭后将丢弃这些更改。'
    $('confirmMask').hidden = false
    return
  }
  doCloseTab(id)
}
function doCloseTab(id) {
  const idx = state.tabs.findIndex((t) => t.id === id)
  if (idx === -1) return
  const wasActive = state.activeTabId === id
  state.tabs.splice(idx, 1)
  if (wasActive) {
    state.activeTabId = state.tabs.length ? state.tabs[Math.max(0, idx - 1)].id : null
    if (!state.activeTabId) {
      /* 关闭最后激活的标签：回到树选中节点的详情或空态（三态互斥） */
      const sel = state.selectedKey && findNode(state.selectedKey)
      if (sel && sel.node.type !== 'TEMPLATE') showDetail(sel.node, { keepTabsHidden: true })
      else if (!sel) state.activeTabId = null
    }
  }
  renderAll()
  setStatus('已关闭标签')
}

function renderTabs() {
  const bar = $('tabbar')
  bar.innerHTML = ''
  for (const t of state.tabs) {
    const tab = el('div', 'tab' + (t.id === state.activeTabId ? ' is-active' : ''))
    tab.dataset.tabId = t.id
    tab.appendChild(el('span', 'tab-kind is-' + t.kind, tabIcon(t.kind)))
    const title = el('span', 'tab-title')
    title.textContent = t.title
    title.title = t.title
    tab.appendChild(title)
    if (t.dirty) tab.appendChild(el('span', 'tab-dirty', '*'))
    const close = el('button', 'tab-close', '×')
    close.title = '关闭 ' + t.title
    close.addEventListener('click', (e) => { e.stopPropagation(); closeTab(t.id) })
    tab.appendChild(close)
    tab.addEventListener('click', () => {
      state.activeTabId = t.id
      if (t.kind === 'template') state.selectedKey = t.refKey
      renderAll()
      if (state.follow && t.kind === 'template') locateActiveNode({ silent: true })
    })
    /* 标签右键菜单：关闭 / 关闭其他 / 关闭全部（对齐 TabPanel） */
    tab.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
      openTabCtxMenu(e.clientX, e.clientY, t)
    })
    bar.appendChild(tab)
  }
}

/* 标签右键菜单 */
function openTabCtxMenu(x, y, tab) {
  const menu = $('ctxMenu')
  menu.innerHTML = ''
  const add = (label, fn, cls) => {
    const item = el('div', 'ctx-item' + (cls ? ' ' + cls : ''), label)
    item.addEventListener('click', () => { menu.hidden = true; fn && fn() })
    menu.appendChild(item)
  }
  add('关闭', () => closeTab(tab.id))
  const others = state.tabs.filter((t) => t.id !== tab.id)
  add(others.length ? '关闭其他（' + others.length + '）' : '关闭其他', () => {
    const skipped = others.filter((t) => t.dirty)
    others.filter((t) => !t.dirty).forEach((t) => doCloseTab(t.id))
    state.activeTabId = tab.id
    renderAll()
    if (skipped.length) toast(skipped.length + ' 个未保存标签已跳过')
  }, others.length ? '' : 'is-disabled')
  add('关闭全部（' + state.tabs.length + '）', () => {
    const dirty = state.tabs.filter((t) => t.dirty)
    state.tabs.filter((t) => !t.dirty).slice().forEach((t) => doCloseTab(t.id))
    if (dirty.length) toast(dirty.length + ' 个未保存标签已跳过，请逐个关闭')
  }, 'is-danger')
  menu.hidden = false
  const rect = menu.getBoundingClientRect()
  menu.style.left = Math.min(x, window.innerWidth - rect.width - 8) + 'px'
  menu.style.top = Math.min(y, window.innerHeight - rect.height - 8) + 'px'
}

/* ═══════════ 右侧三态 ═══════════ */
function renderRight() {
  const tabState = $('tabState')
  const detailState = $('detailState')
  const emptyState = $('emptyState')
  const active = state.tabs.find((t) => t.id === state.activeTabId)

  if (active) {
    tabState.hidden = false
    detailState.hidden = true
    emptyState.hidden = true
    renderTabContent(active)
    return
  }
  tabState.hidden = true

  const sel = state.selectedKey && findNode(state.selectedKey)
  if (sel && (sel.node.type === 'PROJECT' || sel.node.type === 'FOLDER')) {
    detailState.hidden = false
    emptyState.hidden = true
    renderDetail(sel.node)
  } else {
    detailState.hidden = true
    emptyState.hidden = false
  }
}

/* 工程/文件夹详情（覆盖层：不显示标签栏） */
function renderDetail(node) {
  const box = $('detailState')
  const hasTabs = state.tabs.length > 0
  box.innerHTML = ''

  if (hasTabs) {
    const tip = el('div', 'detail-cover-tip')
    tip.appendChild(el('span', '', '当前显示的是' + (node.type === 'PROJECT' ? '工程' : '文件夹') + '详情（单击选中态）。'))
    const back = el('button', 'link-back')
    back.textContent = '返回当前模板标签'
    back.addEventListener('click', () => {
      const t = state.tabs.find((x) => x.id === state.activeTabId) || state.tabs[state.tabs.length - 1]
      if (t) { state.activeTabId = t.id; renderAll() }
    })
    tip.appendChild(back)
    box.appendChild(tip)
  }

  const inner = el('div', 'detail-inner')
  const isProject = node.type === 'PROJECT'

  const titleRow = el('div', 'detail-title-row')
  titleRow.appendChild(el('span', 'detail-title', node.name))
  titleRow.appendChild(el('span', 'detail-kind-badge', isProject ? '规则工程' : '文件夹'))
  inner.appendChild(titleRow)

  const sub = el('p', 'detail-sub')
  sub.textContent = isProject
    ? '机型：' + (node.air || '—') + ' · ICD 版本：' + (node.air === '机型1' ? 'FlightData20261126-V1' : '—')
    : '路径：' + node.name
  inner.appendChild(sub)

  if (isProject) {
    const stats = el('div', 'detail-stats')
    let folders = 0, templates = 0
    eachNode(node.children || [], (n) => {
      if (n.type === 'FOLDER') folders++
      if (n.type === 'TEMPLATE') templates++
    })
    for (const [num, label] of [[folders, '文件夹'], [templates, '判读模板'], [node.stage ? '已绑定' : '未绑定', '默认阶段']]) {
      const card = el('div', 'stat-card')
      card.appendChild(el('div', 'stat-num', String(num)))
      card.appendChild(el('div', 'stat-label', label))
      stats.appendChild(card)
    }
    inner.appendChild(stats)
  }

  const secTitle = el('p', 'detail-section-title', '子节点（双击模板可打开标签）')
  inner.appendChild(secTitle)

  const table = el('table', 'child-table')
  table.innerHTML = '<thead><tr><th>名称</th><th>类型</th><th>说明</th></tr></thead>'
  const tbody = el('tbody')
  for (const c of node.children || []) {
    const tr = el('tr')
    tr.appendChild(el('td', '', c.name))
    tr.appendChild(el('td', '', c.type === 'FOLDER' ? '文件夹' : '判读模板'))
    tr.appendChild(el('td', '', c.type === 'TEMPLATE' ? '包含 ' + (c.rules || 0) + ' 条规则' : (c.children || []).length + ' 个子节点'))
    tr.addEventListener('dblclick', () => {
      if (c.type === 'TEMPLATE') openTemplateTab(c)
      else { state.expanded.add(c.key); state.selectedKey = c.key; showDetail(c); renderTree() }
    })
    tr.addEventListener('click', () => {
      state.selectedKey = c.key
      if (c.type === 'TEMPLATE') { renderTree() }
      else { state.expanded.add(c.key); showDetail(c); renderTree() }
    })
    tbody.appendChild(tr)
  }
  table.appendChild(tbody)
  inner.appendChild(table)
  box.appendChild(inner)
}

/* 模板标签内容（编辑器模拟：任何输入 → dirty） */
function renderTabContent(tab) {
  const wrap = $('tabContent')
  wrap.innerHTML = ''

  if (tab.kind === 'icd') {
    const page = el('div', 'tab-page')
    const head = el('div', 'editor-header')
    head.appendChild(el('span', 'editor-title', tab.title))
    head.appendChild(el('span', 'editor-badge', 'ICD 报文详情'))
    head.appendChild(el('span', 'editor-badge', '来自 ICD 视图 · 同池演示'))
    page.appendChild(head)
    const body = el('div', 'tab-content')
    const table = el('table', 'icd-table')
    table.innerHTML = '<thead><tr><th>变量名</th><th>类型</th><th>说明</th><th>单位</th></tr></thead>'
    const tb = el('tbody')
    for (const r of tab.icd.rows) {
      const tr = el('tr')
      tr.appendChild(el('td', '', r[0]))
      tr.appendChild(el('td', '', '<span class="tag-type ' + r[1] + '">' + r[1] + '</span>'))
      tr.appendChild(el('td', '', r[2]))
      tr.appendChild(el('td', 'num', r[3]))
      tb.appendChild(tr)
    }
    table.appendChild(tb)
    body.appendChild(table)
    page.appendChild(body)
    wrap.appendChild(page)
    return
  }

  /* 模板编辑器模拟（还原真实布局：中央规则表 + 右侧条件库 + 下方属性视图） */
  const RULES = [
    { name: 'Rule 1', params: '阶段：起飞飞行，升起 类型：OR', cond: '等于', expect: '1.00, 0.00',
      child: { param: '心跳子', cond: '等于', expect: '1.00, 0.00' } },
    { name: 'Rule 2', params: '阶段： 类型：OR', cond: '不等于', expect: '0.00, 0.00',
      child: { param: '>', cond: '不等于', expect: '0.00, 0.00' } },
    { name: 'Rule 3', params: '阶段： 类型：OR', cond: '等于', expect: '0.00, 0.00',
      child: { param: '>', cond: '等于', expect: '0.00, 0.00' } }
  ]
  const CONDS = ['等于', '不等于', '信号或判断', '范围分析', '多通道差值范围判读', '心跳判读', '大于', '大于等于', '小于', '小于等于', '等值条件判读']

  const page = el('div', 'tab-page')
  const body = el('div', 'editor-body editor-body-v2')

  /* ── 中央：规则表 ── */
  const main = el('div', 'editor-main')
  const filter = el('div', 'editor-filter')
  const filterInput = el('input', 'form-input')
  filterInput.placeholder = '输入名称、参数或条件筛选'
  filter.appendChild(filterInput)
  main.appendChild(filter)

  const table = el('table', 'rule-table')
  table.innerHTML =
    '<thead><tr><th>名称</th><th>参数</th><th>条件</th><th>期望值</th><th>注释</th></tr></thead>'
  const tbody = el('tbody')
  const current = { cond: '不等于' }
  const onRulePick = (cond) => {
    current.cond = cond
    const propsTitle = $('propsTitle-' + tab.id)
    if (propsTitle) propsTitle.textContent = cond
    tbody.querySelectorAll('tr').forEach((tr) => tr.classList.remove('is-picked'))
    renderPropsPanel(tab, cond)
  }
  RULES.forEach((r, ri) => {
    const tr1 = el('tr', 'rule-row')
    tr1.innerHTML =
      '<td><label class="cell-check"><input type="checkbox"/><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></label>' +
      '<span class="rule-ico"><rect x="3" y="2.5" width="10" height="11" rx="1.5"/></svg></span><b>' + r.name + '</b></td>' +
      '<td class="muted">' + r.params + '</td><td></td><td></td><td></td>'
    tbody.appendChild(tr1)
    const tr2 = el('tr', 'rule-child')
    tr2.innerHTML =
      '<td class="indent"><label class="cell-check"><input type="checkbox"/><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5"/></svg></label><span class="rule-ico">&gt;</span>' +
      '<span class="muted">' + r.child.param + '</span></td>' +
      '<td></td><td>' + r.child.cond + '</td><td class="num">' + r.child.expect + '</td><td></td>'
    if (r.child.cond === '不等于') tr2.classList.add('is-picked')
    tr2.addEventListener('click', () => {
      tbody.querySelectorAll('tr').forEach((x) => x.classList.remove('is-picked'))
      tr2.classList.add('is-picked')
      onRulePick(r.child.cond)
    })
    tbody.appendChild(tr2)
    void ri
  })
  table.appendChild(tbody)
  main.appendChild(table)

  const status = el('div', 'editor-status', '已选 1 项')
  main.appendChild(status)
  body.appendChild(main)

  /* ── 右侧：条件库 ── */
  const lib = el('div', 'cond-lib')
  lib.appendChild(el('div', 'cond-lib-header', '<span class="lib-ico">◈</span> 条件库'))
  const libFilterWrap = el('div', 'cond-lib-filter')
  const libFilter = el('input', 'form-input')
  libFilter.placeholder = 'type filter text'
  libFilterWrap.appendChild(libFilter)
  lib.appendChild(libFilterWrap)
  const libTree = el('div', 'cond-lib-tree')
  libTree.appendChild(el('div', 'lib-group', '<span class="lib-fold">▾</span> 📁 数据判读'))
  let libCur = null
  for (const c of CONDS) {
    const item = el('div', 'lib-item' + (c === '不等于' ? ' is-current' : ''))
    item.innerHTML = '<span class="lib-branch">⋮─</span><span class="lib-ico2">⛨</span>' + c
    item.addEventListener('click', () => {
      if (libCur) libCur.classList.remove('is-current')
      libCur = item
      item.classList.add('is-current')
      onRulePick(c)
      toast('条件库选中：' + c + '（属性视图已联动）')
    })
    libTree.appendChild(item)
  }
  lib.appendChild(libTree)
  body.appendChild(lib)
  page.appendChild(body)

  /* ── 下方：属性视图 ── */
  page.appendChild(buildPropsPanel(tab, current.cond))

  wrap.appendChild(page)
  renderPropsVisibility(tab)
}

/* 属性视图（下方面板）：属性标签栏（可关闭）+ 条件属性表单；关闭后底部留恢复条 */
function buildPropsPanel(tab, cond) {
  const panel = el('div', 'props-panel')
  panel.dataset.tabId = tab.id

  const bar = el('div', 'props-tabbar')
  bar.appendChild(el('span', 'props-tab-ico', '▤'))
  bar.appendChild(el('span', 'props-tab-label', '属性'))
  const close = el('button', 'tab-close', '×')
  close.title = '关闭属性视图'
  close.addEventListener('click', () => {
    state.propsOpen = false
    renderPropsVisibility(tab)
    toast('属性视图已关闭，点击底部「属性」可恢复')
  })
  bar.appendChild(close)
  panel.appendChild(bar)

  const content = el('div', 'props-content')
  const title = el('p', 'props-title', cond)
  title.id = 'propsTitle-' + tab.id
  content.appendChild(title)

  const grid = el('div', 'props-grid')

  /* 左组：变量选择 */
  const gv = el('div', 'prop-group')
  const gvHead = el('div', 'prop-group-head')
  gvHead.appendChild(el('span', 'prop-fold', '▾'))
  gvHead.appendChild(el('span', '', '变量选择'))
  const gvOps = el('span', 'prop-ops')
  for (const [txt, tip] of [['＋', '添加'], ['−', '删除'], ['🖌', '编辑']]) {
    const b = el('button', 'prop-op', txt)
    b.title = tip
    b.addEventListener('click', () => toast('「' + tip + '（变量选择）」演示占位'))
    gvOps.appendChild(b)
  }
  gvHead.appendChild(gvOps)
  gv.appendChild(gvHead)
  const sigRow = el('div', 'prop-field-row')
  sigRow.appendChild(el('span', 'prop-label', '信号总名称：'))
  const sigInput = el('input', 'form-input')
  sigInput.placeholder = '请输入信号总名称'
  sigRow.appendChild(sigInput)
  gv.appendChild(sigRow)
  const mini = el('table', 'mini-table')
  mini.innerHTML =
    '<thead><tr><th>报文 / 位<br/>起始位置</th><th>信号ID</th><th>信号名称</th><th>期望值</th><th>公式</th></tr></thead><tbody><tr><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr></tbody>'
  gv.appendChild(mini)
  grid.appendChild(gv)

  /* 右组：参数 */
  const gp = el('div', 'prop-group')
  const gpHead = el('div', 'prop-group-head')
  gpHead.appendChild(el('span', 'prop-fold', '▾'))
  gpHead.appendChild(el('span', '', '参数'))
  gp.appendChild(gpHead)

  const paramRow = el('div', 'param-row')
  const mkNum = (label) => {
    const cell = el('div', 'param-cell')
    cell.appendChild(el('span', 'prop-label', label))
    const row = el('div', 'param-input-row')
    row.appendChild(el('span', 'param-radio', '○'))
    const num = el('input', 'form-input param-num')
    num.value = '0.00'
    row.appendChild(num)
    const more = el('button', 'param-more', '…')
    more.title = '选择变量'
    more.addEventListener('click', () => toast('「选择变量」演示占位'))
    row.appendChild(more)
    cell.appendChild(row)
    return cell
  }
  paramRow.appendChild(mkNum('期望值'))
  paramRow.appendChild(mkNum('持续时间(ms)'))
  gp.appendChild(paramRow)

  const quads = el('div', 'quad-row')
  for (const [head, ctrl] of [
    ['结果统计值精度', '<select class="form-select"><option>不单选</option><option>单选</option></select>'],
    ['报告绘图方式', '<select class="form-select"><option>绘图</option><option>列表</option></select>'],
    ['绘图类型', '<select class="form-select"><option>普通绘</option><option>对比绘</option></select>'],
    ['布局选择', '<span class="quad-inline">行：<select class="form-select"><option>3</option></select> 列：<select class="form-select"><option>1</option></select></span>']
  ]) {
    const q = el('div', 'quad')
    q.appendChild(el('div', 'quad-head', '▾ ' + head))
    q.appendChild(el('div', 'quad-body', ctrl))
    quads.appendChild(q)
  }
  gp.appendChild(quads)
  grid.appendChild(gp)

  content.appendChild(grid)
  panel.appendChild(content)

  /* 属性输入 → dirty */
  panel.addEventListener('input', () => {
    if (!tab.dirty) { tab.dirty = true; renderTabs(); setStatus('有未保存的修改：' + tab.title) }
  })
  return panel
}
function renderPropsPanel(tab, cond) {
  const t = $('propsTitle-' + tab.id)
  if (t) t.textContent = cond
}
function renderPropsVisibility(tab) {
  const page = document.querySelector('.tab-page')
  if (!page) return
  const panel = page.querySelector('.props-panel')
  if (!panel) return
  let restore = page.querySelector('.props-restore')
  if (!state.propsOpen) {
    panel.hidden = true
    if (!restore) {
      restore = el('button', 'props-restore', '▤ 属性')
      restore.title = '恢复属性视图'
      restore.addEventListener('click', () => {
        state.propsOpen = true
        renderPropsVisibility(tab)
      })
      page.appendChild(restore)
    }
    restore.hidden = false
  } else {
    panel.hidden = false
    if (restore) restore.hidden = true
  }
}

/* ═══════════ 头部按钮（R1：SVG 三件套 + 新建） ═══════════ */
function flashBtn(btn) {
  btn.classList.remove('is-flashing')
  void btn.offsetWidth
  btn.classList.add('is-flashing')
}

$('btnExpand').addEventListener('click', () => {
  eachNode(TREE, (n) => { if (n.children && n.children.length) state.expanded.add(n.key) })
  renderTree()
  setStatus('已全部展开')
  flashBtn($('btnExpand'))
})
$('btnCollapse').addEventListener('click', () => {
  state.expanded.clear()
  renderTree()
  setStatus('已全部收起')
  flashBtn($('btnCollapse'))
})
/* 定位（对齐 ICD 两态）：点击切换跟随；开启时立即定位且切换模板标签自动定位 */
function locateActiveNode(opts = {}) {
  const active = state.tabs.find((t) => t.id === state.activeTabId && t.kind === 'template')
  if (!active) {
    if (!opts.silent) toast('当前没有激活的模板标签，无法定位')
    return false
  }
  state.expanded.add(active.refKey)
  const hit = findNode(active.refKey)
  hit.chain.forEach((p) => state.expanded.add(p.key))
  renderTree()
  const row = document.querySelector('.tree-node-row[data-key="' + active.refKey + '"]')
  if (row) {
    row.scrollIntoView({ block: 'center' })
    row.classList.add('is-locate-flash')
    setTimeout(() => row.classList.remove('is-locate-flash'), 1500)
  }
  if (!opts.silent) setStatus('已定位到：' + active.title)
  return true
}
function renderFollowBtn() {
  const btn = $('btnLocate')
  btn.classList.toggle('is-active', state.follow)
  btn.title = state.follow ? '定位（跟随中：切换模板标签自动定位，点击解除）' : '定位（点击开启跟随）'
}
$('btnLocate').addEventListener('click', () => {
  state.follow = !state.follow
  renderFollowBtn()
  if (state.follow) {
    const ok = locateActiveNode({ silent: false })
    if (!ok) state.follow = false
    renderFollowBtn()
  } else {
    setStatus('已解除定位跟随')
  }
  flashBtn($('btnLocate'))
})
const onCreateProject = () => toast('「新建规则工程」弹窗演示占位（与现状一致）')
$('btnNew').addEventListener('click', onCreateProject)
$('btnEmptyNew').addEventListener('click', onCreateProject)

/* 搜索过滤 */
$('searchInput').addEventListener('input', () => {
  $('searchClear').hidden = !$('searchInput').value
  renderTree()
})
$('searchClear').addEventListener('click', () => {
  $('searchInput').value = ''
  $('searchClear').hidden = true
  renderTree()
})

/* ═══════════ 右键菜单（简版） ═══════════ */
function openCtxMenu(x, y, node) {
  const menu = $('ctxMenu')
  menu.innerHTML = ''
  const add = (label, fn, cls) => {
    const item = el('div', 'ctx-item' + (cls ? ' ' + cls : ''), label)
    item.addEventListener('click', () => { menu.hidden = true; fn && fn() })
    menu.appendChild(item)
  }
  if (node.type === 'TEMPLATE') add('打开模板（双击等效）', () => openTemplateTab(node))
  if (node.type === 'PROJECT' || node.type === 'FOLDER') add('查看详情（单击等效）', () => onNodeClick(node))
  if (node.type !== 'PROJECT') add('新建判读模板', () => toast('「新建判读模板」演示占位'))
  menu.appendChild(el('div', 'ctx-divider'))
  add('重命名', () => toast('「重命名」演示占位'))
  add('移动到…', () => toast('「移动到…」演示占位'))
  add('删除', () => toast('「删除」演示占位'), 'is-danger')

  menu.hidden = false
  const rect = menu.getBoundingClientRect()
  menu.style.left = Math.min(x, window.innerWidth - rect.width - 8) + 'px'
  menu.style.top = Math.min(y, window.innerHeight - rect.height - 8) + 'px'
}
document.addEventListener('click', () => { $('ctxMenu').hidden = true })
$('ctxMenu').addEventListener('click', (e) => e.stopPropagation())

/* ═══════════ 未保存确认 ═══════════ */
$('confirmCancel').addEventListener('click', () => {
  $('confirmMask').hidden = true
  state.closingTabId = null
})
$('confirmOk').addEventListener('click', () => {
  $('confirmMask').hidden = true
  if (state.closingTabId) doCloseTab(state.closingTabId)
  state.closingTabId = null
})

/* ═══════════ 分隔条拖拽 ═══════════ */
(() => {
  const splitter = $('paneSplitter')
  const pane = $('treePane')
  let startX = 0, startW = 0
  splitter.addEventListener('mousedown', (e) => {
    startX = e.clientX
    startW = pane.getBoundingClientRect().width
    splitter.classList.add('dragging')
    const onMove = (ev) => {
      const w = Math.max(190, Math.min(startW + (ev.clientX - startX), window.innerWidth * 0.45))
      pane.style.width = w + 'px'
    }
    const onUp = () => {
      splitter.classList.remove('dragging')
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    e.preventDefault()
  })
})()

/* ═══════════ 说明条 ═══════════ */
$('protoNoteClose').addEventListener('click', () => {
  const note = $('protoNote')
  note.classList.toggle('collapsed')
  $('protoNoteClose').textContent = note.classList.contains('collapsed') ? '展开说明' : '收起'
})

/* ═══════════ 启动 ═══════════ */
function renderAll() {
  renderTree()
  renderTabs()
  renderRight()
}
openIcdSeedTab()
renderAll()
renderFollowBtn()
setStatus('原型就绪 · 双击树中的「判读模板」节点体验多标签')
