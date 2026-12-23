({
  hash: location.hash,
  hasProjectTree: !!document.querySelector('.project-tree'),
  treeToolsCount: document.querySelectorAll('.tree-tools .tree-tool').length,
  bodyChildren: document.body.children.length,
  appHtmlLen: (document.getElementById('app')?.innerHTML || '').length
})
