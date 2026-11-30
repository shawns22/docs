// 第二轮：真实点击三个按钮，逐步记录状态演化
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  if (!el) return { err: 'no .project-tree' }
  const ss = el.__vueParentComponent.setupState
  const tree = ss.treeRef
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  const visRows = () => [...document.querySelectorAll('.project-tree .el-tree-node__content')]
    .filter((e) => e.getBoundingClientRect().height > 0).length
  const st = (tag) => {
    const nm = tree.store.nodesMap
    let opened = 0
    for (const k in nm) if (!nm[k].isLeaf && nm[k].expanded) opened++
    return tag + ': expKeys=' + ss.expandedKeys.length + ' userKeys=' + ss.userExpandedKeys.size
      + ' opened=' + opened + ' visRows=' + visRows() + ' cur=' + ss.currentSelectedId
      + ' susp=' + ss.followSuspended + ' activeBtn=' + ss.isActiveLocate
  }
  const out = []
  out.push('按钮状态: ' + JSON.stringify(tools.map((b) => ({ disabled: b.disabled, w: b.getBoundingClientRect().width }))))
  out.push(st('S0_初始'))

  if (tools.length < 3) return out

  tools[0].click(); await sleep(800)  // 展开
  out.push(st('S1_点展开'))
  tools[1].click(); await sleep(800)  // 收起
  out.push(st('S2_点收起'))
  tools[0].click(); await sleep(800)
  out.push(st('S3_再展开'))
  tools[1].click(); await sleep(800)
  out.push(st('S4_再收起'))
  tools[0].click(); await sleep(800)
  out.push(st('S5_再展开'))
  tools[2].click(); await sleep(800)  // 关联当前文件
  out.push(st('S6_点关联当前文件'))
  tools[1].click(); await sleep(800)  // 收起（挂起）
  out.push(st('S7_收起(挂起跟随)'))
  tools[2].click(); await sleep(800)  // 关联（应解除挂起并定位 2001）
  out.push(st('S8_挂起后点关联'))
  return out
})()
