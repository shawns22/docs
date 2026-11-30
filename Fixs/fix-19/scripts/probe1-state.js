// 第一轮只读诊断：真实窗口中 ICDProjectTree 的完整状态
(() => {
  const el = document.querySelector('.project-tree')
  if (!el) return { err: '页面中没有 .project-tree（是否未打开 ICD 页？）' }
  const comp = el.__vueParentComponent
  if (!comp) return { err: '拿不到组件实例' }
  const ss = comp.setupState
  const tree = ss.treeRef
  if (!tree || !tree.store) return { err: 'treeRef 为空', keys: Object.keys(ss) }
  const nm = tree.store.nodesMap
  const nodes = {}
  let opened = 0, leaf = 0
  for (const k in nm) {
    const n = nm[k]
    nodes[String(n.data.label)] = { type: n.data.type, expanded: n.expanded, isLeaf: n.isLeaf, visible: n.visible, idType: typeof n.data.id, idLen: String(n.data.id).length }
    if (!n.isLeaf && n.expanded) opened++
    if (n.isLeaf) leaf++
  }
  const tab = ss.activeMainTab
  return {
    totalNodes: Object.keys(nm).length,
    leafCount: leaf,
    nonLeafOpened: opened,
    expandedKeysLen: ss.expandedKeys.length,
    userExpandedKeysCount: ss.userExpandedKeys.size,
    followSuspended: ss.followSuspended,
    currentSelectedId: ss.currentSelectedId,
    activeTab: tab ? { title: tab.title, viewName: tab.viewName, dataKeys: tab.data ? Object.keys(tab.data) : null, blockId: tab.data?.blockId, versionId: tab.data?.versionId } : null,
    hasLocateTarget: ss.hasLocateTarget,
    isActiveLocate: ss.isActiveLocate,
    filterText: ss.filterText,
    nodes
  }
})()
