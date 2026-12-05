# fix-40 任务规格：左侧工程树的复制 / 剪切 / 粘贴

> 配套：[solution.md](./solution.md)（逐情况方案）｜[issue.md](./issue.md)｜[tasks.md](./tasks.md)
> 状态：✅ **已闭环**（2026-12-05 立项并实施；用户指示「没有决策点就直接输出 tasks 并按流程执行」）
> 自动化验证（2026-12-05 补跑）：后端 compile EXIT=0、全量单测 123 通过（failures 0 / errors 0，含本任务 13 个新增用例）、前端 eslint 4 error 全为存量且不在改动文件、build EXIT=0；**接口级 V4 / V5（需后端在线 + 非 admin 账号）与眼验 E1~E12 仍待用户**

---

## §0a 上游依据

- 用户原话两句（见 issue.md §1）；方案 `solution.md` §0 ~ §9 与 §0.1 复核结论
- 代码基线：后端 `8e0795cd`（fix-39）｜前端 `981a140`（fix-39），开工时两仓工作区干净
- 读过的代码：`ruleProjectNodes.js`、`RuleProjectTree.vue`、`RuleProjectWorkspace.vue`、`api/template/*.js`、`components/icd/TreeContextMenu.vue`、`TemplateLogicTreeCanvas.vue`（快捷键守卫）、`RuleProjectServiceImpl`、`RuleProjectController`、`CurrentTemplateService#copy`、`TemplateDefinitionService#copyCurrentTemplate`、`TemplateContentService#copyByTemplateId`、`TemplateMapper.xml` / `RuleFolderMapper.xml`
- 禁区核对：Z1~Z7 **均不涉及**；Z5 —— **零新增错误码**（复用 `TEMPLATE.INVALID_REQUEST` / `RuleProjectErrorCode` 既有码）

## §0b 接手的前置问题

| 前置 | 状态 |
|---|---|
| fix-39（规则树粘贴 + 编辑器副本命名） | ✅ 已提交 `8e0795cd` / `981a140`；其编译 / 单测 / lint / build 未跑，与本任务一并留给用户验证 |
| fix-38（落位接口、排序 SQL） | ✅ 已提交；本任务复用其落位接口、修正其两条排序 SQL |
| 方案的 3 个待确认点 Q1 ~ Q3 | ✅ 见 solution.md §0 |

---

## §1 任务目标

### 1.1 做什么、什么算成

| 编号 | 目标 | 验收口径 |
|---|---|---|
| C1 | 左树的工程 / 文件夹 / 模板可以**复制 → 粘贴**（文件夹 / 模板可贴到任意工程，含来源工程；工程只能贴到机型节点） | 粘贴后目标位置出现新节点，排在最后、自动选中（人工眼验） |
| C2 | 文件夹 / 模板可以**剪切 → 粘贴**到同工程内移动 | 节点移动成功、内容原样；贴进自己的子文件夹被拦（人工眼验） |
| C3 | 粘贴出来的节点与**目标同级已有节点重名**时叫「原名-副本(N)」 | 同名 ⇒ `X-副本(1)`、再贴 ⇒ `X-副本(2)`；不重名保留原名 |
| C4 | 同工程内复制：阶段引用保留；把文件夹贴进它自己，副本里不会多出一层 | 眼验 E4；单测覆盖快照先于落库 |
| C5 | 复制工程时阶段模板、文件夹、模板整体复制，规则阶段引用指向新工程的阶段 | 打开副本里的规则，阶段引用生效（人工眼验） |
| C6 | 顺带修 fix-38：混排目录里新建 / 粘贴的节点确实排在最后 | 只有文件夹的目录里新建模板，排在末尾（人工眼验） |

### 1.2 不做什么

- 不做批量复制；不复制机型；不支持跨工程剪切；不复制历史版本 / 发布记录 / 运行记录
- 不动右侧编辑器（已随 fix-39 提交）；不动判读详情页（只读，零改动）
- 不新增错误码、不新增权限串（三个复制入口都用既有的 `template:edit`）
- 不改已发布契约、不动 `ruoyi-*`

### 1.3 任务分解（流程清单）

| 流程 | 目标 | 产物 | 验收判据 | spec 章节 |
|---|---|---|---|---|
| F1 | 决策与范围定案 | 复核结论、D1~D12 | solution §0.1 十三项全部有处置；看板有 fix-40 行 | §3 |
| F2 | 后端：内容复制与排序基础 | 阶段 ID 映射、`copyTemplate`、两条排序 SQL、起名工具 | 代码完成；单测已写 | §5.1 / §5.2 |
| F3 | 后端：三个复制入口 | `templates/copy` 改造、复制文件夹、复制工程 + RBAC / 单测 | 代码完成；单测已写 | §5.3 ~ §5.5 |
| F4 | 前端：左树剪贴板 | 菜单、判定、快捷键、变淡、粘贴执行、API 封装 | 语法解析通过；眼验清单就绪 | §5.6 |
| F5 | 验证与收口 | 眼验、compile / 单测、lint / build、提交、看板 | 按 §6 逐项有结果 | §6 |

---

## §2 规格来源与仓库事实

| 来源 | 原文 / 事实 | 本任务采用 |
|---|---|---|
| 用户原话 | 「只能跨工程，生成一份副本」 | 说的是工程本身：工程只能复制到机型节点、生成另一个独立工程；文件夹 / 模板同工程内也能复制 |
| 用户原话 | 「在粘贴在同级时，名称后面要加个副本（数字）」 | 仅同级重名时加「-副本(N)」 |
| `RuleProjectServiceImpl#createFolder / #reposition` | 文件夹同级重名是硬约束（`DUPLICATE_FOLDER_NAME`）；落位接口自带成环与重名校验 | 剪切复用落位接口；复制出的文件夹按规则 B 起名以满足约束 |
| `TemplateDefinitionService#buildCopiedTemplate` | 复制出的模板：新 id、新编码、所有者 = 当前用户、`PRIVATE`、`contentRevision = 0`；不复制版本 | 沿用；副本是草稿 |
| `TemplateMapper.xml#save` | 插入列不含 `stage_template_id` | 副本的模板级阶段绑定为空，由工程绑定决定（fix-39 D1） |
| `RuleProjectCreateReq` / `RuleFolderCreateReq` | 名称上限 200 | 副本命名的截断上限 |
| 画布快捷键 `TemplateLogicTreeCanvas.vue#handleShortcut` | `document` 级监听 + 「点画布激活、点别处失效」 | 左树照搬同一机制，互斥 |
| `RuleProjectWorkspace.vue#refresh` | 只加载尚未缓存的工程子树 | 粘贴后强制 `loadProjectTree(projectId, true)` |

---

## §3 决策点（已定案，2026-12-05）

| ID | 决策点 | 备选 | 结果 | 理由 |
|---|---|---|---|---|
| D1 | 文件夹 / 模板能否贴回来源工程 | 能 / 不能 | **能**（2026-12-05 用户指出后更正） | 用户原话「工程是独立的…只能跨工程」说的是**工程本身**：工程的副本只能是另一个独立工程，所以工程只贴到机型节点。同工程内复制一个模板改一改是常见用法，数据上也无障碍（同一个工程 = 同一套阶段模板） |
| D2 | 副本命名 | 每次都加 / 仅同级重名时加 / 不改名 | **仅同级重名时加**，格式 `原名-副本(N)`，N 从 1 起 | 用户原话「在粘贴在同级时」；不重名加后缀只是噪声 |
| D3 | 同级「同名」的范围 | 只比同类节点 / 任何类型节点 | **任何类型**（文件夹与模板互比；工程在机型内比） | 统一排序空间里两者并排显示 |
| D4 | 复制工程是否弹窗起名 | 弹 / 不弹 | **不弹**，自动「原名-副本(N)」 | 方案默认，用户未提异议 |
| D5 | 复制工程的粘贴目标 | 任意机型 / 仅源工程所在机型 | **仅源工程所在机型** | 工程绑定机型与 ICD；换机型用「切换机型和 ICD」 |
| D6 | 跨工程复制时规则的阶段引用 | 保留 / 不带 / 拦截 | **不带**（两工程恰好同一套阶段模板时保留）；复制工程时按映射改指新阶段 | 阶段跟随工程（fix-39 同口径） |
| D7 | 源工程的阶段模板已失效时复制工程 | 不绑阶段 / 初始化默认阶段 | **初始化默认阶段模板**，引用不带 | 与「新建工程」同口径 |
| D8 | 剪切怎么实现 | 新接口 / 复用 fix-38 落位接口 | **复用落位接口**，序号传最大值 | 成环、重名校验现成；零新增后端 |
| D9 | 机型 / 工程是否提供剪切 | 提供 / 不提供 | **不提供** | 机型是 ICD 主数据；工程在机型内用拖拽排序 |
| D10 | 新工程 / 新模板的归属 | 沿用源 / 归当前用户 | **归当前用户**（模板私有）；部门取当前用户的部门，没有时沿用源工程 | 与新建、与既有复制实现一致 |
| D11 | 快捷键作用域 | 全局 / 点左树后生效 | **点左树后生效**，Esc 取消剪切 | 与画布同一机制，互不干扰 |
| D12 | 验证节奏 | 编码即测 / 验证后统一跑 | **验证后统一跑** | 用户既定节奏 |
| D13 | 副本命名格式 | `原名副本(N)` / `原名-副本(N)` | **`原名-副本(N)`** —— 原名与「副本」之间一个半角连字符 | 用户 2026-12-05 要求；后端 `CopyNaming` 与前端 `uniqueCopyName`（fix-39）同步改，单测断言同步 |

---

## §4 实施范围

### 4.1 后端（`backend/flight-platform-backend/`）

| 文件 | 改动 |
|---|---|
| `.../template/service/impl/TemplateContentService.java` | `copyByTemplateId` 增加阶段 ID 映射重载（null = 沿用源阶段；映射里没有的引用丢弃），返回「源阶段 → 新阶段」映射 |
| `.../template/service/impl/TemplateDefinitionService.java` | 新增 `copyTemplate(...)`（可指定阶段映射与排序），`copyCurrentTemplate` 委托它；新增 record `CopiedTemplate` |
| `.../template/service/impl/CopyNaming.java`（新增） | 副本起名工具：`unique(name, used)`、`MAX_NAME_LENGTH = 200` |
| `.../template/service/impl/CurrentTemplateService.java` | `copy()`：名称可不传；跨工程不带阶段引用（不再拒绝），同工程内复制时引用保留 |
| `.../template/controller/request/TemplateCopyReq.java` | `templateName` 去掉 `@NotBlank`，加 `@Size(max = 200)` |
| `.../ruleproject/controller/RuleProjectController.java` | 新增 `POST /{projectId}/folders/{folderId}/copy`、`POST /{projectId}/copy`，权限 `template:edit` |
| `.../ruleproject/controller/request/RuleFolderCopyReq.java`（新增） | `targetProjectId`（必填）、`parentId` |
| `.../ruleproject/controller/request/RuleProjectCopyReq.java`（新增） | `name`（可不传，≤ 200） |
| `.../ruleproject/service/impl/RuleProjectTreeCopyService.java`（新增） | 复制文件夹、复制工程；先读快照、后落库（快照在插入副本之前读） |
| `resources/mapper/template/TemplateMapper.xml`、`resources/mapper/ruleproject/RuleFolderMapper.xml` | 「取下一个序号」改为跨文件夹、模板两张表取最大值 |
| `src/test/.../ruleproject/RuleProjectRbacTest.java` | 构造参数与两个新端点的权限断言 |
| `src/test/.../ruleproject/RuleProjectTreeCopyServiceTest.java`（新增） | 同工程内复制（引用保留、副本里不多出一层）、副本命名、阶段映射、失效阶段回退 |
| `src/test/.../template/TemplateContentCopyStageMappingTest.java`（新增） | 内容复制的三种阶段映射口径 |

**不新增错误码、不新增权限串、不新增表和列。**

### 4.2 前端（`frontend/flight-platform-frontend/`）

| 文件 | 改动 |
|---|---|
| `src/renderer/src/pages/template/rule-project/ruleProjectNodes.js` | 菜单加复制 / 剪切 / 粘贴；`clipboardPasteState` 判定「能否粘贴 + 原因」 |
| `.../rule-project/RuleProjectTree.vue` | 新增 prop `clipboard`；剪切节点变淡；快捷键；命令经 `command` 外抛 |
| `.../RuleProjectWorkspace.vue` | 剪贴板状态；复制 / 剪切 / 粘贴 / 取消剪切；强制重拉目标子树、展开、选中新节点、提示 |
| `src/renderer/src/api/template/template.js`、`ruleProject.js` | 三个复制接口封装 |
| `src/renderer/src/components/icd/TreeContextMenu.vue` | 菜单项可选的悬浮说明 `title` |
| `src/renderer/src/assets/toolbar/剪切.svg`（新增） | 剪切图标 |

### 4.3 并发与禁区

- 开工时两仓工作区干净（fix-39 已提交）；与 fix-36 / 37 / 38 的在途改动零重叠（均已提交）
- Z1~Z7 不涉及；`ruoyi-*` 不动；`mybatis-config.xml` 不动
- 行尾：前端 LF；后端沿用各文件原有行尾

---

## §5 关键行为契约

### 5.1 内容复制的阶段映射（`copyByTemplateId`）

```
stageIdMapping == null                      → 规则的阶段引用原样沿用源 stage_id（同一套阶段模板内）
stageIdMapping == 空表                       → 规则的阶段引用全部不带（跨工程）
stageIdMapping == {源阶段 → 新阶段}          → 引用按映射改指；映射里没有的引用丢弃
返回值                                      → 复制阶段模板时「源阶段 ID → 新阶段 ID」；复制规则模板时为空表
```

### 5.2 排序：取下一个序号

`nextTemplateSortOrder(projectId, folderId)` 与 `nextFolderSortOrder(projectId, parentId)` 都改为：该容器内**文件夹 + 判读模板**的 `max(sort_order) + 1`。

### 5.3 复制模板 `POST /templates/copy`

```
body: { sourceTemplateId, templateName?, projectId, folderId? }
  ├ 来源不是判读模板                        → TEMPLATE.INVALID_REQUEST「阶段模板不能复制」
  ├ templateName 为空                       → 目标容器（文件夹 + 模板）已有同名 ⇒「原名-副本(N)」，否则沿用源名
  └ 阶段引用：同工程内复制 ⇒ 保留；跨工程时源与目标工程同一套阶段模板 ⇒ 保留；否则不带（不再拒绝）
返回：新模板的 TemplateCurrentResp（新模板排在目标容器末尾，私有，所有者为当前用户）
```

### 5.4 复制文件夹 `POST /rule-projects/{pid}/folders/{fid}/copy`

```
body: { targetProjectId, parentId? }
  ├ 目标工程可以就是来源工程（同工程内复制，阶段引用保留）
  ├ 目标父目录不属于目标工程                  → RULE_PROJECT.FOLDER_NOT_FOUND
  ├ 先读源子树的快照，再插入副本文件夹（贴进文件夹自己或它的子目录时，副本里不会多出一层「自己」）
  ├ 顶层文件夹名：目标容器（文件夹 + 模板）已有同名 ⇒「原名-副本(N)」
  ├ 子树按树的展示顺序逐层复制，落在新文件夹里；子层容器是全新的 ⇒ 名字不变、序号从 1 起
  │   同一层里源模板本来就重名的，副本之间依次取号
  └ 模板的阶段引用：同工程内、或两工程同一套阶段模板 ⇒ 保留；否则不带
返回：新文件夹 ID；新文件夹排在目标容器末尾
```

### 5.5 复制工程 `POST /rule-projects/{pid}/copy`

```
body: { name? }
  ├ 当前用户没有部门且源工程也没有部门        → RULE_PROJECT.INVALID_DEPARTMENT
  ├ 源工程的机型 / ICD 绑定已失效             → RULE_PROJECT.INVALID_ICD_VERSION
  ├ name 为空                               → 该机型下已有同名工程 ⇒「原名-副本(N)」，否则沿用源名
  ├ 新工程：同机型、同 ICD、同描述；所有者 = 当前用户；排机型下最后
  ├ 阶段模板：源工程有可用阶段模板 ⇒ 整体复制并绑定，返回「源阶段 → 新阶段」映射
  │           没有可用阶段模板 ⇒ 初始化默认阶段模板（与新建工程一致），映射为空表
  └ 文件夹、模板：从工程根开始整体复制，规则的阶段引用按映射改指
返回：新工程的 RuleProjectResp
```

### 5.6 前端左树剪贴板

**状态**（`RuleProjectWorkspace` 持有）：`{ mode: 'copy' | 'cut', node }`，`node` 是左树节点对象。

**菜单**（`buildNodeMenu`，「新建」组之后新增一组）：

| 节点 | 复制 | 剪切 | 粘贴 |
|---|---|---|---|
| 机型 | 不出现 | 不出现 | 剪贴板里有**工程**时出现；非源工程所在机型 ⇒ 灰 |
| 工程 | 出现 | 不出现 | 剪贴板里有**文件夹 / 模板**时出现；剪切且不是来源工程 ⇒ 灰（复制到哪个工程都行） |
| 文件夹 | 出现 | 出现 | 同工程；另：剪切的是文件夹且目标是它自己或它的子孙 ⇒ 灰（复制不受此限） |
| 模板 | 出现 | 出现 | 不出现（模板不是容器） |

灰掉的「粘贴」带悬浮说明。只读（无 `template:edit` 或 `task-results` 模式）⇒ 整组不出现。

**快捷键**：鼠标按在左树里之后，Ctrl/Cmd+C 复制、X 剪切、V 粘贴、Esc 取消剪切，作用于当前选中节点；焦点在输入框时不响应；按在别处即失效。

**粘贴执行**：

| 剪贴板 | 目标 | 调用 | 成功后 |
|---|---|---|---|
| 复制工程 | 机型节点 | `POST /rule-projects/{id}/copy` `{}` | `refresh()` + 载入新工程子树；选中新工程 |
| 复制文件夹 | 工程 / 文件夹节点 | `POST /rule-projects/{id}/folders/{fid}/copy` | 强制重拉目标工程子树；展开目标；选中新文件夹 |
| 复制模板 | 工程 / 文件夹节点 | `POST /templates/copy` | 同上；选中新模板 |
| 剪切文件夹 / 模板 | 同工程的工程 / 文件夹节点 | `PUT /rule-projects/{id}/tree/placement`，`index` 传 `2147483647`（接口的序号是 32 位整数，后端截到末尾） | 清空剪贴板；强制重拉子树；选中被移动的节点 |

- 复制可反复粘贴；剪切粘贴一次后清空；再执行「复制」会覆盖剪切状态
- 失败：请求拦截器已提示；剪切内容保留（节点没动），可另选目标；重拉后源节点已不存在则清空剪贴板
- 剪切后的节点加 `is-cut`（半透明），直到粘贴、取消或被覆盖
- 定位新节点：先把到目标为止的每一层**自上而下逐层展开**（上一层的子节点注册进 el-tree 之后，下一层才找得到），再高亮并滚动过去；不改工作区的 `selected`，右侧打开的内容不受影响

---

## §6 验证方案

> 编码阶段不执行（D12）。用户眼验过后按本节统一跑，结果回填 §9。

### 6.1 后端

| # | 命令 / 动作 | 期望 |
|---|---|---|
| V1 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0，BUILD SUCCESS |
| V2 | 改前先记基线，再跑 `mvn -pl flight-platform-app -am test -Dspring.data.redis.port=6379` | failures 0 / errors 0，与基线一致 |
| V3 | `mvn -pl flight-platform-app -am test -Dspring.data.redis.port=6379 -Dsurefire.failIfNoSpecifiedTests=false -Dtest='RuleProjectTreeCopyServiceTest,TemplateContentCopyStageMappingTest,RuleProjectRbacTest'` | 新增用例 + RBAC 全绿 |
| V4 | 接口（需后端在线，启动前征得同意）：`POST /templates/copy` 同工程内复制一条模板 | `code = 200`；同级已有同名时名称为「X-副本(1)」，阶段引用保留 |
| V5 | **非 admin 账号**（只有 `template:view`）调两个新端点 | 403；admin 与有 `template:edit` 的账号正常 |

### 6.2 前端

| # | 命令 / 动作 | 期望 |
|---|---|---|
| V6 | `npx eslint` 仅 §4.2 列出的改动文件 | 0 problems |
| V7 | `npx electron-vite build --outDir <临时目录>`（dev 服务在跑时不覆盖 `out/`） | EXIT=0 |

### 6.3 眼验（用户，人工）

| # | 场景 | 期望 |
|---|---|---|
| E1 | 复制工程 → 在机型节点上粘贴；再粘一次 | 出现「X-副本(1)」「X-副本(2)」，阶段模板、文件夹、模板齐全；打开副本里一条带阶段的规则，阶段引用生效 |
| E2 | 复制文件夹 → 另一工程的文件夹 | 贴在该文件夹最后；目标有同名文件夹 ⇒「X-副本(1)」；里面的模板阶段引用为空 |
| E3 | 复制模板 → 其它工程 | 同级重名 ⇒「X-副本(1)」；不重名保留原名；副本为私有、所有者是自己 |
| E4 | **同工程内**复制一条模板 → 贴回同级；再复制一个文件夹 → 贴进它自己 | 模板名称变「X-副本(1)」、阶段引用保留；贴进自己的那份文件夹副本里不会多出一层「自己」 |
| E5 | 复制工程 → 别的机型节点 | 「粘贴」灰 |
| E6 | 剪切文件夹 → 同工程另一个文件夹；再试剪切到自己的子文件夹 | 前者移动成功且名字不变；后者「粘贴」灰 |
| E7 | 剪切 → 其它工程节点 | 「粘贴」灰 |
| E8 | 剪切后按 Esc；剪切后再执行复制 | 剪切状态取消、节点恢复不透明；复制覆盖剪切 |
| E9 | 点左树节点后按 Ctrl+C / X / V；再点画布后按 | 左树快捷键生效；点画布后是画布的复制粘贴，互不触发 |
| E10 | 只有文件夹的目录里新建一个模板；再粘贴一个模板进去 | 都排在最后（C6） |
| E11 | 判读详情页的左树 | 右键没有复制 / 剪切 / 粘贴；快捷键无反应 |
| E12 | 回归：拖拽排序、「移动到…」、重命名、删除、新建 | 照旧 |

---

## §7 风险

| # | 风险 | 处置 |
|---|---|---|
| R1 | 大工程整体复制在一个事务里，模板很多时耗时较长 | 复制走快照、单事务，保证要么全成要么全不动；前端粘贴期间不重复提交 |
| R2 | 跨机型复制后字段引用与目标 ICD 不一致 | 与 fix-39 同口径：保存不拦，「问题」页列出，逐个重选变量 |
| R3 | 两条排序 SQL 改成跨表，影响 fix-38 的新建落位 | 只影响「取下一个序号」；E10 覆盖，且对既有混排数据只会让新节点更靠后 |
| R4 | 用 `2147483647` 作为落位序号依赖后端截断 | 落位接口的序号是 32 位 `Integer`（`Number.MAX_SAFE_INTEGER` 会被拒收）；后端 `reposition` 已显式 `Math.min(index, members.size())`；E6 覆盖 |
| R5 | 全部改动未经编译 / 测试即交付眼验 | §6 清单原样保留，用户验证后统一跑；出问题另起修复 |
| R6 | 同工程内把文件夹贴进它自己或它的子目录，副本把刚建出来的自己又复制一层 | 快照在插入副本**之前**读；单测 `copyFolderWithinTheSameProjectKeepsStageReferencesAndDoesNotCopyTheCopyIntoItself` 断言只插入两个文件夹 |

---

## §8 待澄清项（不阻塞本任务）

| 项 | 处理 |
|---|---|
| 模板名后端不查重（导入除外） | 仅登记，不在本任务处理 |
| fix-38 / fix-39 的眼验与自动验证仍未做 | 由用户安排；本任务验证时一并覆盖排序 SQL |

---

## §9 实施后差异

### 9.1 改动规模（2026-12-05，未提交）

| 仓库 | 改动 |
|---|---|
| 后端 | 8 文件修改（+157 / −33）+ 6 文件新增。新增：`RuleFolderCopyReq`、`RuleProjectCopyReq`、`RuleProjectTreeCopyService`（约 330 行）、`CopyNaming`（88 行）、单测 `RuleProjectTreeCopyServiceTest`（9 用例）、`TemplateContentCopyStageMappingTest`（4 用例） |
| 前端 | 6 文件修改（+343 / −17）+ 1 文件新增（`assets/toolbar/剪切.svg`） |

### 9.2 与 spec 的偏差

| # | 偏差 | 原因 |
|---|---|---|
| 1 | 落位序号从 `Number.MAX_SAFE_INTEGER` 改为 `2147483647` | 实施中发现 `RuleTreePlacementReq.index` 是 32 位 `Integer`，超出范围的数会被反序列化拒收 |
| 2 | `CopyNaming` 除 `unique` 外还承担「目标容器里已占用名字」的收集（`occupiedInContainer`） | 复制模板与复制文件夹两处都要，集中一处避免口径漂移 |
| 3 | 粘贴后的定位增加「自上而下逐层展开」（工作区 `expandInto`） | 目标是折叠着的目录时，新节点还没注册进 el-tree，直接高亮会落空 |
| 4 | 剪贴板快照里带子树全部 key（`keys`） | 树节点没有父指针，判定「贴进自己或子文件夹」要靠它 |
| 5 | `RuleProjectTreeCopyService` 多注入 `RuleProjectStageApplicationService` | D7：源阶段模板失效时初始化默认阶段模板 |
| 6 | `TreeContextMenu.vue` 加的是通用的 `title` 属性 | ICD 左树也用这个组件；向后兼容，不传就没有悬浮说明 |
| 7 | **D1 更正**：放开同工程内复制文件夹 / 模板 | 立项版把用户原话读成「所有节点只能跨工程」；用户指出后撤掉前后端两处拒绝，同工程内阶段引用保留，快照改到插入副本之前读 |
| 8 | 验证时按 Prettier 口径改了 3 处格式 | eslint 的 prettier 规则报在我新写的行上（`RuleProjectTree.vue` 的 vue 导入合并成一行；`RuleProjectWorkspace.vue` 的复制提示、粘贴提示折行）；只改这 3 处，没有整体重排文件，避免动存量代码 |

### 9.3 验证结果

**2026-12-05：自动化验证 V1~V3 / V6 / V7 已跑并通过；接口级 V4 / V5 与眼验 E1~E12 待用户。**

| 类别 | 命令 | 结果 |
|---|---|---|
| 后端编译 V1 | `mvn -o -pl flight-platform-app -am compile` | ✅ BUILD SUCCESS，EXIT=0 |
| 后端全量单测 V2 | `mvn -o -pl flight-platform-app -am test -Dspring.data.redis.port=6379 -Dspring.devtools.restart.enabled=false` | ✅ 123 通过（failures 0 / errors 0 / skipped 1，跳过的是存量 `LocalIcdXmlImportTest`）；新增 `RuleProjectTreeCopyServiceTest` 9 例、`TemplateContentCopyStageMappingTest` 4 例全绿；`RuleProjectRbacTest` 2 例全绿 |
| 前端 lint V6 | `npx eslint . --no-cache` | ⚠ 4 errors 全为存量（`data/icd/treeContextMenu.js` ×3、`TemplateConditionProperties.vue` ×1），**不在本任务改动文件**；改动文件 0 error / 0 warning |
| 前端 build V7 | `npx electron-vite build --outDir <临时目录>` | ✅ EXIT=0（输出到临时目录，未动正在运行的 dev 用的 `out/`） |
| 接口级 V4 / V5 | 需后端在线 + 非 admin 账号 | ⬜ 未跑（启动后端前先征得用户同意） |
| 眼验 E1~E12 | 用户在本机执行 | ⬜ 待用户 |

提交前还做了：前端 7 个文件的 `<script setup>` / 模块语法解析（`node --check`）通过、行尾核对（LF）、新增行无超 100 字符；Z5 台账零改动（`git status` 对 `error-codes.md` / `ErrorCodeCatalogTest` 零命中）。

**D13（副本命名格式加连字符）改完后已重跑同一组命令**：后端 123 通过（failures 0 / errors 0 / skipped 1）、前端 eslint 仍为 4 个存量 error（不在改动文件）、build EXIT=0。

后端**没有跑过 `mvn compile`**。用户 IDE 的实时检查报出过 1 处编译错误并已修正（`RuleProjectTreeCopyService` 里 `LongStream` 的包名写成了 `java.util.LongStream`），随后对全部新增 / 改动的 Java 文件做了一遍「用到的类型 vs import」静态交叉检查，没有第二处同类错误；但这种检查代替不了编译，方法签名、泛型、重载匹配一类的问题只有编译和单测才能暴露 —— 用户验证时请先跑 V1 / V3。
