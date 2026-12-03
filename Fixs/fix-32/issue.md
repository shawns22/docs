# fix-32 问题登记：一期规则工程导入的工程级入口 / XML 文件夹识别 / 阶段模板归属

状态：✅ 已闭环（F1~F7 全部完成，用户实测通过；后端 `93f1d12a` / 前端 `3e11509`）
关联：[analysis.md](./analysis.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)

---

## 1. 用户需求原文（2026-12-02）

> 导入相关的我改动了，立项 fix 任务：现在可以点击工程节点导入模板，以及识别 xml 的逻辑也需要优化，
> 现在这个阶段（stage）模板需要挂在工程节点下，以及文件夹节点也要识别出来；
> 你可以看一下后端代码和相关数据库分析一下这次改动，有疑问的询问我

## 2. 用户已有改动（已提交，本次不重复做）

| 仓 | 提交 | 内容 |
|---|---|---|
| 后端 | `443f9725` | `bind stage templates to rule projects` —— 阶段模板挂到规则工程（`fp_rule_project.stage_template_id` + `CurrentTemplateService.initializeProjectStage`） |
| 后端 | `ac39b117` | 模板导入写问题清单补 `version_id` 链路 |
| 后端 | `35099491` | 合并工作流修复 + 导入服务结构调整（**与本任务的 F1~F4 叠加，无冲突**） |
| 前端 | `8040ff8` | `show stage templates on rule project selection` —— 规则工程选择时显示阶段模板 |
| 前端 | `09469e9` | 数据列表批量勾选与执行入口（fix-31） |

## 3. 分析结论：三条需求里，**两条已实现、一条未实现**

| 需求 | 现状 | 结论 |
|---|---|---|
| ① 可点击**工程节点**导入模板 | 前端 `ruleProjectNodes.js:52` 已是 `canEdit && (isProject \|\| isFolder)`；`RuleProjectDetail.vue:37` 有 dropdown；`TemplateImportDialog` 已有 `projectId` prop；后端 `ImportOptions.projectId` + `lockDestinationProject(projectId, folderId)` + `ruleCreate.setProjectId(...)` | ✅ **已实现** |
| ② 阶段（stage）模板挂在**工程节点**下 | 新机制已建（`initializeProjectStage` + `fp_rule_project.stage_template_id`）；但**库里已有的那个 stage 模板仍挂在文件夹下**（见 analysis.md §3） | ⚠ **机制已建，历史数据待迁移** |
| ③ **文件夹节点**要识别出来 | 解析器**已**产出 `suite.folderPath`（`String.join("/", folders)`）；但落库时 `ruleCreate.setFolderId(folderId)` 恒为目标文件夹 ⇒ **XML 的文件夹层级被丢弃** | ❌ **未实现（本任务主线）** |
| ④ 「识别 xml 的逻辑也需要优化」 | 具体范围待用户澄清（已发现的具体问题见 analysis.md §4） | ❓ **需用户拍板** |

## 4. 关联文档

- [analysis.md](./analysis.md) —— XML 真实结构、数据库现状、缺口清单、待澄清问题
- [spec.md](./spec.md) —— 任务规格与决策点
- [tasks.md](./tasks.md) —— 流程与步骤清单
