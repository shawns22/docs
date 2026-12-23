(() => {
  const tools = [...document.querySelectorAll('.tree-tools .tree-tool')]
  return tools.map((b) => ({
    title: b.getAttribute('title'),
    hasLabel: !!b.querySelector('.tree-tool__label'),
    disabled: b.disabled,
    active: b.classList.contains('is-active')
  }))
})()
