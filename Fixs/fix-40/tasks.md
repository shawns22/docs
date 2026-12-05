# fix-40 任务清单：左侧工程树的复制 / 剪切 / 粘贴

> 配套：[solution.md](./solution.md)｜[spec.md](./spec.md)｜[issue.md](./issue.md)
> 状态：✅ **已闭环**（2026-12-05；自动化验证已跑：后端 compile EXIT=0 / 全量单测 123 通过（新增 13 例全绿）/ 前端 eslint 仅存量 4 error / build EXIT=0；**眼验 E1~E12 与接口级 V4 / V5 仍待用户**）

## §0 开工前基线

- 看板 §4.2 新增 fix-40 行（状态「立项、实施中」）
- 编号说明：fix-39 已闭环，本任务取 **fix-40**（左树复制 / 剪切 / 粘贴；编辑器的粘贴改名已并入 fix-39）
- 代码基线：后端 `8e0795cd` ｜ 前端 `981a140`（开工时两仓工作区干净）
- 禁区核对：Z1~Z7 **均不涉及**；Z5 —— **零新增错误码**
- 并发核对：✅ 与 fix-36 / 37 / 38 在途改动零重叠（均已提交）
- 立项动作：solution.md 复核回填 + issue / spec / tasks + 看板行

## 流程进度总览

| 流程 | 目标 | 状态 |
|---|---|---|
| F1 | 决策与范围定案 | ✅ |
| F2 | 后端：内容复制与排序基础 | ✅ 代码完成，单测已跑全绿 |
| F3 | 后端：三个复制入口 | ✅ 代码完成，单测已跑全绿 |
| F4 | 前端：左树剪贴板 | ✅ 代码完成，eslint 无新增问题 / build EXIT=0 |
| F5 | 验证与收口（最后一条流程） | 🟡 自动化验证全绿；眼验 E1~E12 + 接口 V4 / V5 待用户 |

## §1 流程 F1：决策与范围定案

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 回代码复核 solution.md（读左树三文件、画布快捷键、后端复制链路、落位接口、排序 SQL） | 漏洞与未定项有清单 | ✅ 13 项，见 solution.md §0.1 |
| F1.2 | D1~D12 定案（用户原话 + 默认做法） | 无 ⏳ | ✅ 见 spec §3 |
| F1.3 | 看板 §4.2 加 fix-40 行；§1 计数 +1 | 待修 6 → 7 | ✅ |

## §2 流程 F2：后端 —— 内容复制与排序基础

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `TemplateContentService.copyByTemplateId` 增加阶段 ID 映射重载并返回「源阶段 → 新阶段」 | null 沿用 / 空表不带 / 映射改指 | ✅ |
| F2.2 | `TemplateDefinitionService.copyTemplate(...)` + record `CopiedTemplate`；`copyCurrentTemplate` 委托 | 可指定阶段映射与排序 | ✅ |
| F2.3 | 新增 `CopyNaming`（`unique(name, used)`、`occupiedInContainer(...)`，上限 200） | 重名取「原名-副本(N)」 | ✅ |
| F2.4 | `TemplateMapper.xml#nextTemplateSortOrder`、`RuleFolderMapper.xml#nextFolderSortOrder` 跨两张表取最大值 | 混排目录里新节点排最后 | ✅ |
| F2.5 | 单测 `TemplateContentCopyStageMappingTest`（4 用例） | 三种映射口径 + 返回映射 | ✅ 已写，**未跑** |

## §3 流程 F3：后端 —— 三个复制入口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `TemplateCopyReq.templateName` 改可不传；`CurrentTemplateService#copy` 名称自动起、同工程内保留阶段引用、跨工程不带阶段引用 | 同工程内 `code = 200`、引用保留 | ✅ |
| F3.2 | `RuleFolderCopyReq` + `RuleProjectTreeCopyService#copyFolder` + 端点 `POST /rule-projects/{id}/folders/{fid}/copy` | 目标工程可以是来源工程；顶层文件夹改名；子树按序复制；快照先于插入副本 | ✅ |
| F3.3 | `RuleProjectCopyReq` + `#copyProject` + 端点 `POST /rule-projects/{id}/copy` | 名称可不传；阶段模板整体复制；失效时初始化默认阶段 | ✅ |
| F3.4 | `RuleProjectRbacTest`：构造参数 + 两个新端点的权限断言 | 只读被拒、`template:edit` 放行 | ✅ 已改，**未跑** |
| F3.5 | 单测 `RuleProjectTreeCopyServiceTest`（9 用例） | 同工程内复制 / 跨工程重名改名与按序复制 / 两工程共用阶段模板时保留引用 / 复制工程取名与阶段映射 / 失效阶段回退 / 显式名称保留 / 失效 ICD 拒绝 / 文件夹不属于工程拒绝 / 跳过已占用序号 | ✅ 已写，**未跑** |
| F3.6 | Z5 自查：`git status` 不涉及 `error-codes.md`、`ErrorCodeCatalogTest` | 零新增错误码 | ✅ 0 命中 |

## §4 流程 F4：前端 —— 左树剪贴板

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | `api/template/template.js` 加 `copyTemplateAPI`；`api/template/ruleProject.js` 加 `copyRuleProjectAPI` / `copyRuleFolderAPI` | 三个接口有封装 | ✅ |
| F4.2 | `TreeContextMenu.vue` 菜单项加可选 `title` | 灰掉的项能显示原因 | ✅ |
| F4.3 | 新增 `assets/toolbar/剪切.svg`；`ruleProjectNodes.js` 菜单加复制 / 剪切 / 粘贴 + `clipboardPasteState` 判定 | 菜单按 spec §5.6 出现 / 置灰 | ✅ |
| F4.4 | `RuleProjectTree.vue`：prop `clipboard`、`is-cut` 变淡、快捷键（照画布激活机制）、命令外抛 | 只读场景不出现、不响应 | ✅ |
| F4.5 | `RuleProjectWorkspace.vue`：剪贴板状态、复制 / 剪切 / 粘贴 / 取消剪切、强制重拉子树、逐层展开、定位、提示 | 粘贴后新节点可见且选中 | ✅ |
| F4.6 | `<script setup>` 段语法解析（`node --check`）+ 行尾核对（LF）+ 新增行无超长 | 解析通过；dev 服务在跑，不能有语法错误 | ✅ 6 个文件解析通过、`w/lf`、无超 100 字符的新增行 |

## §5 流程 F5：验证与收口（最后一条流程）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 用户眼验 E1~E12（spec §6.3） | 全过 | ⬜ **待用户**（助手未做眼验） |
| F5.2 | 后端 V1 / V2 / V3 | compile EXIT=0；全量与基线一致；新增用例全绿 | ✅ 2026-12-05：compile EXIT=0；全量 123 通过（failures 0 / errors 0 / skipped 1，存量跳过）；新增 13 例全绿（`RuleProjectTreeCopyServiceTest` 9 + `TemplateContentCopyStageMappingTest` 4）；`RuleProjectRbacTest` 2 例全绿 |
| F5.3 | 前端 V6 / V7 | eslint 0 problems；build EXIT=0 | ✅ / ⚠ 2026-12-05：eslint 4 errors 全为存量（`data/icd/treeContextMenu.js` ×3、`TemplateConditionProperties.vue` ×1），**不在改动文件**；改动文件 0 error / 0 warning；build EXIT=0（输出到临时目录，未动 `out/`） |
| F5.4 | 接口 V4 / V5（含**非 admin 账号**；启动后端前先征得同意） | 同工程内复制成功、名称变「X-副本(1)」；只读账号 403 | ⬜ 未跑（需后端在线，启动前先征得用户同意） |
| F5.5 | 回填 spec §9、本文件；三仓提交（**等用户说「提交」**）+ 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 2026-12-05：spec §9.3 已回填；三仓提交（后端 `05b99705` / 前端 `590596e` / docs 本批）；看板 §4.2 → §5 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 模板名后端不查重 | 既有行为，不在本任务范围 | 将来 | 本任务 §8 |
| 接口级 V4 / V5（需后端在线 + 非 admin 账号） | 自动化验证已跑；接口级需后端在线，启动前先征得用户同意 | 用户验证后 | F5.4 |
| fix-38 / fix-39 的接口级 / 眼验仍未做 | 本次全量单测、lint、build 已覆盖其代码层；接口级与眼验仍待用户 | 用户验证后 | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 文件夹 / 模板能否贴回来源工程 | 能 / 不能 | ✅ 能（2026-12-05 用户指出后更正；立项时误读为「不能，前后端都拦」） |
| D2 | 副本命名 | 每次都加 / 仅同级重名 / 不改名 | ✅ 仅同级重名，`原名-副本(N)` |
| D3 | 同级同名的范围 | 只比同类 / 任何类型 | ✅ 任何类型 |
| D4 | 复制工程是否弹窗起名 | 弹 / 不弹 | ✅ 不弹 |
| D5 | 复制工程的粘贴目标 | 任意机型 / 仅源机型 | ✅ 仅源机型 |
| D6 | 跨工程的阶段引用 | 保留 / 不带 / 拦截 | ✅ 不带；复制工程按映射改指 |
| D7 | 源阶段模板失效时 | 不绑 / 初始化默认 | ✅ 初始化默认 |
| D8 | 剪切的实现 | 新接口 / 复用落位接口 | ✅ 复用 |
| D9 | 机型 / 工程是否提供剪切 | 提供 / 不提供 | ✅ 不提供 |
| D10 | 副本的归属 | 沿用源 / 归当前用户 | ✅ 归当前用户 |
| D11 | 快捷键作用域 | 全局 / 点左树后生效 | ✅ 点左树后生效 |
| D12 | 验证节奏 | 编码即测 / 验证后统一跑 | ✅ 验证后统一跑 |
| D13 | 副本命名格式 | `原名副本(N)` / `原名-副本(N)` | ✅ `原名-副本(N)`（2026-12-05 用户要求：原名与「副本」之间加一个半角连字符；后端 `CopyNaming` + 前端 `uniqueCopyName` 同步） |

## §关键证据

**前端**

- 菜单生成：`rule-project/ruleProjectNodes.js#buildNodeMenu`（五组 + 分隔线）、`#clipboardPasteState`（能否粘贴 + 原因）；渲染：`components/icd/TreeContextMenu.vue`（支持 `disabled` / `danger` / `children` / `title`）
- 树组件：`rule-project/RuleProjectTree.vue`（prop `clipboard`；`onMenuSelect` 未识别的菜单项走 `emit('command', menuId, node)`；`nodeStateClass` 控制行 class；`onClipboardShortcut` 快捷键；`treeBodyRef` 是树体容器）
- 命令入口：`RuleProjectWorkspace.vue#command(action, item)`；剪贴板：`#snapshotTreeNode / #copyTreeNode / #cutTreeNode / #pasteTreeNode`；定位：`#expandInto` + `#revealTreeNode`；落位：`#applyReorder`（`PUT /rule-projects/{id}/tree/placement`）
- 子树加载：`RuleProjectWorkspace.vue#loadProjectTree(projectId, refreshTree, stageTemplateId)`、`#refresh`（只加载未缓存的工程）
- 画布快捷键守卫：`TemplateLogicTreeCanvas.vue#handleShortcut`（`isTreeActive` + `isEditableElement`）
- 只读复用：`pages/task/TaskJudgementWorkspace.vue`（`task-results` 模式，菜单走 `blankMenuItems`，不传 `can-edit`）

**后端**

- 复制模板：`TemplateController#copy` → `CurrentTemplateService#copy` → `TemplateDefinitionService#copyTemplate` → `TemplateContentService#copyByTemplateId(…, stageIdMapping)`
- 复制文件夹 / 工程：`RuleProjectController#copyFolder / #copyProject` → `RuleProjectTreeCopyService`
- 起名：`CopyNaming#unique / #occupiedInContainer`
- 落位：`RuleProjectServiceImpl#reposition`（`index` 是 32 位 `Integer`，截断到容器长度、成环检查、文件夹同级重名）
- 副本属性：`TemplateDefinitionService#buildCopiedTemplate`（新编码、`PRIVATE`、所有者 = 当前用户）
- 排序：`TemplateRepositoryImpl#nextSortOrderOf` → `TemplateMapper.xml#nextTemplateSortOrder`；`RuleFolderMapper.xml#nextFolderSortOrder`
- 权限：`RuleProjectController` 写端点一律 `@PreAuthorize("@ss.hasPermi('template:edit')")`

## §实施记录

- 2026-12-05 **立项**：用户提出左树缺复制 / 剪切 / 粘贴，并定下「只能跨工程、同级重名加副本（数字）」；先出 `solution.md`。后按「再分析方案、无决策点则输出 tasks 并执行」回代码复核，补出 13 项漏洞 / 未定项并定案，写 issue / spec / tasks 后开工。
- 2026-12-05 **实施**：
  - 后端：先把早先的草稿补丁打到 fix-39 之后的 HEAD 上，再按复核结论重写 `RuleProjectTreeCopyService`（`CopyNaming` 起名、目标容器已占用名字先装进去、阶段模板沿用源名、源阶段失效时初始化默认阶段）；`CurrentTemplateService#copy` 名称可不传；新增 `CopyNaming` 与两个单测类。8 改 + 6 新增（tracked +159 / −33，D1 更正后为 +157 / −33）
  - 前端：API 封装 2 文件、菜单悬浮说明、剪切图标、菜单与判定、树组件（prop / 变淡 / 快捷键）、工作区（剪贴板 + 粘贴执行 + 逐层展开定位）。6 改 + 1 新增（+354 / −17，D1 更正后为 +348 / −17，Prettier 收尾后为 +343 / −17）
  - 实施中自查修掉 3 处：落位序号不能用 `Number.MAX_SAFE_INTEGER`（接口是 32 位整数）⇒ 改 `2147483647`；粘贴目标是折叠目录时新节点未注册进 el-tree、定位落空 ⇒ 加 `expandInto` 自上而下逐层展开；`source.keys` 快照用于判定「贴进自己或子文件夹」
  - **用户 IDE 报错后修正**（同日）：`RuleProjectTreeCopyService` 把 `LongStream` 的包写成 `java.util.LongStream` ⇒ 改为 `java.util.stream.LongStream`（连带 2 处报错消失）；顺带删掉恒为 1 的 `firstOrder` 参数、成员访问器 `id()` 改名 `nodeId()`。随后对全部新增 / 改动的 Java 文件做了「用到的类型 vs import」静态交叉检查，无第二处同类错误
  - **D1 更正**（同日）：用户问「为什么同工程内不能复制粘贴文件夹和规则模板节点」⇒ 立项时把「只能跨工程」外推到了所有节点，而用户原话说的是**工程本身**。撤掉 `RuleProjectTreeCopyService#copyFolder` 与 `CurrentTemplateService#copy` 两处拒绝、前端 `clipboardPasteState` 复制模式不再按工程置灰，两处 API 注释同步；同工程内阶段引用保留；`copyFolder` 的快照改到**插入副本之前**读（否则把文件夹贴进它自己时，副本里会多出一层「自己」）。原「拒绝同工程」单测换成 `copyFolderWithinTheSameProjectKeepsStageReferencesAndDoesNotCopyTheCopyIntoItself`
  - **D13 副本命名格式**（2026-12-05 用户追加）：原名与「副本」之间加一个半角连字符 ⇒ 格式由「原名副本(N)」改为「**原名-副本(N)**」。后端 `CopyNaming.COPY_SUFFIX` 与前端 `templateTreeEditing.js#uniqueCopyName` 同步改；单测断言（「X-副本(1)」「工程A-副本(1)」「工程A-副本(2)」）同步改；fix-39 / fix-40 文档、看板、记忆里的命名口径一并更正
  - **验证与闭环**（同日）：后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0、`mvn -o -pl flight-platform-app -am test -Dspring.data.redis.port=6379 -Dspring.devtools.restart.enabled=false` 123 通过（新增 13 例全绿）；前端 `npx eslint . --no-cache` 4 errors 全为存量且不在改动文件（我新写的 3 处 prettier 问题已按项目口径改掉）、`npx electron-vite build --outDir <临时目录>` EXIT=0（未动正在运行的 dev 用的 `out/`）；接口级 V4 / V5 与眼验 E1~E12 待用户
  - 三仓提交：后端 `05b99705` / 前端 `590596e` / docs 本批，**均未推送**
  - 实施阶段只做了语法解析 / 行尾核对；编译 / 单测 / lint / build 按用户节奏统一放在闭环时跑（见上一条）
