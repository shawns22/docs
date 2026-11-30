(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  // 先全收起
  tools[1].click(); await sleep(900)
  const child0 = () => document.querySelector('.project-tree .el-tree-node > .el-tree-node__children')
  child0().scrollIntoView()
  // rAF 采样器：60 帧，每 4 帧记一条
  const samples = []
  await new Promise((resolve) => {
    let frame = 0
    const tick = () => {
      const c = child0()
      if (c && frame % 4 === 0) {
        samples.push(frame + '|' + (c.className.replace(/el-tree-node__children ?/, '').trim() || '无transition类')
          + '|maxH=' + (c.style.maxHeight || '-')
          + '|disp=' + (c.style.display || '-'))
      }
      frame++
      if (frame < 75) requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
    // 第 10 帧时点击展开
    setTimeout(() => tools[0].click(), 170)
  })
  await sleep(300)
  const c = child0()
  samples.push('FINAL|' + (c.className.replace(/el-tree-node__children ?/, '').trim() || '无') + '|maxH=' + (c.style.maxHeight || '-') + '|disp=' + (c.style.display || '-'))
  return samples
})()
