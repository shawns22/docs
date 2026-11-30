(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tree = ss.treeRef
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  const visRows = () => [...document.querySelectorAll('.project-tree .el-tree-node__content')]
    .filter((e) => e.getBoundingClientRect().height > 0).length
  const st = (tag) => {
    const nm = tree.store.nodesMap
    let opened = 0
    for (const k in nm) if (!nm[k].isLeaf && nm[k].expanded) opened++
    return tag + ': expKeys=' + ss.expandedKeys.length + ' opened=' + opened
      + ' visRows=' + visRows() + ' cur=' + ss.currentSelectedId + ' susp=' + ss.followSuspended
  }
  const out = []
  // 每步 1.2s 充分等待（覆盖 0.3s 动画 + 渲染拍）
  tools[1].click(); await sleep(1200)
  out.push(st('S0_收起态'))
  tools[0].click(); await sleep(1200)
  out.push(st('S1_点展开'))
  tools[1].click(); await sleep(1200)
  out.push(st('S2_点收起'))
  tools[0].click(); await sleep(1200)
  out.push(st('S3_再展开'))
  tools[1].click(); await sleep(1200)
  out.push(st('S4_再收起'))
  tools[0].click(); await sleep(1200)
  out.push(st('S5_再展开'))
  tools[2].click(); await sleep(1200)
  out.push(st('S6_关联当前文件'))
  tools[1].click(); await sleep(1200)
  out.push(st('S7_收起挂起'))
  tools[2].click(); await sleep(1200)
  out.push(st('S8_挂起后关联'))
  return out
})()
