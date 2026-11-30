// 第五轮：两套树形态钉死
(async () => {
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tree = ss.treeRef
  const root = tree.store.root
  const out = []

  // store 链：root.childNodes 的直接孩子
  out.push('store链 root.childNodes=' + JSON.stringify(root.childNodes.map((c) => ({
    seedId: c.id, label: c.data?.label, dataId: c.data?.id, level: c.level,
    childCount: c.childNodes?.length
  }))))

  // 渲染链：DOM 顶层机型行的组件 node
  const rows = [...document.querySelectorAll('.project-tree > .tree-content > .el-tree > .el-tree-node')]
  out.push('DOM顶层行数=' + rows.length)
  rows.forEach((r, i) => {
    const comp = r.__vueParentComponent
    const n = comp?.props?.node
    out.push('DOM顶层[' + i + '] label=' + r.textContent.slice(0, 14)
      + ' nodeSeedId=' + n?.id + ' nodeId=' + JSON.stringify(n?.data?.id)
      + ' 在root.childNodes=' + (n ? root.childNodes.includes(n) : 'N/A')
      + ' 该node.childNodes=' + JSON.stringify((n?.childNodes || []).map((c) => c.data?.label)))
  })

  // V1 行的组件 node 的 parent 是谁
  const v1row = rows.flatMap((r) => [...r.querySelectorAll('.el-tree-node')]).find((r) => r.textContent.trim().startsWith('V1'))
  const v1comp = v1row?.__vueParentComponent?.props?.node
  if (v1comp) {
    out.push('V1渲染node: seedId=' + v1comp.id + ' parent=' + v1comp.parent?.data?.label
      + '(seedId=' + v1comp.parent?.id + ') parent在root.childNodes=' + root.childNodes.includes(v1comp.parent))
  }
  return out
})()
