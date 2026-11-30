window.__raf = null
;(async () => {
  const raf = () => new Promise((res) => {
    const t0 = performance.now()
    requestAnimationFrame(() => res('rAF ok dt=' + Math.round(performance.now() - t0) + 'ms'))
    setTimeout(() => res('rAF NOT fired in 600ms'), 600)
  })
  window.__raf = await raf()
  // 连测 3 帧
  const seq = []
  for (let i = 0; i < 3; i++) seq.push(await raf())
  window.__raf = window.__raf + ' | ' + seq.join(' | ')
})()
'kicked'
