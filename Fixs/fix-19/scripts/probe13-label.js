(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const el = document.querySelector('.project-tree')
  const ss = el.__vueParentComponent.setupState
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  const info = () => tools.map((b) => ({
    text: b.querySelector('.tree-tool__label')?.textContent,
    disabled: b.disabled,
    active: b.classList.contains('is-active')
  }))
  const out = []
  out.push('按钮初始: ' + JSON.stringify(info()))
  out.push('susp=' + ss.followSuspended + ' cur=' + ss.currentSelectedId)
  tools[2].click(); await sleep(400)   // 跟随开→关
  out.push('点1次(关跟随): susp=' + ss.followSuspended + ' cur=' + ss.currentSelectedId + ' active=' + tools[2].classList.contains('is-active'))
  tools[2].click(); await sleep(600)   // 关→开（有目标则定位）
  out.push('点2次(开跟随): susp=' + ss.followSuspended + ' cur=' + ss.currentSelectedId + ' active=' + tools[2].classList.contains('is-active'))
  return out
})()
