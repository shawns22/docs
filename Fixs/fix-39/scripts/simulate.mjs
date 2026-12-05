/**
 * fix-39 只读探针：用**前端真实纯函数**复现「规则复制粘贴后阶段引用」的丢失链路。
 *
 * 复用的真实实现（逐字拷贝自仓库，只改 import 形式）：
 *   frontend/src/renderer/src/pages/template/utils/templateStageDisplay.js
 *   frontend/src/renderer/src/pages/template/utils/templateTreeEditing.js  (cloneCopiedTreeNode)
 *
 * 不改任何生产代码，只在内存里跑。
 *
 * 运行：node docs/Fixs/fix-39/scripts/simulate.mjs
 * 期望（修复后）：场景 1~5 的 stageIds 全程保留；场景 6（规则只有 stageInfos、没有 stageIds）
 * 经 hydrate → clone → prepare 三步后 stageIds 有值、保存载荷不再是空数组。
 * 修复前的基线：场景 6 三步后 stageIds 恒为 undefined（立项时实测，见 issue.md G4）。
 */

const cloneReferences = (refs) => JSON.parse(JSON.stringify(refs || []))

// ---- templateStageDisplay.js 原文 ----
const getStageId = (stage) =>
  stage && typeof stage === 'object' ? (stage.stageId ?? stage.id) : stage
const getStageName = (stage) => {
  if (!stage || typeof stage !== 'object') return ''
  return stage.stageName || stage.name || stage.stageCode || ''
}
const getStageDisplayName = (stage, missingLabel = '阶段已失效') =>
  getStageName(stage) || missingLabel
const resolveDraftRuleStages = (
  rules,
  availableStages,
  sourceStatus,
  allowHistoricalFallback = true
) => {
  const availableById = new Map(availableStages.map((stage) => [String(getStageId(stage)), stage]))
  const authoritative = ['ready', 'unbound', 'unpublished'].includes(sourceStatus)
  return rules.map((rule) => {
    const existingInfos = Array.isArray(rule?.stageInfos) ? rule.stageInfos : []
    const existingById = new Map(
      existingInfos
        .filter((stage) => getStageId(stage) != null)
        .map((stage) => [String(getStageId(stage)), stage])
    )
    const explicitIds = Array.isArray(rule?.stageIds) ? rule.stageIds : []
    const stageIds = explicitIds.length
      ? explicitIds
      : existingInfos.map(getStageId).filter((stageId) => stageId != null)
    return {
      ...rule,
      // fix-39 G4：把解析出的 ID 一并回写。只写 stageInfos 的话，接口没给 stageIds 的规则
      // 在界面上看得到阶段，保存载荷里却是空数组 —— 后端先全删后插空，一次保存就清空整个模板的引用。
      stageIds: [...stageIds],
      stageInfos: stageIds.map((stageId) => ({
        stageId,
        stageName:
          getStageName(availableById.get(String(stageId))) ||
          (allowHistoricalFallback && !authoritative
            ? getStageName(existingById.get(String(stageId)))
            : '') ||
          null
      }))
    }
  })
}

// ---- templateTreeEditing.js 原文（cloneCopiedTreeNode）----
const childKeys = [
  'children',
  'childNodes',
  'subNodes',
  'logicNodes',
  'rootNode',
  'logicTree',
  'conditions',
  'child'
]
const cloneCopiedTreeNode = (raw, createId) => {
  const copy = JSON.parse(JSON.stringify(raw))
  const visit = (node) => {
    for (const key of [
      'id',
      'stageId',
      'ruleId',
      'nodeId',
      'logicNodeId',
      'conditionNodeId',
      'groupNodeId',
      'rootNodeId',
      'parentNodeId'
    ])
      delete node[key]
    node._clientId = createId()
    for (const key of childKeys) {
      if (Array.isArray(node[key])) node[key].forEach(visit)
      else if (node[key] && typeof node[key] === 'object') visit(node[key])
    }
    if (node.variableRefs) node.variableRefs = cloneReferences(node.variableRefs)
    for (const variable of node.variableRefs || []) {
      delete variable.id
      delete variable.conditionNodeId
    }
    for (const argument of node.arguments || []) {
      delete argument.id
      delete argument.argumentId
      delete argument.conditionNodeId
    }
  }
  visit(copy)
  return copy
}

// ---- 场景：GET /templates/{id}/rules 返回的一条规则（后端 TemplateRuleTreeResp）----
// 雪花 ID 经 http.js parseJsonSafeBigInt 后是**字符串**
const ruleFromApi = {
  ruleId: '1937462819347462819',
  stageIds: ['1937462819347462801'],
  stageInfos: [{ stageId: '1937462819347462801', stageName: '阶段剖析' }],
  judgementVersionId: '1937462819347462819',
  ruleCode: 'RULE_ABC',
  ruleName: '规则A',
  description: '备注',
  sortNo: 1,
  logicType: 'OR',
  children: []
}

const availableStages = [{ stageId: '1937462819347462801', stageName: '阶段剖析' }]

console.log('=== 0. GET 返回的规则 ===')
console.log(JSON.stringify(ruleFromApi, null, 2))

console.log('\n=== 1. 打开草稿：hydrateDraftRuleStages(loadedItems) ===')
const hydrated = resolveDraftRuleStages([ruleFromApi], availableStages, 'ready', true)
console.log(JSON.stringify(hydrated[0], null, 2))

console.log('\n=== 2. 复制：clipboardStore.copy 深拷贝 ===')
const clipboardEntry = JSON.parse(JSON.stringify([{ nodeClass: 'rule', raw: hydrated[0] }]))
console.log(JSON.stringify(clipboardEntry[0].raw, null, 2))

console.log('\n=== 3. 粘贴：cloneCopiedTreeNode ===')
const cloned = cloneCopiedTreeNode(clipboardEntry[0].raw, () => 'copy-1')
console.log(JSON.stringify(cloned, null, 2))
console.log('  -> stageIds =', JSON.stringify(cloned.stageIds))
console.log('  -> stageInfos =', JSON.stringify(cloned.stageInfos))

console.log('\n=== 4. 粘贴：prepareCopiedRoots -> resolveDraftRuleStages(..., false) ===')
const prepared = resolveDraftRuleStages([cloned], availableStages, 'ready', false)
console.log(JSON.stringify(prepared[0], null, 2))
console.log('  -> stageIds =', JSON.stringify(prepared[0].stageIds))
console.log('  -> stageInfos =', JSON.stringify(prepared[0].stageInfos))

console.log('\n=== 5. 保存载荷：buildRuleSavePayload 的 stageIds 取值 ===')
const persistedId = (value) => {
  if (value == null || value === '') return null
  return String(value).startsWith('temp-') ? null : value
}
const payloadStageIds = (Array.isArray(prepared[0]?.stageIds) ? prepared[0].stageIds : [])
  .map(persistedId)
  .filter((stageId) => stageId != null)
console.log('  -> payload.stageIds =', JSON.stringify(payloadStageIds))

console.log('\n=== 6. 对照：同一函数处理「只有 stageInfos 没有 stageIds」的规则 ===')
const onlyInfos = {
  ruleId: '1937462819347462820',
  stageInfos: [{ stageId: '1937462819347462801', stageName: '阶段剖析' }],
  ruleName: '规则B',
  children: []
}
const hydrated2 = resolveDraftRuleStages([onlyInfos], availableStages, 'ready', true)
console.log('  hydrate 后 stageIds =', JSON.stringify(hydrated2[0].stageIds))
const cloned2 = cloneCopiedTreeNode(hydrated2[0], () => 'copy-2')
console.log('  clone 后 stageIds =', JSON.stringify(cloned2.stageIds))
const prepared2 = resolveDraftRuleStages([cloned2], availableStages, 'ready', false)
console.log('  prepare 后 stageIds =', JSON.stringify(prepared2[0].stageIds))
