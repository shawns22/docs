# 飞参判读平台 · 任务看板

> **本文是任务状态的唯一权威。** 与 `Tasks/` 过程稿、`Fixs/` 过程稿、`Refs/` 编号文档冲突时，**以本文为准**。
> 维护规范见 [`Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` §2.2](./Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md)。
> 初始建立：2026-11-25 ｜ 基线：空看板（历史任务已清零）

---

## §1 总览

| 项 | 数量 |
|---|---|
| ✅ 已闭环任务 | **19** |
| 🚧 执行中任务 | **0** |
| ⬜ 待实施或待核验任务 | **10** |
| 📌 未闭合问题（已登记） | **13** |
| ❓ 待答复开放问题 | **0** |
| 📄 已归档闭环问题 | **53** |

> ⚠ **铁律**：§1 的计数必须等于 §2 至 §5 的实际记录数。不等即说明漏更新，**当场补齐**。
> ⚠ 本项目**不设独立的遗留项登记册** —— 问题清单即本表 §4.2，编号即 `Fixs/` 目录的 `fix-<编号>`。

---

## §2 已闭环

| 任务号 | 标题 | 闭环日期 | 提交 hash | 过程稿 | 备注 |
|---|---|---|---|---|---|
| task-01.10 | 新任务管理视图详情按钮跳转执行情况（表格列「详情」→ TaskDetail，显示执行情况） | 2026-11-30 | 前端 b521c2b + 后端 889be0c4 + docs 8d36245 | docs/Tasks/task-01.10/ | 模板执行跳新视图；进度自动刷新；详情页独立；侧边栏高亮；进度条中文；lint/build EXIT=0，眼验通过 |
| task-01.2 | 移除登录验证码功能（前后端） | 2026-11-27 | 前端 4eda557 / 后端 302e0ff9 | docs/Tasks/task-01.2/ | F1~F3 完成，F4 端到端登录实测待基础设施就绪后补充 |
| task-01.1 | 前端软件图标更换为 FDEStudio（打包图标 / 运行时窗口图标 / favicon + 显示名） | 2026-11-27 | 前端 8b52b99 | docs/Tasks/task-01.1/ | F1~F6 完成；子窗口图标范围收窄（D5）；「任务栏 Electron」定性为 Windows 图标缓存按路径缓存旧 exe，产物层级无缺陷 |
| task-01.4 | 去掉后端启动等待页，直接显示登录页面 | 2026-11-27 | 前端 95023ac | docs/Tasks/task-01.4/ | F1~F2 完成，F3 端到端登录实测已用户验证通过 |
| task-01.5 | 软件左边栏默认展开 + ICD 左侧树默认收起 | 2026-11-27 | 前端 f5e8636 | docs/Tasks/task-01.5/ | F1~F3 完成，左边栏默认展开；ICD 左侧树默认收起；⚠ store 侧默认宽度改动（f5e8636 漏提交）由 task-01.7 补入库 |
| task-01.7 | 左边栏顶部收起/展开按钮 + 宽度阈值驱动名称显示（含图标生成） | 2026-11-27 | 前端 83ac86e | docs/Tasks/task-01.7/ | F1~F7 完成；第一轮眼验 3 项反馈已修正（D7~D9），第二轮眼验通过 |
| task-01.9 | ICD 详情界面优化（余度报文可折叠 / 去编辑蒙版与铅笔图标 / 顶部标签栏多分辨率显示异常） | 2026-11-27 | 前端 2905abd | docs/Tasks/task-01.9/ | F1~F6 完成；实施新增发现 StofDetail 第三详情页一并处理；眼验通过 |
| task-01.8 | 数据源选择弹窗可拖拽缩放 + 服务端滚动分页 | 2026-11-28 | 前端 3521819 / 后端 9ffe9e14 | docs/Tasks/task-01.8/ | F1~F6 完成；跨仓双提交；眼验 1 轮反馈（高度传导链复合选择器）已修正后眼验通过；移交项索引问题曾登记 fix-08，2026-11-28 用户拍板撤销不立项（实库仅 1 行无压力） |
| task-01.3 | 数据判读任务管理多视图（树形工作区 / 列表，原型 v3） | 2026-11-29 | 前端 552853a / 后端 ad5b7756 | docs/Tasks/task-01.3/ | F1~F5 完成；跨仓双提交 + mock 收尾 44d2da2；侧边栏新增「任务管理」入口（与旧页互不干涉）；数据源=ClickHouse DATA_INFO + DM8 按 data_id 聚合判读；眼验 5 轮反馈迭代后通过；dev 模拟数据层默认关闭（开关说明见 QUICK_START.md） |
| task-02.1 | 模板管理界面优化：规则工程树头部重排 + 模板多标签 + 树跟随定位 | 2026-12-01 | 前端 b0345a8 | docs/Tasks/task-02.1/ | 多标签常驻不丢草稿；展开/收起预加载懒加载工程树；定位对齐 ICD fix-19 跟随开关；标签最短宽度 80px；build EXIT=0，眼验通过 |
| task-01.11 | 数据详情页：补「返回列表」入口（左树标题栏）+ 右区改模板多标签（参考规则列表，仅激活标签轮询） | 2026-12-02 | 前端 dce41fd + docs 本批 | docs/Tasks/task-01.11/ | 返回入口原为死分支（内容组件 `v-if="!embedded"` + 包装页恒传 embedded）；标签池独立 `taskDetail`，不与规则列表 `templateEdit` 混用；TabPanel 用 `v-show` 常驻 ⇒ keep-alive 失活钩子失效，故加 `active` prop 收敛轮询（仅激活标签轮询），激活态经 `tab.data.active` + `v-bind` 下传，通用 TabPanel 零改动；实施修正 4 处记于 spec §9.2；lint 7 errors 均存量 / build EXIT=0，眼验通过 |
| task-02.2 | 一期判读规则工程导入：匹配阶段去 N+1（Keyword 单条查改批量缓存 + ICD 字段批量匹配 + block 逐个查改批量），查询次数由「节点数×3 + 字段数×(1~3)」降到常数级，匹配结果须与优化前逐字段一致 | 2026-12-03 | 后端 9b81e864 + docs 本批 | docs/Tasks/task-02.2/ | 闭环：F1 Keyword 批量缓存（`buildMatchContext` 收集去重 code → 一次 `getKeywordCatalogEntriesByCodes` → `Map<code, KeywordResolution>`）/ F2 ICD 字段批量匹配（`IcdFieldMatcher.FieldIndex` 四路索引 byId·byBlockName·byMessageId·byBlockId + `buildIndex`，单条 `match()` 降为内部零件）/ F3 issue 侧候选批量（`listIssues` + `TemplateImportIssueService.autoCloseOnSave`，`projectIcd` 提到循环外）/ F4.1 block 随批量字段一并取回；**F3.3 `persistIssues` 批量 insert 与 F4.2/F4.3 命名去重批量决策不做**（各仅 12 次、收益约 0.2%，但涉及落库行为与全局重名计数范围，风险大于收益）；**D8** 落地：缓存挂方法内局部 `ImportMatchContext`（Service 单例，实例字段会跨请求泄漏）+ `IcdFieldMatcherBatchTest` 5 用例「批量 == 单条」。**性能实测（2026-12-03 接口级，明细见 tasks.md §8）**：resolve-preview **6.84s/6.09s → 0.33s**（空工程复跑 261/219/225ms）；**单次 resolve-preview 的 SQL 5780 → 7 次**（↓99.9%，Druid reset 后单跑）；Keyword 三条 621/621/547 → 各 1 次；完整导入 560 次。**一致性**：空工程复跑 matched 回到 **961**（三次一致）、unmatched 11、issues 11 与基线**集合及顺序逐条相同** —— 此前的 954 已确证由 `reuseProjectStage` 开关（工程已有阶段模板时跳过 8 个阶段的字段）导致，**非本任务引入**（`9b81e864` 未触碰该参数，来源为 `37163589`+`443f9725`）。F5.5 接口级覆盖 4/5（向导链路 / 手工映射 / 重名导入 / 打开问题列表 全过；「编辑器手动保存」入口未覆盖，同路径已由导入的 `saveRules` 覆盖 11 次）。顺带验证 fix-32 文件夹落位（3 个文件夹 + 11 模板分散 + 同名合并 + 空文件夹不建 + 重名导入文件夹复用） |
| task-02.4 | 数据列表「规则详情」配置化 + 执行按钮落地：规则详情按数据持久化（localStorage，key=`dataId`）+ **查看/配置双模式**（判读中强制只读，未判读/已判读可改）+ 自动关联该机型下的工程（选一次并记住）+ 行内 ▶ 执行按「已关联工程 + 勾中的规则」发起判读（`ScopeType` 加 `TEMPLATE`）+ 「应用到其他同机型数据」纯前端同步 | 2026-12-04 | 后端 16ce7f79 + 前端 ad90899 + docs 本批 | docs/Tasks/task-02.4/ | 闭环：D1~D10 + D2-a/D2-b/D6 + **D11/D12/D13** 全部拍板。**后端**：`RuleProjectResp` 加 `airCode`/`airName`（`list()` 一次批量查 `air_plane`）⇒ 前端不必读机型表、不再需要 `icd:view`；`/task-files/page` 补 `flightDataId`（`fp_flight_data.external_data_id` 批量反查，分批 500）；`ScopeType` 增 `TEMPLATE`（一个规则模板一个判读任务）；提交端点权限放宽为 `task:execute` or `task:view`；**未新增错误码**（Z5）。**前端**：新建 `stores/ruleScopeStore.js`（数据级配置 + 机型级偏好，uid 隔离）；规则详情列去掉「必须已判读」双闸、显示已关联工程名；弹窗拆「查看/修改」双模式（判读中强制只读）；机型过滤改用 `airCode`；自动关联（配置 → 机型级偏好 → 让用户选一次）；行内 ▶ 执行按已配置规则发起判读；「应用到其他同机型的数据」纯前端同步。**实施中修掉 3 个真 bug**：`userInfo.id` 恒空（RuoYi 用 `userId`）⇒ uid 退化致跨用户串号；uid 晚于页面加载 ⇒ 加 `watch(uid)` 重新 hydrate；模板里读配置在渲染期写响应式 ⇒ 读路径改非响应式 cache。**验证**：后端 compile BUILD SUCCESS、test **77/77 绿**（1 skipped）、前端改动三文件 eslint **0 problems**、build **EXIT=0**；**用户实测功能通过** |
| task-02.3 | 判读详情改造（复制规则列表界面路线）：①TaskJudgementWorkspace = 整文件复制 RuleProjectWorkspace，与规则列表界面完全同构；②数据列表「详情」按钮 → 路由跳转 TaskJudgementDetail 页面；③工作区挂载时自动开「判读详情」标签；④只读化 + embedded 去缝隙；⑤独立 judgement 标签池；⑥返回按钮与搜索框同行 + 标签栏行高 33px 齐平 + 侧边栏保持数据列表选中；⑦飞行阶段视图按设计图改版（时间轴标题 + 色带相连 + 阶段明细表/展开子记录）；⑧结果树参照规则列表表格风格（顶部筛选框 + 名称列复选框）+ 左树只显示数据选择的工程并默认展开 | 2026-12-04 | 前端 9b98829 + f7e2138 + ceeec93 + f3fc0d1 + 9641e95 + d63dd36 + d2d0f86 + 892a333 + 41772bc + 722fac3 + 5a8f432 + 7bedc7d + 03bb1bc + a5ee524 + 57fc276 + a4dbb66 + 920bc41 + 1600af0 + docs 本批 | docs/Tasks/task-02.3/ | 14 轮用户眼验迭代闭环：第 1~6 轮 = 判读详情页改版（去任务概览 / 飞行阶段底部面板 → 逐行照搬规则模板属性视图 → 内容组件回正 → 标题栏移除 + 公用属性视图）；第 7~14 轮 = 工作区路线（整文件复制规则列表界面 → 标签池 → 改回路由页 → 只读化 → 独立 judgement 标签池 → 布局齐平 → 飞行阶段设计图改版 → 结果树表格风格 + 左树单工程过滤）；收口 = 审查 6 项问题修复（920bc41：标签池清池与激活态同步 / 左树匹配失败不回退 / 取数按可见工程 / 明细表与色带时间口径统一 / 清理失效 projectStageDirty 通道）+ 标签栏 33px（1600af0）；验证：涉及 6 文件 eslint 0 problems、全仓 4 errors 均在无关文件、build EXIT=0（49.13s）；**后端零改动** |
| task-02.6 | 判读消息代次隔离与任务领取超时治理 | 2026-12-08 | 后端 2121aba1 / 前端 c89cd77 / docs 本批 | [实施清单](./Tasks/task-02.6/tasks.md) | 用户实测通过。本地达梦与 Kafka 已切换，30 条派发对应已成功执行，后端 151 项通过，前端 lint/build 通过。生产切换与回退见 [操作说明](./Tasks/task-02.6/cutover.md) |
| task-02.7 | 数据列表飞机号默认判读规则配置 | 2026-12-08 | 后端 `8e7b182a` / 前端 `feb65a0` | [Issue](./Tasks/task-02.7/issue.md) · [规格](./Tasks/task-02.7/spec.md) · [清单](./Tasks/task-02.7/tasks.md) | 本地达梦迁移确认。定向测试、前端构建、达梦隔离表和模拟接口交互通过。按用户指令结束验证 |
| task-02.8 | 自动判读规则配置与执行 | 2026-12-08 | 后端 `2e9a35f5` / 前端 `4d7db5c` | [Issue](./Tasks/task-02.8/issue.md) · [规格](./Tasks/task-02.8/spec.md) · [清单](./Tasks/task-02.8/tasks.md) | 本地达梦迁移确认，后端 20 项定向测试与前端构建通过。按用户指令闭环，真实新数据的 Kafka 到判读与报告链路待补验 |
| task-02.9 | 跨 ICD 交互绘图、Group 子位判读与单图位线展示 | 2026-12-09 | 后端 `d83ef125` / 前端 `203465a` | [Issue](./Tasks/task-02.9/issue.md) · [规格](./Tasks/task-02.9/spec.md) · [清单](./Tasks/task-02.9/tasks.md) · [Group 补充方案](./Tasks/task-02.9/group-leaf-mapping.md) | 用户确认闭环；新增独立窗口手动 ICD、测试数据命名对齐、Group 叶子判读与单图图例。后端 17 项、前端 4 项测试和构建通过；无父行非零样本及真实非管理员全链路未留验证记录 |
| task-03.8 | 异步规则判读按规则取数与释放 | 2026-12-20 | 后端 08201474 | [Issue](./Tasks/task-03.8/issue.md) · [分析](./Tasks/task-03.8/analysis.md) · [实测](./Tasks/task-03.8/verification.md) | 用户确认按峰值内存优先的取舍闭环。24 项定向测试通过，三份冻结任务规则结果一致。规则耗时增幅及堆峰值差异已记录，现场代表性模板的并发与超时表现留待部署复核。 |

---

## §3 执行中

暂无执行中的任务。

---

## §4 未处理

### §4.1 待实施或待核验任务

| 任务号 | 标题 | 建议优先级 | 当前状态 | 过程稿 |
|---|---|---|---|---|
| task-01.6 | 本地测试数据 ICD 字段映射与绘图 | — | 待核验。fix-30 已记载历史样本扩容，task-02.9 已记录后续数据对齐，原任务独立验收待补 | 本地过程稿 `Tasks/task-01.6/` · [样本扩容记录](./Fixs/fix-30/tasks.md) · [后续数据对齐](./Tasks/task-02.9/tasks.md) |
| task-02.5 | 判读提交反馈、统一提交与批次结果展示 | — | 待核验。实施清单记录主体已实施，当前分支仍按任务 ID 跳转，完整批次交付和验收待确认 | 本地过程稿 `Tasks/task-02.5/` |
| task-03.1 | Group 多位子字段打包与判读、交互绘图、报告后台生图优化 | 中 | 本地已闭环，现场验收待执行（2026-12-17） | [Performance](./Tasks/task-03.1/group-stage.md) · [Issue](./Tasks/task-03.1/issue.md) · [规格](./Tasks/task-03.1/spec.md) · [清单](./Tasks/task-03.1/tasks.md) |
| task-03.2 | 跨 ICD 按报文字节偏移映射 | — | 已实施，待实库与桌面验收（2026-12-15） | [Issue](./Tasks/task-03.2/issue.md) · [规格](./Tasks/task-03.2/spec.md) · [清单](./Tasks/task-03.2/tasks.md) |
| task-03.3 | 现场任务执行 Java 内存暴涨（>60 GB）导致崩溃 | 高 | 已立项，已完成静态分析（含资源释放、实体字段类型与异步读取取消核查），待现场取证与修复范围确认（2026-12-18）；候选 R1~R9 | [Issue](./Tasks/task-03.3/issue.md) · [分析](./Tasks/task-03.3/analysis.md) |
| task-03.4 | 判读结果窗口爆炸导致载荷/日志膨胀与详情接口请求超时（含阶段分析结果链路） | 高 | 本轮范围已实施（R3 摘要投影 / R7 阶段与规则结果 gzip 存储 / R8 长文本 300 字截断与阶段窗口分页 / 左侧树状态方案 A），后端 18 项定向测试、前端 ESLint/build 通过，用户重启后重跑验收正常（2026-12-18）；残余项后续再做，代码未提交 | [Issue](./Tasks/task-03.4/issue.md) · [分析](./Tasks/task-03.4/analysis.md) · [清单](./Tasks/task-03.4/tasks.md) |
| task-03.5 | 报告图生成整模板数据常驻与判读标准化序列列式化内存优化 | 中 | 已实施并完成自动验证（2026-12-18，代码未提交）：全量测试 249 项（248 通过/1 既有跳过/0 失败）；冻结任务判读 6/6 字节一致、图生成 15/15 JSON/PNG 一致；图 loader 存活堆下降 10.1%~24.6%，规则累计分配下降 19.6%~31.9%；人工眼验、严格 CPU 基准与失败注入矩阵待用户 | [Issue](./Tasks/task-03.5/issue.md) · [分析](./Tasks/task-03.5/analysis.md) · [清单](./Tasks/task-03.5/tasks.md) · [验证](./Tasks/task-03.5/verification.md) |
| task-03.6 | 手动绘图整包读取致现场点击绘图延迟 6 秒（SQL 包络聚合 + 时间窗下推 + 缩放渐进精化） | 高 | 首期连续量绘图按用户确认闭环。真实大样本经用户交互测试，拖拽和缩小反馈已修正并通过两客户端浏览器夹具验证。现场性能、全入口及跨 ICD 完整实机矩阵留待后续。 | [Issue](./Tasks/task-03.6/issue.md) · [分析](./Tasks/task-03.6/analysis.md) · [验收清单](./Tasks/task-03.6/tasks.md) |
| task-03.7 | 后台绘图（报告图生成）整包读取优化：SQL 时间桶聚合与自动放大桶宽 | 高 | 首期连续量报告绘图按用户确认闭环。已有报告图片人工对照及分阶段性能基准，最新代码的完整报告任务与对象存储验收留待后续。 | [Issue](./Tasks/task-03.7/issue.md) · [分析](./Tasks/task-03.7/analysis.md) · [验收清单](./Tasks/task-03.7/tasks.md) |
| task-03.9 | 异步规则模板内并行判读 | — | 已实施。23 项定向测试通过，三份冻结任务输出一致。默认单模板串行，待现场验收 | [Issue](./Tasks/task-03.9/issue.md) · [分析](./Tasks/task-03.9/analysis.md) · [验证](./Tasks/task-03.9/verification.md) |

> **立项规则**：开工前在**本表 §4.1 加行 + 建 `docs/Tasks/task-<n>/`** 两件事同时做，不要只做一半。

### §4.2 问题登记（未闭合）

**编号即 `Fixs/fix-<编号>/` 的目录名**。**不删除任何编号行**，闭合改为移到 §5。

| 编号 | 一句话 | 等级 | 状态 | 承接 | 详见 |
|---|---|---|---|---|---|
| fix-02 | 应用用户数据目录为脚手架默认名 `%APPDATA%\electron-init`（package.json name），改名涉及数据迁移须专项评估 | 中 | 立项（2026-11-28，issue/spec/tasks 已落地，评估先行） | 前端 | docs/Fixs/fix-02/（F1 盘点 userData 内容 → D1~D4 决策） |
| fix-03 | 脚手架默认元数据清理：package.json homepage=electron-vite.org、linux.maintainer=electronjs.org；TestBot.ico（459KB 零引用）被打入 asar | 低 | 立项（2026-11-28，issue/spec/tasks 已落地） | 前端 | docs/Fixs/fix-03/（D1~D3 决策待确认） |
| fix-22 | UI 界面视觉优化：文字对比度专项复核 + 空态体验 + 绘图窗口布局 + 主色点缀色 + 微交互 | 中 | 立项（2026-11-30，spec/tasks 已落地，D1~D3 决策待拍板） | 前端 | docs/Fixs/fix-22/ |
| fix-36 | 规则详情弹窗左栏「规则工程」是扁平列表、左右两栏节点**都没有图标**；且左栏应按机型过滤 —— **一个数据只对应一个机型，只能显示该机型下的工程** | 中 | **实施完成，待用户眼验**（2026-12-04，D1~D6 已拍板；前端 1 文件 +208/−46，提交 `fd0f37d`，**后端零改动**；eslint 0 error / build EXIT=0；实库口径经只读探针核对。机型匹配随 task-02.4 改用规则工程响应的编码，非管理员界面验收待补） | 前端 | docs/Fixs/fix-36/（D1 左栏改「机型→工程」两层树且只列该数据机型下的工程 / D2 按机型编码 `airCode` 匹配（`DATA_INFO.plane_type ≡ air_plane.air_code`）/ D3 匹配不到 ⇒ 空态不给选 / D4 只补节点图标，不搬规则列表的自定义展开三角与 `.tree-node` 行样式 / D5 右栏文件夹+模板都加图标 / D6 本次只立项） |
| fix-37 | 去除「规则工程详情页」与「文件夹详情页」两个页面；左侧树右键菜单给**除机型节点外**的所有节点（工程/文件夹/模板）补「重命名」 | 中 | **实施完成，待用户眼验**（2026-12-04，D1~D4 已拍板；前端 `4e1dd89`（7 files +32/−578）/ 后端 `441c6c40`（5 files +98）；后端 77 单测全绿、前端零新增 lint error / build EXIT=0） | 前端 + 后端 | docs/Fixs/fix-37/（D1 删页后单击工程/文件夹节点只选中+展开、右栏空态 / D2 模板改名纳入本任务 ⇒ 后端新增 `PUT /templates/{id}/name`（**零新增 SQL**，`updateById` 已支持 templateName）/ D3 工程重命名用轻量改名弹窗 / D4 孤儿文件（RuleNodeTable/RuleDetailHeader/detail-pane.css）一并删除；**零新增错误码** ⇒ 不动 Z5 台账） |
| fix-38 | 规则工程树：①新建工程/文件夹/模板**没落在当前父级子列表的最末尾**（后端按名称排序导致）；②节点右侧「···」三个小圆点改为**三条细短线**；③选中节点可**拖拽**移动位置，拖到新位置后**弹窗确认**并带**「下次不再提示」勾选** | 中 | **实施完成，待用户眼验**（2026-12-04，D1~D4 已拍板；后端 `0b464915`（21 files +885/−41，含 DDL）/ 前端 `e6c3278`（3 files +498/−6）；后端 89 单测全绿、前端 eslint 0 problems） | 前端 + 后端 + DB | docs/Fixs/fix-38/（D1 拖拽语义 = 同级换位 + 可移入子级，用满 EP 原生 before/after/inner 三落点 / D2 工程+文件夹+模板可拖、**机型不可拖**、工程不跨机型 / D3 **统一排序空间**，文件夹与模板不再分组，新建一律追加最末尾 / D4 弹确认框 + 「下次不再提示」勾选（localStorage）/ **D10 落点规则细化**：工程同机型内换位、文件夹同工程内可并列可移入、模板可到同 project 下或任意 folder 下或并列但**不能成为其他 template 的子节点**；根因 = 三处 `ORDER BY` 按名字 + `tree()` 两段硬拼接；三表**无顺序列** ⇒ 加 `SORT_ORDER`（沿用全仓既有命名）+ 回填复刻旧显示顺序（**回填前后 36 行逐条一致**）；**零新增错误码** ⇒ 不动 Z5 台账；顺带修 `hasDuplicateSiblingName` 把「兄弟目录 id」误比「工程 id」的既有 bug） |
| fix-45 | 前端后端服务地址统一为环境变量配置 | 中 | 已实施，待真实环境验收（前端 `1324463`，2026-12-12） | 前端 | [Issue](./Fixs/fix-45/issue.md) |
| fix-48 | 模板导入向导及 ICD 字段选择框统一移动、八向缩放和双击最大化还原 | 中 | 已实施，待验收（2026-12-12） | 前端 | [问题](./Fixs/fix-48/issue.md) · [规格](./Fixs/fix-48/spec.md) · [清单](./Fixs/fix-48/tasks.md) |
| fix-51 | 统一规则工程树及逻辑树图标与行高 | 中 | 已实施，待验收（2026-12-13） | 前端 | [问题](./Fixs/fix-51/issue.md) · [清单](./Fixs/fix-51/tasks.md) |
| fix-60 | 派生心跳字起始字节为 76 的独立飞参和 ICD | — | 已立项，已发布，待桌面验收（2026-12-15） | 测试数据 | [问题](./Fixs/fix-60/issue.md) · [清单](./Fixs/fix-60/tasks.md) |
| fix-62 | 规则编辑与判读详情绘图范围、图表布局、色带和操作反馈优化 | 中 | 已实施，待现场验收（2026-12-16） | 前端 + 后端 | [问题](./Fixs/fix-62/issue.md) · [分析](./Fixs/fix-62/analysis.md) |
| fix-63 | 跨 ICD 组合域成员映射与绘图 | 中 | 已实施，待现场验收（2026-12-16） | 前端 + 后端 | [问题](./Fixs/fix-63/issue.md) · [清单](./Fixs/fix-63/tasks.md) |
| fix-64 | 同机型 ICD 间字段映射（跨 ICD 显式映射，保留偏移算法兜底） | 中 | 已立项（2026-12-17，issue/spec 已落地，D1~D6 待拍板） | 后端 + 前端 + DB | [问题](./Fixs/fix-64/issue.md) · [规格](./Fixs/fix-64/spec.md) |

### §4.3 待答复开放问题（需人确认，非可执行项）

暂无待答复的开放问题。

---


## §5 已闭合问题归档

| 编号 | 一句话 | 闭合日期 | 提交 hash | 过程稿 | 验证方式 |
|---|---|---|---|---|---|
| B1 | 看板计数与任务重复登记 | 2026-12-12 | 前端 `b521c2b` / 后端 `889be0c4` / docs `8d36245` | [task-01.10 实施清单](./Tasks/task-01.10/tasks.md) | 过程稿确认任务已于 2026-11-30 闭环，已清除执行区重复行并重新核算总览。 |
| B2 | 规则配置弹窗按机型筛选对 `icd:view` 的依赖 | 2026-12-12 | 前端 `ad90899` / 后端 `16ce7f79` | [task-02.4 实施清单](./Tasks/task-02.4/tasks.md) | 代码核对通过。弹窗使用 `task:view` 可访问的规则工程列表，并用响应中的 `airCode` 匹配。非管理员界面验收仍记在 fix-36。 |
| B3 | 回填 task-02.4 对 B2 的处理结果 | 2026-12-12 | 前端 `ad90899` / 后端 `16ce7f79` | [task-02.4 实施清单](./Tasks/task-02.4/tasks.md) | 按 B2 的代码核对结果一并归档。 |
| Q1 | changelog.json / 关于对话框产品名是否同步 FDEStudio（task-01.1 spec §8 遗留） | 2026-11-27 | 8fbdc93+（Q1 答复随 docs 提交入库） | docs/Tasks/task-01.1/ | 代码调研：changelog.json 不含产品名；AboutDialog 只显示公司名/版本号；全 src 搜旧产品名零命中 ⇒ 无需同步 |
| fix-01 | 「关于」弹窗公司 logo 从 Electron 图标换为汇科品牌标 | 2026-11-27 | 前端 38372a2 | docs/Fixs/fix-01/ | lint/build EXIT=0 + 用户眼验「帮助 → 关于」通过 |
| fix-05 | 添加互为余度报文弹窗：宽/高可拖拽（四边外层热区）、最小高度 480、底部按钮同一行、提示文字靠左、添加按钮缩窄 | 2026-11-27 | 前端 7b390cc | docs/Fixs/fix-05/ | 已闭环：lint/build EXIT=0，眼验通过；接手修正半成品 TS 语法 + immediate watch TDZ |
| fix-06 | 任务管理主页下方大面积空白方框遮挡：底面板（bottom Pane）展开且 TabPanel 无标签页呈空灰区，唯一收起开关在右侧栏隐蔽图标；接手后用户拍板下线底面板 + 移除入口 | 2026-11-28 | 前端 6765a52 | docs/Fixs/fix-06/ | 闭环：接手会话根因运行时闭环（免 DevTools）+ D1「去掉遮挡页」；3 文件 lint 0 问题/build EXIT=0，眼验通过；analysis.md R1/R2/R3 收敛记录在案；主 Pane 恒 100 必要修正见 spec §9.1 |
| fix-07 | Element Plus 内置文案英文（分页 Total/X/page、表格空态 No Data 等）：全应用未配置中文 locale；D1 应用级 zh-cn locale（main.js 一行） | 2026-11-29 | 前端 ca689cf | docs/Fixs/fix-07/ | 闭环：影响面复核修正（真暴露=监控各页+数据源弹窗 2 类）；lint 0 问题/build EXIT=0，眼验通过 |
| fix-04 | 4 个子窗口（绘图/变量选择/版本对比/余度成员）未挂 icon：同主窗口写法挂 FDEStudio.rounded.png（linux/win32 平台条件） | 2026-11-29 | 前端 403ebbb | docs/Fixs/fix-04/ | 闭环：4 文件各 +2 行；lint 0 问题/build EXIT=0，眼验通过；task-01.1 D5 收窄回补完成 |
| fix-10 | 模板编辑页：空页新增规则/拖拽创建条件后自动弹出底部属性视图（阶段模板同样生效）+ 定位新条件行 +「Properties」标签与右键菜单首项改名中文 | 2026-11-29 | 前端 103b657 | docs/Fixs/fix-10/ | 闭环：2 轮眼验反馈迭代（拖拽定位修正——insertion 命令 redo 已自动选中新行；阶段模板生效；菜单首项改名）；复用既有 showSelectedProperties(forceOpen) 机制零新状态 |
| fix-11 | 模板编辑器脏标签点 X（及右键关闭/关闭其他/关闭全部）直接关闭无保存提示，未保存修改静默丢失；「返回模板管理」走路由守卫有提示，行为不一致。根因：TabPanel 四条关闭路径直连 removeTab 零 dirty 检查 | 2026-11-29 | 前端 3207047 | docs/Fixs/fix-11/ | 闭环：范围仅模板编辑器（ICD 不在范畴，用户拍板）；TabPanel 可选 `beforeTabClose` 钩子 + TemplateEditPage `confirmTabClose` 三选项守卫（谓词同 confirmLeave，保存失败不关）；批量关闭逐个确认取消中止；lint/build EXIT=0，眼验通过 |
| fix-12 | 两类模板编辑器右键菜单「Group」改「新建分组」；分组行菜单两项同名 Group（add-child-group 与 add-sibling-group 标签都写死 'Group'），去掉第二个（同级分组项）；实施追加：菜单分组图标统一为编辑器树同款分组节点.gif | 2026-11-29 | 前端 e8e4ad4 | docs/Fixs/fix-12/ | 闭环：6 处改名 + 2 处去重 + 4 处图标统一（IconChildGroup 退出并移除 import）；自动命名 Group N 不动（fix-10 口径）；lint/build 两轮 EXIT=0，眼验通过 |
| fix-13 | 新任务管理页右下角单页数量选择器呈空窄框（只见箭头无「X 条/页」文字）：task-01.3 实施漏抄旧页 `.pagination :deep(.el-select){width:100px}`，EP v2 裸 select 无默认宽度在 flex 内塌缩 | 2026-11-29 | 前端 44168df | docs/Fixs/fix-13/ | 闭环：一行 CSS 与旧页逐字对齐（TaskFileManagementPage 页脚 .pagination 补 :deep select 宽度 100px）；lint/build EXIT=0，眼验通过 |
| fix-17 | 首选项新增「判读设置」分组（判读信息配置/悬浮框大小配置/报告导出配置从绘图设置移入，key 不变右侧面板零影响）；追加标题栏右上角 × 关闭钮（复用 PropertiesCloseButton，等同取消） | 2026-11-29 | 前端 c0b702f | docs/Fixs/fix-17/ | 闭环：分类树纯数据改动（preferencesOptions.js）+ 标题栏关闭钮（mousedown.stop 防误拖拽）；lint/build EXIT=0，眼验通过 |
| fix-18 | 新任务管理视图加入任务统计横幅（筛选栏与表格之间）+「任务进度」表格列；后端扩展 /task-files/page（响应+statistics、项+最新任务进度）；task-01.3 交付物演进，已在 task-01.3/tasks.md 留互链 | 2026-11-29 | 后端 f8966808 + 前端 6708799 | docs/Fixs/fix-18/ | 闭环：D1~D7；两轮眼验反馈修订（面包屑空行隐藏/横幅压扁/列序调换）；代码审阅产出 P1（record→@Getter/@Setter 类，规避 MyBatis record 绑定运行期风险）+ P2（步骤均值派生表 JOIN）+ P3（双仓注释任务号清理 41 处）；后端 compile/前端 lint+build 均 EXIT=0，眼验通过 |
| fix-14 | 全应用界面文字发灰偏浅：次级文字踩 #909399（3.08:1）/ #94a3b8（2.56:1）/ #64748b（4.76:1 观感灰）合计 138 处 46 文件；EP 文字变量零覆盖 | 2026-11-29 | 前端 eba5eda + b6735b2 | docs/Fixs/fix-14/ | 闭环：两批提交（试点 34 文件 / 铺开 28 文件）；经 D7/D8 两轮眼验迭代收敛至终梯——常规文字=主文字黑 #303133（13:1，全局 token + 30 行硬编码）、次级 #47494f（9:1）、辅助 #475569/#64748b；占位符/禁用态/状态色/链接色/图表零触碰；全 src 三旧值零残留，lint/build EXIT=0；长尾手调浅灰分立 fix-15 |
| fix-16 | 新任务管理页「机型」列内容贴左（width=90 默认左对齐，短值右侧大片留白） | 2026-11-29 | 前端 92f6be0 | docs/Fixs/fix-16/ | 闭环：机型/机号两个 90px 代码列加 align="center"（与同页任务类型列口径一致，机号为超明示范围的对称处理已向用户说明）；lint/build EXIT=0，眼验通过 |
| fix-19 | ICD 项目树搜索框右侧加三枚小工具：全部展开 / 全部收起 / 关联当前文件（跟随主面板激活详情标签定位树节点并滚动到可见，无目标置灰）；「隐藏」经确认去除；图标细线 SVG 风格参考用户图；展开/收起改为直接操作节点 expanded 属性，绕过 el-tree 方法调用与 default-expanded-keys watcher 干扰 | 2026-11-30 | 前端 0d859d3 + 46628a9 + 833fe24 | docs/Fixs/fix-19/ | 闭环 + 二次修复：用户实测"一直不生效"，CDP 9222 取证实锤根因=测试数据 id 冲突（机型1 与 V1 同为 "1001"）致 el-tree nodesMap 覆盖、顶层机型节点脱离索引；展开/收起改 walkStoreNodes 遍历渲染树免疫冲突，fetchTree 加重复 id 告警；CDP 回归全过 + lint/build EXIT=0；测试库重复 id 待数据侧修正；第 4 轮：定位改跟随开关随时可切（无文件也可点）；第 5 轮：恢复纯图标，悬浮名称=全部展开/全部收起/定位；用户眼验确认闭环 |
| fix-20 | 绘图变量树：子行显示组内偏移，列名改"偏移"，增加隔行阴影，上下比例调整为 7:3 | 2026-11-30 | 前端 c3f0805 + docs db5e5cd + 前端 6f54aeb | docs/Fixs/fix-20/ | 闭环：列名"偏移"，子行组内索引，隔行阴影，上下 7:3，子行偏移右缩 20px，lint 5 errors 均 pre-existing，build EXIT=0，人工眼验通过 |
| fix-15 | 长尾中性浅灰蓝文字归一：约 43 处正文类文字改色 → 灰梯，11 处禁用态豁免 | 2026-11-30 | 前端 3aaa610 | docs/Fixs/fix-15/ | 闭环：lint 5 errors 均 pre-existing，build EXIT=0，人工眼验待用户确认
| fix-21 | 绘图变量选择区域字体发灰不清晰，统一为正文色；VariableTable.vue“绘图”按钮高度 18px→30px | 2026-11-30 | 前端 38dc761 + docs 237fc56 | docs/Fixs/fix-21/ | 闭环：字体改正文色#303133，按钮高度30px，lint 5 errors 均 pre-existing，build EXIT=0
| fix-24 | 数据列表页：去飞机号列、机号改称飞机号、处理状态/任务进度/通过情况合并为「判读情况」、任务类型取 DATA_INFO.record_type 原值、行高 39~53→28px、统计横幅 75→37px 单行化；判读中进度与标签一体，已判读不显示进度与数字 | 2026-12-01 | 前端 614954a + 0a7dd8b / 后端 f97842f5 + docs 本批 | docs/Fixs/fix-24/ | 闭环（两轮）：①列精简/判读情况合并/行高横幅压缩 ②任务类型哈希底色 + 表头复选筛选（后端 recordTypes 参数 + recordTypeOptions 选项）+ 移除统计横幅；lint 0 error / build EXIT=0 / test-compile EXIT=0，用户眼验通过 |
| fix-23 | 启动默认首页仍为旧任务管理列表，未切到新任务管理多视图；旧视图代码未清理 | 2026-12-01 | 前端 9c5bd78 + 3882da6 + b356752 | docs/Fixs/fix-23/ | 闭环（三轮）：①切新视图+删旧列表 ②修路由重名致默认首页全白（vue-router 同名移除先注册者，name 由默认子路由独享、task-files 改 redirect）③删旧详情/创建页+侧栏图标换任务.svg；build EXIT=0，lint 5 errors 均 pre-existing，用户确认闭环
| fix-25 | 规则工程树：project 节点首屏缺展开/收起箭头；定位开关「取消选中后仍跳转」 | 2026-12-01 | 前端 de5d5bf + docs 2a5559b 后本批 | docs/Fixs/fix-25/ | 闭环：D1/F1.2 实施中修正（EP 叶子节点点箭头直接 return + 非 lazy 模式 isLeaf 不可用 props 覆盖 ⇒ CSS 方案会得到「看得见点不动」的假箭头，改为工程子树随列表预载）；D2/F2.2 修正（切标签跳转实有三条路径，含未被识别的 :current-node-key 绑定 ⇒ 守卫全部收口树组件内，workspace 侧 selected 照常更新以保右侧详情区）；followSuspended 提升到 workspace 单一控制点，默认选中；build EXIT=0，lint 7 errors 均 pre-existing（stash 对比 HEAD 基线确认），用户眼验通过
| fix-27 | 数据列表页：①判读情况列的通过/未通过/异常结论与详情图标合成一体（图标在文字左侧，点文字或点图标都跳任务详情页）；②规则详情列改为「图标 + 规则工程名」，点击弹可调整大小的规则明细对话框；③操作列加「执行」按钮（置最左、蓝色、预留） | 2026-12-02 | 后端 ec9f9db0 + 前端 9437eec + docs 本批 | docs/Fixs/fix-27/ | 闭环：后端下发规则工程名（快照取模板 id → 批量 JOIN 工程→文件夹→模板 反查，无 N+1、空集合短路；LEFT JOIN 不丢行）；弹窗三热区缩放照搬 fix-05；用户三轮反馈全部落实（图标一体且与文字同大 12px、工程名改判、执行按钮置最左改蓝、下载按钮一并改蓝）；mvn compile EXIT=0 / 实库接口 ruleProjectName='测试工程' / lint 7 errors 均存量 / build EXIT=0，眼验通过 |
| fix-26 | 数据列表页筛选/分页状态在「详情 → 返回」后丢失：筛选、页码、排序、树选中只活在组件内存，路由切换即销毁（仅视图模式与左树宽度存了 localStorage） | 2026-12-02 | 前端 04570e5 + docs 本批 | docs/Fixs/fix-26/ | 闭环：D1 用户拍板 A1「本次运行内记得、重启归零」；状态搬到应用级 Pinia store，页面其余代码一行未改；D5 实测成立（恢复时仅 1 次 page 请求、页码未被重置，未引入 restoring 标志）；F2.2 实施中修正（filters 是 reactive，Pinia 只 unwrap ref ⇒ 不能走 storeToRefs，否则脚本 8 处 filters.xxx 恒为 undefined 且 ESLint 全绿）；页码越界沿用后端返回的 pageNum，不另写 clamp；lint 7 errors 均存量 / build EXIT=0，用户眼验通过 |
| fix-28 | 模板编辑器：工具横条移除；校验迁画布右键（显示属性视图上方，规则/阶段共用）与树右键（带图标，未打开模板降级 API 校验）；保存=全局按钮仅活动标签脏点亮、全部保存=全局任一脏点亮（堆叠软盘图标）+ Ctrl+S / Ctrl+Shift+S；删判读/阶段试算/生成报告开关；「新建判读模板」更名「新建规则模板」并统一树节点图标 | 2026-12-02 | 前端 42eba4a | docs/Fixs/fix-28/ | 闭环（五轮迭代）：①横条移除+入口迁移 ②画布校验移至「显示属性视图」上方+树菜单图标 ③堆叠图标方位修正+删「打开模板」菜单项 ④脏识别两口径定案（保存=活动、全部保存=全局）⑤双校验员审查 4 项发现全修复（major 跨页面死按钮→按 route.name 门控置灰；事件名改 kebab；注释编号更正；校验链补 catch）；lint 0 error / build EXIT=0，用户眼验通过 |
| fix-29 | 模板导入：fp_template_import_issue 实库 version_id NOT NULL（11-27 快照证实前瞻建列），代码/脚本无此列 ⇒ 产生 OPEN issue 的导入必然失败。热修：INSERT 补列（用户）+ ImportIssue.versionId + persistIssues 填工程绑定 ICD 版本（0 兜底）+ 三条 SELECT 对称读出 | 2026-12-02 | 后端 ac39b117 | docs/Fixs/fix-29/ | 闭环：D1 用户拍板补列路线；D2 version_id=工程绑定 ICD 版本（projectIcd 反查，0 兜底）；compile EXIT=0；实库重导「演示执行」通过，用户确认闭环；衍生事项（脚本同步专项 / Keyword N+1）另立 |
| fix-30 | ClickHouse `FlightData20261126_FP` 每包心跳字（`pack_value[34]`）恒为 0，改为从 0 起随时间每包递增 1（565756 行 × 4 block） | 2026-12-02 | 数据（ClickHouse，无代码提交）+ docs 本批 | docs/Fixs/fix-30/ | 闭环：D1 用户拍板「新表 INSERT SELECT + RENAME 原子换表」；D2 用户拍板「建本次专用备份表 _bak_20261202」；心跳字位置双向确认（FP_ICD_RULE.sheet_index=34 + pack_value[36]=经度交叉印证）；改写前基线全 0，改写后心跳位偏差 0 行、长度全 220、其余 219 位与备份表逐行差异 0 行、行数/时间轴/block 数不变；踩坑记录：ClickHouse `CREATE TABLE … AS` 只复制结构不复制数据，须补 INSERT SELECT；前后端零改动（判读拍数由 SignalSeriesNormalizer 自增生成，与字段值解耦） |
| fix-31 | 数据列表批量勾选与执行入口：机型列开头加勾选框（跨页/轮询保留）；操作行（树形并入面包屑行 + 竖线，列表独立一行）含 BAU/ISR/Maint 三复选框（功能预留）+ 执行按钮（无选中置灰并悬浮提示「需要勾选数据文件」+ 按钮后显示已选数量）；点执行弹对话框列出选中文件名与规则详情，取消/确认 | 2026-12-02 | 前端 09469e9 + docs 本批 | docs/Fixs/fix-31/ | 闭环：D1 跨页/轮询保留勾选、D2 勾选框置机型列开头、D3 树形并入面包屑行+竖线/列表独立行、D4 三复选框仅 UI、D5 按钮后显示已选数、D6 确认后提示预留、D7 保留行内执行、D8 弹窗两列 —— 均用户拍板；实现要点：勾选框非 el-table 内置 selection 列故自管 `selectedIds` Set + `selectedFiles` 快照 Map（10s 轮询替换 items）；disabled 按钮不派发鼠标事件，tooltip 须包 span 壳；lint 两文件 0 error（全仓 7 error 与 stash 基线一致零新增）/ build EXIT=0；用户眼验 10 项通过；过程记录：用户口述「已提交」但 git 核实 HEAD 仍是 merge 拉取、改动仍在工作区，经确认由助手代提 `09469e9` |
| fix-33 | 规则列表双击机型（工程）节点打开该工程对应的阶段模板；阶段模板的编辑器与规则模板保持一致 —— 共用同一个标签栏（`templateEdit` 标签池）与同一套变脏保存机制 | 2026-12-03 | 前端 37197eb + 0d143a7（另 2 个文件由并发提交带入：03bb1bc 带入 `RuleProjectTree.vue` 的 open-stage 事件、7bedc7d 带入 `panelStore.js` 移除 projectStageDirty）+ docs 本批 | docs/Fixs/fix-33/ | 闭环：双击工程节点 → 打开该工程阶段模板（未绑定时自动初始化并打开，D4）；阶段模板改走 `templateEdit` 标签池，与规则模板共用标签栏 + `setTabDirty` dirty 机制 + `confirmTabClose` 关闭确认；移除右侧独立阶段编辑器与 `projectStageDirty` 旁路；单击工程节点 = 工程概览（D2）；阶段标签激活时树的选中/高亮跟随所属工程节点；**顺带修复既有 bug**：阶段模板节点曾永久留在树上（`refresh()` 先载子树后赋 `projects.value` ⇒ `loadProjectTree` 取不到 `stageTemplateId` ⇒ 过滤失效，且 `projectTrees` 有缓存后任何重载都直接 return）⇒ 改用非响应式 `projectSnapshot` 兜底。验证：lint 0 error / build EXIT=0 / 接口实测阶段模板可读 / 真实树数据验证过滤修复（工程「3」返回 `['2','阶段']` ⇒ 修复后 `['2']`）/ 用户眼验通过 |
| fix-34 | 数据列表「规则详情」弹窗改造：不再显示执行结果，改为主体左右结构（左 = 规则列表的全部工程节点，右 = 选中工程的全部规则节点含文件夹，每节点复选框支持多选），顶部全选/取消全选/全部展开/全部收起，主体下方生成报告开关 + 确定；确定后再弹「是否将此次规则配置同步到其他机型的数据」确认框 | 2026-12-03 | 前端 0d143a7（主体已被并发提交带入 d2d0f86）+ 后端 64599079 + docs 本批 | docs/Fixs/fix-34/ | 闭环：D1~D5 用户拍板（确定只回传选择暂不提交 / 模板节点也能勾选 / 就是改造现有弹窗 / 后端放宽 task:view / 预选当前行关联的工程）；**后端**只读两端点 `GET /rule-projects`、`GET /rule-projects/{id}/tree` 放开给 `task:view`（写端点不动，RuoYi hasPermi 无 OR 语义 ⇒ SpEL 组合）；**前端**左右两栏 + `el-tree show-checkbox`（node-key 自造 `type-id`、阶段模板按 stageTemplateId 递归剔除）+ 四按钮工具条 + 生成报告开关 + 确定后 `ElMessageBox.confirm`（取消 = 仍提交不同步）；**关键修复**：EP 的 `setCheckedNodes(array)` 内部取 `(item\|\|{})[nodeKey]` ⇒ 必须传节点对象数组，传 key 字符串数组一个都勾不上（用户反馈的「没有任何效果」）；计数改「已选 N 条规则」只数 TEMPLATE 不数文件夹；副标题去判读日期。验证：后端 compile EXIT=0 / 全量 60/60 绿 / 权限契约 2/2 / 真实非 admin 账号 403 / 前端 lint 0 / build EXIT=0；**用 element-plus 真实 TreeStore + 真实后端数据**验证全选 14/14、取消 0、展开 14、收起 14、已选规则 11（文件夹不计） |
| fix-32 | 一期规则工程导入：①按 XML 的 folderPath 在目标工程下自动建文件夹层级并让规则集模板落到所属文件夹（解析器已产出 folderPath，落库却恒用目标文件夹 ⇒ 层级被丢弃）；②阶段模板归属工程节点（历史 stage 模板仍挂文件夹、PROJECT_ID 空）；③applied=false / 空文件夹 / 同名文件夹 / 嵌套 / 模板命名等口径 | 2026-12-03 | 后端 93f1d12a + 前端 3e11509 + docs 本批 | docs/Fixs/fix-32/ | 闭环：D1 同名文件夹**合并**（D1 用户拍板）、D2 `applied=false` **照常导入**、D6 历史 12 个模板**不动**、文件夹级导入落位**建在目标文件夹之下**（D8 用户拍板）；D3 空文件夹跳过 / D4 嵌套建 parent_id 链 / D5 模板名保持带前缀按实现侧判定。实现要点：`RuleProjectService.folderIdByPath` 按 `/` 逐段建链、同名走 `findSiblingId` **复用**（不新建不覆盖）；`TemplateImportService` 落库改按规则集 `folderPath` 取/建文件夹（工程级 ⇒ 工程根下，文件夹级 ⇒ 目标文件夹之下）；`initializeProjectStage` 补 `setProjectId` ⇒ 阶段模板 PROJECT_ID 指向工程、FOLDER_ID 空 ⇒ 落在工程根；前端向导按 folderPath 分组展示 + 提示将创建/复用的文件夹。**两处与 spec 假设的偏差**：阶段模板挂工程靠 `fp_rule_project.STAGE_TEMPLATE_ID` 而非 `fp_template.PROJECT_ID`（补 PROJECT_ID 对现有查询零影响）；D3 天然成立（folderPath 只挂在规则集上，空文件夹无引用）。验证：mvn compile EXIT=0 / 全量 mvn test 59/59 绿 / lint 本文件 0 error / build EXIT=0 / **用户实测导入通过** |
| fix-35 | 数据列表「判读中」右侧阶段名可点击跳任务详情（📄 图标 + 文字一体），且跳**当前正在跑的**活跃任务 | 2026-12-04 | 后端 457dc701 + 前端 cd1e277 + docs 本批 | docs/Fixs/fix-35/ | 闭环：D1~D4 用户拍板（D1 图标+文字一体可点 / D2 跳当前活跃任务 / D3 顺带修 `phaseMap` 注释与 `getPhase` 死代码 / D4 先收口 task-02.3）。**根因**：行内 `taskId` 是**最新已完成**任务 id ⇒ 首次判读时为 null 跳不过去、重新判读时跳到上一次已完成的任务 ⇒ 后端 `TaskFileItem` 补 `activeTaskId`（**零新增 SQL**，取自 `selectDataTaskProgress` 已返回的 `t.task_id`；`taskId`/`progress`/`currentPhase`/`judgeStatus` 口径一律未动）；前端 judging 分支改 `.judge-detail-link judging-phase` + 📄 + 阶段名一体可点，新增 `openJudgingDetail(row)`（目标 `activeTaskId || taskId`，都空则提示不跳转），目的地与已判读分支同为 `TaskJudgementDetail`；顺带修 `phaseMap` 注释（`RULE_JUDGMENT` 归位现役）与 `getPhase(...) || '—'` 死代码。验证：后端 `mvn compile` BUILD SUCCESS / 前端 `npx eslint` 单文件 0 problems / `npm run build` EXIT=0 / 实库只读 JDBC 探针核对口径（`fp_judgement_task` 3 行、活跃 0 行）/ **用户实测功能通过** |
| fix-39 | 规则树「规则 ↔ 阶段引用」体系：①编辑阶段引用**能识别脏但保存无效**（带失效引用的保存被后端整体拒绝；无工程归属的模板既选不了阶段也存不了）；②复制粘贴规则后阶段引用显示丢失（未完整复现）；③复制的内容**只能在原模板粘贴**、空模板粘不进去；④粘贴出来的节点**与源节点同名**；根因 = **阶段模板绑定只从工程取、模板自身的绑定被忽略** + **悬空阶段引用无自愈路径** + 前端 `resolveDraftRuleStages` 不回写 `stageIds` | 2026-12-05 | 后端 8e0795cd + 前端 981a140 + docs 本批（**未推送**） | docs/Fixs/fix-39/ | **用户指示「先不验证，先闭环」**：代码在**未编译、未跑单测 / lint / build** 的状态下提交；一 / 二轮眼验用户反馈「效果可以」，三轮（跨模板 / 跨工程粘贴）与副本命名眼验 E5~E11 **待用户**；V1~V12 清单保留在 spec §6，**自动化验证已于 2026-12-05 随 fix-40 收口补跑**：compile EXIT=0、全量单测 123 通过（failures 0 / errors 0）、eslint 4 errors 全为存量且不在改动文件、build EXIT=0；接口级 V5~V7 与眼验 E5~E11 仍待用户。要点：D1 工程优先回退模板 / D3 保存时剔除失效引用并写 warnings / D4 清理 SQL 交用户执行 / G9 删阶段级联清理规则引用 / H1 保存撞版本冲突可「放弃并重新加载」/ 三轮：规则可粘贴到任意规则模板，同工程保留阶段引用、跨工程清空，阶段模板可跨工程粘贴，未选中节点时粘贴到根列表末尾 / D12 粘贴同级重名改「原名-副本(N)」；**零新增错误码** ⇒ 不动 Z5 台账；左侧工程树的复制 / 剪切 / 粘贴另立 fix-40 |
| fix-40 | 左侧工程树（机型 → 工程 → 文件夹 / 模板）新增**复制 / 剪切 / 粘贴**：右键菜单 + 快捷键，副本与同级节点重名时叫「原名-副本(N)」；后端新增复制文件夹 / 复制工程接口，阶段引用跨工程不带、同工程保留；顺带修 fix-38 遗留的混排目录排序 SQL | 2026-12-05 | 后端 05b99705 + 前端 590596e + docs 本批（**未推送**） | docs/Fixs/fix-40/ | D1~D13（**Q1 更正**：工程的副本只能是另一个独立工程、只能贴到机型节点；文件夹 / 模板同工程内也能复制；**D13 副本命名格式 `原名-副本(N)`**）；自动化验证：后端 compile EXIT=0、全量单测 123 通过（新增 13 例全绿）、前端 eslint 4 error 全为存量且不在改动文件、build EXIT=0；**眼验 E1~E12 与接口级 V4 / V5 待用户**；零新增错误码 ⇒ 不动 Z5 台账；右侧编辑器的粘贴改名已并入 fix-39 |
| fix-41 | 判读配置查看态锁定规则勾选，调整「修改配置」入口与回显样式 | 2026-12-05 | 前端 `d79c1e8` / docs `75d2d79` | [问题记录](./Fixs/fix-41/issue.md) · [验收清单](./Fixs/fix-41/tasks.md) | 用户验收通过，定向 ESLint 和前端构建已完成。 |
| fix-42 | 判读详情与规则编辑页复用属性面板 | 2026-12-12 | 前端 `18844a3` | [验证记录](./Fixs/fix-42/tasks.md) | 按用户确认闭环。映射测试、定向检查、构建和 Electron 样本通过。真实任务及版本对比未复测，全仓 lint 有存量错误。 |
| fix-43 | 优化判读详情首屏和已加载标签切换 | 2026-12-08 | 前端 `30cb3b6` + 文档 `6c49d41` | [验证记录](./Fixs/fix-43/tasks.md) | 按用户指示闭环。真实已完成任务首屏中位 8.65 s → 1.83 s，切换 10 次完整结果请求 0 次。前端构建及回归通过。真实重跑、报告续查和重启后冷样本未复测。 |
| fix-44 | 数据列表后台静默刷新 | 2026-12-11 | 前端 `8915fda` | [Issue](./Fixs/fix-44/issue.md) · [规格](./Fixs/fix-44/spec.md) · [清单](./Fixs/fix-44/tasks.md) | 按用户指示闭环。定向 ESLint、前端构建、差异检查和模拟请求通过。Electron 逐项验收结果未单独记录。 |
| fix-46 | 规则列表编辑器变脏、保存和退出保护 | 2026-12-12 | 前端 `2b60769` · 文档 `a3fdf8d` | [问题](./Fixs/fix-46/issue.md) · [规格](./Fixs/fix-46/spec.md) · [验证记录](./Fixs/fix-46/tasks.md) | 按用户确认闭环。构建、定向检查和 8 项测试通过，真实后端联调及部分实机回归未执行。 |
| fix-47 | 移除客户 6 独立报告管理入口及专用界面 | 2026-12-12 | 前端 `3c85dd8` | [问题](./Fixs/fix-47/issue.md) · [清单](./Fixs/fix-47/tasks.md) | 按用户确认闭环。构建、定向检查和 3 项测试通过，侧栏及真实报告流程未实机验收。 |
| fix-49 | 绘图列表可读性与 ICD 报文图标统一 | 2026-12-12 | 前端 `7805625` | [问题](./Fixs/fix-49/issue.md) · [规格](./Fixs/fix-49/spec.md) · [清单](./Fixs/fix-49/tasks.md) | 按用户确认闭环。构建、6 项单测和双缩放离屏样例检查通过，真实业务页面未实机验收。 |
| fix-50 | ICD 总线选择与 Block 按总线、余度分组，缺失或异常值归入 others | 2026-12-12 | 前端 153ce54、5fd7549 · 后端 67352fec | [记录](./Fixs/fix-50/tasks.md) | 前端 7 项、后端 6 项通过，构建通过，模拟接口眼验迁移，用户确认闭环 |
| fix-52 | ICD 新建报文与套表布局 | 2026-12-13 | 前端 07a2828、424e4c1 · 后端 ff0cedd1 | [问题](./Fixs/fix-52/issue.md) · [清单](./Fixs/fix-52/tasks.md) | 按用户确认闭环。构建、前后端 9 项测试及达梦回滚验证通过。 |
| fix-53 | 外部模板导入向导布局、阶段复用与变量匹配 | 2026-12-13 | 前端 791c43e · 后端 05764730 | [问题](./Fixs/fix-53/issue.md) · [清单](./Fixs/fix-53/tasks.md) | 按用户确认闭环，后端定向测试 31 项、前端测试 11 项通过，前端构建和定向 ESLint 无错误。未复测界面及实库联动。 |
| fix-54 | 本地 ICD 导入的报文与变量标识保留 | 2026-12-13 | 前端 a1b653b · 后端 ee0e34bb | [任务](./Fixs/fix-54/tasks.md) · [问题](./Fixs/fix-54/issue.md) · [分析](./Fixs/fix-54/analysis.md) | 按用户要求闭环，验证结果及未实测范围见清单。 |
| fix-56 | ICD 与规则列表树展开按钮及右键菜单 | 2026-12-13 | 前端 5afc2cc | [问题](./Fixs/fix-56/issue.md) · [清单](./Fixs/fix-56/tasks.md) | 按用户要求闭环，验证结果及未实测范围见清单。 |
| fix-57 | 绘图数据源选择合并 | 2026-12-14 | 前端 fbb6f8c | [问题](./Fixs/fix-57/issue.md) | 按用户确认闭环。前端构建、定向 ESLint 和 6 项 ICD 回归通过，未执行界面实测。 |
| fix-59 | 规则条件属性右栏布局优化 | 2026-12-14 | 前端 42ee32c | [问题](./Fixs/fix-59/issue.md) | 按用户确认闭环。独立构建、定向 ESLint 和 5 项编辑器回归通过，未执行界面实测。 |
| fix-55 | 应用时钟落后达梦导致判读任务首次派发延迟 | 2026-12-13 | 后端 4aa14452 | [问题](./Fixs/fix-55/issue.md) · [方案](./Fixs/fix-55/spec.md) · [验收](./Fixs/fix-55/tasks.md) | 用户确认闭环，目标测试 11 项通过。本机未复现时钟偏差。 |
| fix-58 | 规则编辑器 Group 变量显示与一期导入兼容 | 2026-12-14 | 前端 a81b4d9 · 后端 34b6f5b8 | [需求](./Fixs/fix-58/issue.md) · [分析与验收](./Fixs/fix-58/analysis.md) | 前后端 30 项定向测试、构建与提示区独立预览通过，完整导入未联调。 |
| fix-61 | 一期规则模板结构问题处理与剔除后草稿导入 | 2026-12-15 | 前端 9ceb653 · 后端 8249c566 | [问题](./Fixs/fix-61/issue.md) · [清单](./Fixs/fix-61/tasks.md) | 按用户确认闭环。后端定向 17 项通过，前端构建通过，桌面与实库导入未实测。 |

## §6 维护提示

**回填时机（强制，见 01 §2.2.3）**：

| 时点 | 动作 |
|---|---|
| 立项时 | 当场在 §3 或 §4.1 加行 + 写明过程稿路径 |
| 每完成一个流程 `F<n>` | 当场更新该行：状态 + 提交 hash + 日期（**不要攒到最后**） |
| 任务收口时 | 从 §3 移到 §2；发现的问题写进 §4.2；更新 §1 计数 |
| 问题状态变化时 | 同步 §4.2 的状态与承接方；闭合则移到 §5 并补 hash |

**两条铁律**：

1. **看板更新必须与文档回填同一次提交** —— 任务 `tasks.md` 勾选 / `spec §9` / **看板状态**，三处一起改、一起提交。
2. **看板缺行 = 文档缺陷** —— §1 计数必须等于 §2 至 §5 的实际记录数。

**多 Agent 并发更新规则**（详见 [`Refs/01-*` §13](./Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md)）：

- 看板是唯一共享写入口：**只改自己任务的那一行**，加行只加自己的，改完立即提交 docs 仓库；
- 不重排、不重写、不代改他人行——发现他人行有错登记到 §4.3 开放问题，由属主 Agent 回填；
- 开工前核对自己 spec §4 与在途任务实施范围零重叠，重叠则不得并发开工。

**知识库索引**（新增任务/修问题前先读相关编号文档）：

| 文档 | 什么时候读 |
|---|---|
| [`Refs/02-flight-platform-backend-项目结构分析报告-20261125.md`](./Refs/02-flight-platform-backend-项目结构分析报告-20261125.md) | 认领问题、核对后端代码长什么样 |
| [`Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`](./Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md) | 核对前端代码长什么样 |
| [`Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`](./Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md) | 怎么立项、怎么写 spec、禁区在哪 |
