(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  // 确保先展开
  tools[0].click(); await sleep(900)
  const row0 = () => document.querySelectorAll('.project-tree .el-tree-node')[0]
  const state = (tag) => {
    const r = row0()
    const child = r.querySelector(':scope > .el-collapse-transition ~ *, :scope > .el-tree-node__children')
      || r.querySelector(':scope > .el-tree-node__children')
    return {
      tag,
      nodeCls: r.className,
      childDisplay: child?.style.display || '无',
      childMaxH: child?.style.maxHeight || '无',
      childPaddingT: child?.style.paddingTop || '无',
      childCls: child?.className || '无',
      visRows: [...document.querySelectorAll('.project-tree .el-tree-node__content')]
        .filter((e) => e.getBoundingClientRect().height > 0).length
    }
  }
  const out = []
  out.push(JSON.stringify(state('T0_展开态')))
  tools[1].click()   // 收起
  out.push(JSON.stringify(state('T1_点击收起立即读')))
  await sleep(200)
  out.push(JSON.stringify(state('T2_200ms后')))
  await sleep(1500)
  out.push(JSON.stringify(state('T3_1.7s后')))
  await sleep(2000)
  out.push(JSON.stringify(state('T4_3.7s后')))
  return out
})()
