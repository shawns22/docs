(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  location.hash = '#/icd'
  await sleep(1200)
  const el = document.querySelector('.project-tree')
  if (!el) return { err: '切回 #/icd 后仍无 .project-tree', hash: location.hash }
  const ss = el.__vueParentComponent.setupState
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  const info = () => tools.map((b) => ({
    text: b.querySelector('.tree-tool__label')?.textContent,
    disabled: b.disabled,
    active: b.classList.contains('is-active')
  }))
  const out = []
  out.push('按钮初始: ' + JSON.stringify(info()) + ' susp=' + ss.followSuspended + ' cur=' + ss.currentSelectedId)
  tools[2].click(); await sleep(400)
  out.push('点1次(关跟随): susp=' + ss.followSuspended + ' cur=' + ss.currentSelectedId + ' active=' + tools[2].classList.contains('is-active'))
  tools[2].click(); await sleep(600)
  out.push('点2次(开跟随): susp=' + ss.followSuspended + ' cur=' + ss.currentSelectedId + ' active=' + tools[2].classList.contains('is-active'))
  return out
})()
