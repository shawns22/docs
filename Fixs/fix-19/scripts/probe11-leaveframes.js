(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  // 先全展开且等动画完
  tools[0].click(); await sleep(1200)
  const child0 = () => document.querySelector('.project-tree .el-tree-node > .el-tree-node__children')
  // rAF 采样收起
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
      if (frame < 100) requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
    setTimeout(() => tools[1].click(), 170)
  })
  await sleep(500)
  const c = child0()
  samples.push('FINAL|' + (c.className.replace(/el-tree-node__children ?/, '').trim() || '无') + '|maxH=' + (c.style.maxHeight || '-') + '|disp=' + (c.style.display || '-'))
  const visRows = () => [...document.querySelectorAll('.project-tree .el-tree-node__content')]
    .filter((e) => e.getBoundingClientRect().height > 0).length
  samples.push('visRows=' + visRows())
  return samples
})()
