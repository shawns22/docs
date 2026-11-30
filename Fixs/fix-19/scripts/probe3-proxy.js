// 第三轮：proxy 同一性 + DOM dump + 组件视角赋值对照
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tree = ss.treeRef
  const nm = tree.store.nodesMap
  const out = []

  // 1. 机型节点 id 是否为 null（nodesMap 只有 10 个的谜底）
  const top = treeData0()
  function treeData0() { return ss.treeData ? ss.treeData[0] : null }
  const td0 = ss.treeData?.[0]
  out.push('机型层: label=' + td0?.label + ' id=' + JSON.stringify(td0?.id) + ' idType=' + typeof td0?.id
    + ' 第二机型id=' + JSON.stringify(ss.treeData?.[1]?.id))
  out.push('expandedKeys=' + JSON.stringify(ss.expandedKeys))

  // 2. proxy 同一性：ElTreeNode 组件持有的 node vs nodesMap 里的 node
  const rows = [...document.querySelectorAll('.project-tree .el-tree-node')]
  const verNode = rows.find((r) => r.textContent.includes('V1'))
  const comp = verNode?.__vueParentComponent
  let mapNode = null
  for (const k in nm) if (nm[k].data.label === 'V1') mapNode = nm[k]
  out.push('找到V1组件=' + !!comp + ' 找到V1mapNode=' + !!mapNode
    + ' 同一proxy=' + (comp && mapNode ? String(comp.props.node === mapNode) : 'N/A'))
  if (comp) out.push('组件视角expanded=' + comp.props.node.expanded + ' map视角=' + mapNode?.expanded)

  // 3. 组件视角赋值对照（mock E6）
  if (comp) {
    comp.props.node.expanded = true
    await sleep(500)
    const vis = () => [...document.querySelectorAll('.project-tree .el-tree-node__content')]
      .filter((e) => e.getBoundingClientRect().height > 0).length
    out.push('组件视角赋值true后: comp=' + comp.props.node.expanded + ' visRows=' + vis())
    comp.props.node.expanded = false
    await sleep(500)
    out.push('组件视角赋值false后: visRows=' + vis())
  }

  // 4. expandedKeys 数组替换触发 watcher（mock 中生效的路径）
  const allIds = []
  const walk = (list) => { for (const n of list || []) { allIds.push(n.id); walk(n.children) } }
  walk(ss.treeData)
  ss.expandedKeys = allIds.slice()
  await sleep(500)
  const vis2 = () => [...document.querySelectorAll('.project-tree .el-tree-node__content')]
    .filter((e) => e.getBoundingClientRect().height > 0).length
  let opened = 0
  for (const k in nm) if (!nm[k].isLeaf && nm[k].expanded) opened++
  out.push('expandedKeys替换后: expKeys=' + ss.expandedKeys.length + ' opened=' + opened + ' visRows=' + vis2())

  // 5. DOM dump（前 3 个节点的完整状态）
  const dump = rows.slice(0, 3).map((r) => ({
    label: r.textContent.slice(0, 20),
    cls: r.className,
    childrenDiv: r.querySelector(':scope > .el-collapse-transition, :scope > div') ? '有' : '无',
    childDivDisplay: r.querySelector(':scope > .el-tree-node__children')?.style.display || '无children容器',
    childDivMaxH: r.querySelector(':scope > .el-tree-node__children')?.style.maxHeight || ''
  }))
  out.push('DOM dump: ' + JSON.stringify(dump))
  return out
})()
