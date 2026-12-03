# fix-33 调研分析：阶段模板并入规则模板的标签栏

> 调研基线：前端 `03f0385` / 后端 `93f1d12a`（fix-32 已闭环）
> 全部结论来自实际读码。关键出处见文末「§6 关键证据」。

---

## 1. 规则列表的节点模型

规则工程树的数据来自 `GET /rule-projects/{id}/tree`，后端 `RuleProjectServiceImpl.tree()` 组装的节点只有三种类型：

| type | 含义 | 生成位置 |
|---|---|---|
| `PROJECT` | 规则工程 | `projects` 列表映射（`RuleProjectWorkspace.vue:107-112`） |
| `FOLDER` | 文件夹（`FP_RULE_FOLDER.PARENT_ID` 树） | `listProjectFolders` |
| `TEMPLATE` | 判读/规则模板 | `listProjectTreeTemplates`（只含 `template_type='judgement'` 的模板 + 工程绑定的 stage 模板） |

- `RuleProjectNodes.js` 的 `NODE_ICONS` / `NODE_TYPE_LABELS` 也只认这三种 ⇒ **前端不存在「机型节点」类型**
- 工程节点（`PROJECT`）在树上显示「工程名 + 机型名」（`RuleProjectTree.vue:378-380`，机型名来自 `/icd/airplane/list` 的 `airName`），
  右侧若 `node.stageTemplateId` 存在则显示一个 `stage-dot` 小圆点（title=「已绑定默认阶段」）⇒ **这就是用户口中的「机型节点」**
- 阶段模板**被显式从树里过滤掉**：`mapNodes()` 里 `filter((node) => node.type !== 'TEMPLATE' || String(node.id) !== String(stageTemplateId))`
  （`RuleProjectWorkspace.vue:156-164`）⇒ 阶段模板在树上没有节点

## 2. 规则模板现在的标签页机制（可复用）

| 环节 | 实现 | 出处 |
|---|---|---|
| 注册视图 | `viewRegistry.js` 注册 `CurrentTemplateEditor` | `viewRegistry.js:26` |
| 开标签 | `panelStore.addTab('templateEdit', 标题, null, 'CurrentTemplateEditor', { templateId })` | `RuleProjectWorkspace.vue:373-376` |
| 渲染 | `TabPanel` 用 `v-show` 常驻挂载 + `:is="tab.component"` + `v-bind="tab.data"` | `TabPanel.vue:289-297` |
| dirty 上报 | `CurrentTemplateEditor` 的 `watch(dirty)` → `panelStore.setTabDirty('templateEdit', props.tabId, val)` | `CurrentTemplateEditor.vue:23-25` |
| 关闭确认 | `before-tab-close="confirmTabClose"` → dirty 时弹「保存 / 不保存 / 取消」 | `RuleProjectWorkspace.vue:388+` |
| 全局保存 | `Toolbar.vue` 看 `panelStore.isTabDirty(key, activeTabId)` | `Toolbar.vue:28-30` |

⚠ **关键事实：`CurrentTemplateEditor` 已经完全支持「作为标签页」** —— `tabId` prop 存在时自动把 dirty 同步到 `templateEdit` 面板。
它同时还有一个 `projectStage` prop，用于「右侧独立阶段编辑器」模式（该模式下不传 `tabId`，dirty 落在组件自己的 `dirty` ref）。

## 3. 阶段模板现在的编辑路径（缺口所在）

```
单击工程节点
  → select(item)                       RuleProjectWorkspace.vue:514
  → projectOverview = false
  → stageProject = current（工程节点）  :226-228
  → 右侧渲染 <CurrentTemplateEditor project-stage>   :874-880
       └─ 组件内 dirty ref + confirmStageLeave()
       └─ panelStore.projectStageDirty = dirty       :646
```

三处与规则模板不一致：

1. **不在标签栏**：工作区里一个独立 `v-else-if` 分支，与 `TabPanel`（`panel-key="templateEdit"`）互斥
2. **dirty 走旁路**：`panelStore.projectStageDirty`（`panelStore.js:49`）是独立标志，`Toolbar.vue:34` 额外判断它
3. **离开确认语义不同**：`confirmStageLeave()` 只有「保存 / 不保存」，标签页的 `confirmTabClose()` 是「保存 / 不保存 / 取消」

另外 `openTemplate()` 有一段**分流**：

```js
// RuleProjectWorkspace.vue:354-360
async function openTemplate(nodeOrId) {
  const id = nodeOrId?.id ?? nodeOrId
  const project = treeData.value.find((item) => String(item.stageTemplateId) === String(id))
  if (project) return (await select(project)) ? project.key : undefined   // ← 阶段模板走「选中工程」而非开标签
  ...
}
```

⇒ 即便外部按阶段模板 id 调 `openTemplate`，也只会「选中工程节点」，进不了标签栏。

## 4. 后端为什么零改动

| 需求 | 后端能力 | 结论 |
|---|---|---|
| 读阶段模板 | `GET /templates/{id}` 返回 `TemplateCurrentResp`（含 `templateType='stage'`） | ✅ 已有 |
| 取阶段模板名 | 同上，`templateName` 字段 | ✅ 已有（前端多发一次 GET 取标题） |
| 编辑阶段内容 | `PUT /templates/{id}/stages/content`；`CurrentTemplateService.saveStages` | ✅ 已有 |
| 阶段模板存规则关联 | `fp_template_rule_stage` 中间表（`saveRules` 写） | ✅ 已有 |
| 建阶段模板 | `PUT /rule-projects/{id}/stage-template` → `RuleProjectStageApplicationService.initializeProjectStage` | ✅ 已有 |
| 阶段模板的导入问题清单 | `GET /templates/imports/{templateId}/issues` | ✅ 已有 |

⇒ **纯前端改造，后端不动。**

## 5. 三个必须处理的连带点（容易漏）

### 5.1 `showTabPanel` 会挡住标签页

```js
// RuleProjectWorkspace.vue:239-244
const showTabPanel = computed(() => {
  if (current.value?.type === 'PROJECT' || current.value?.type === 'FOLDER') return false
  ...
})
```

双击工程节点后若保持 `selected = 该工程节点`，则 `current.type === 'PROJECT'` ⇒ **TabPanel 被隐藏**，标签页看不见。
⇒ 需放宽：选中工程节点时，若当前激活的标签是**该工程的阶段模板**，则显示 TabPanel（同时保留树的选中高亮）。

### 5.2 阶段模板标签的运行绑定会丢

```js
// RuleProjectWorkspace.vue:308-320
const templateRunBinding = computed(() => {
  const node = templateId.value && nodeIndex.value.get('TEMPLATE-' + templateId.value)
  const project = stageProject.value ?? (node && projects.value.find(...))
  ...
})
```

阶段模板不在树上 ⇒ `nodeIndex.get('TEMPLATE-' + stageId)` 为 `undefined` ⇒ 拿不到 `airId` / `icdVersionId` ⇒
「开始运行」缺判读数据绑定。⇒ 需按 `stageTemplateId` 反查工程。

### 5.3 阶段模板的标签标题取不到树节点名

`openTemplate` 里 `nodeIndex.value.get('TEMPLATE-' + id)` 对阶段模板为 `undefined` ⇒ 标题会退化成「模板」。
⇒ 按 D3 取**阶段模板名**：创建标签前 `GET /templates/{id}` 拿 `templateName`。

## 6. 关键证据

- 节点类型只有三种：`ruleProjectNodes.js:13-14`、`RuleProjectServiceImpl.tree()`
- 工程节点显示机型名 + stage-dot：`RuleProjectTree.vue:378-385`
- 阶段模板被从树里过滤：`RuleProjectWorkspace.vue:156-164`
- 树双击只处理 TEMPLATE：`RuleProjectTree.vue:278-280`
- `openTemplate` 把阶段模板分流到 `select(project)`：`RuleProjectWorkspace.vue:354-360`
- 阶段模板独立编辑器 + `project-stage`：`RuleProjectWorkspace.vue:873-880`
- `CurrentTemplateEditor` 的 tab 模式 dirty 上报：`CurrentTemplateEditor.vue:22-25`
- `projectStageDirty` 旁路：`panelStore.js:49`、`Toolbar.vue:34,45`、`RuleProjectWorkspace.vue:646,698`
- `showTabPanel` 挡住 PROJECT：`RuleProjectWorkspace.vue:239-244`
- 运行绑定的 stage 分支：`RuleProjectWorkspace.vue:308-320`
- 阶段模板初始化接口：`RuleProjectWorkspace.vue:555-566` + `RuleProjectStageApplicationService`
- 工程概览的「默认阶段」统计块：`RuleProjectDetail.vue:59-66`
