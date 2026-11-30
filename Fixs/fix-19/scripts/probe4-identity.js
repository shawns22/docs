// 第四轮：id 冲突取证 + 两个 node 的身份对比
(async () => {
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tree = ss.treeRef
  const nm = tree.store.nodesMap
  const out = []

  // 1. 全部数据的 id 清单（找冲突）
  const ids = []
  const walk = (list, path) => {
    for (const n of list || []) {
      ids.push(path + '>' + n.label + ' id=' + JSON.stringify(n.id))
      walk(n.children, path + '>' + n.label)
    }
  }
  walk(ss.treeData, '')
  out.push('数据id清单:\n' + ids.join('\n'))

  // 2. nodesMap 的 key 清单
  out.push('nodesMap keys=' + JSON.stringify(Object.keys(nm)))

  // 3. V1 的两个 node 身份对比
  const rows = [...document.querySelectorAll('.project-tree .el-tree-node')]
  const verNode = rows.find((r) => r.textContent.includes('V1') && !r.textContent.includes('V1.0B'))
  const comp = verNode?.__vueParentComponent
  let mapNode = null
  for (const k in nm) if (nm[k].data.label === 'V1') mapNode = nm[k]
  if (comp && mapNode) {
    const cn = comp.props.node, mn = mapNode
    out.push('V1组件node: seedId=' + cn.id + ' dataRef同=' + (cn.data === mn.data)
      + ' store同=' + (cn.store === mn.store)
      + ' parentSeedId=' + cn.parent?.id + '/' + mn.parent?.id
      + ' 组件data.id=' + JSON.stringify(cn.data?.id) + ' mapData.id=' + JSON.stringify(mn.data?.id))
    out.push('V1根root.childNodes[0].id=' + tree.store.root.childNodes.map((c) => c.id).join(',')
      + ' 组件机型node seedId=' + (comp.props.node.parent?.id) + ' root的机型child===' + (tree.store.root.childNodes[0] === comp.props.node.parent))
    // 4. 组件链上的机型节点在不在 nodesMap
    const planeCompNode = comp.props.node.parent
    let inMap = false
    for (const k in nm) if (nm[k] === planeCompNode) inMap = true
    out.push('组件链的机型node在nodesMap中=' + inMap + ' map中1001=' + !!nm['1001']
      + (nm['1001'] ? ' 1001是' + nm['1001'].data.label : ''))
    // 5. 两个 node 的 expanded 现值
    out.push('组件视角V1.expanded=' + cn.expanded + ' map视角V1.expanded=' + mn.expanded)
  }
  return out
})()
