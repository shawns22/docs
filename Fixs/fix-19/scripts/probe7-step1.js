(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tree = ss.treeRef
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  const visRows = () => [...document.querySelectorAll('.project-tree .el-tree-node__content')]
    .filter((e) => e.getBoundingClientRect().height > 0).length
  tools[0].click()
  await sleep(800)
  let opened = 0
  const nm = tree.store.nodesMap
  for (const k in nm) if (!nm[k].isLeaf && nm[k].expanded) opened++
  return 'click展开: expKeys=' + ss.expandedKeys.length + ' opened=' + opened + ' visRows=' + visRows() + ' susp=' + ss.followSuspended
})()
