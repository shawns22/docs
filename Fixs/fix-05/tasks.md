# fix-05 任务清单：添加互为余度报文弹窗可调节宽度 + 底部按钮一行 + 高度随数据调整

状态：✅ 已闭环（2026-11-27，前端提交 7b390cc）

## §0 开工前基线

- 前端 git 仓库：`main` 分支（独立仓库，单独提交），改动前先确认工作区干净
- 核心代码事实：
  - `components/icd/RedundancyPeerMultiAddDialog.vue`：`el-dialog` 固定 `width="720px"`、`:top="10vh"`；`.multi-add-body height: 56vh; min-height: 300px`；footer 内 `footer-tip` `float: left`，取消/添加按钮紧挨右侧
  - 候选数据：`getRedundancyPeerCandidates(blockId)`，每次打开重新拉取（`:66-73` watch）
  - 前端纯 JS 项目，无 `npm test` / `npm run typecheck`，`npm run lint` 即静态检查
- 编号说明：用户原请 fix-02，但看板 §4.2 fix-02 已被 task-01.1 的应用数据目录问题占用（状态待承接），按「不删除任何编号行」铁律，本改动改用 **fix-05**

## §1 流程 F1：弹窗 UI 改造

目标：宽度可拖拽、底部按钮同一行右对齐、高度随数据数量调整。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | script 新增 `dialogWidth`（默认 720，范围 640–1200）、`dialogHeight`（按 `filteredCandidates.length` 计算，范围 **480**–700，每行约 34px + 固定预留 160px）、拖拽鼠标事件（右缘/底缘/右下角三热区，document 监听 mousemove/mouseup） | 状态定义正确，编译无误 | ✅ |
| F1.2 | 模板：`el-dialog` `:width="dialogWidthPx"` + `:style height`；footer flex 容器，提示文字靠左，取消/添加右侧同一行 gap 12px，添加按钮缩窄（padding 15→10px） | 模板语法正确，按钮布局符合预期 | ✅ |
| F1.3 | style：三热区相对弹窗根定位覆盖最外层四边、hover 暗色提示、全局高度传导链（根 flex column + body flex:1 + header/footer flex-shrink:0） | lint 通过，无样式错误 | ✅ |
| F1.4 | 打开时重算高度：watch(modelValue) → recalcHeight；loadCandidates finally → recalcHeight；watch(filteredCandidates) → recalcHeight（拖拽中不覆盖）；重开弹窗重置宽度 720/高度自动 | 打开弹窗高度按数据条数在 480–700px 间 | ✅ |
| F1.5 | `npm run lint` + `npm run build` | 0 errors / EXIT=0 | ✅ |

## §2 流程 F2：验证与登记

目标：人工眼验、看板 §4.2 fix-05 行补齐。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | 人工眼验 spec §6 清单（含领取变更：最小高度 480、四边外层热区拖拽、提示文字靠左、添加按钮缩窄） | 全部通过 | ✅ 用户确认（2026-11-27） |
| F2.2 | 前端仓库单独提交（`git add <具体文件>`，约定式提交中文描述） | commit hash | ✅ 7b390cc |
| F2.3 | 看板 §4.2 登记 fix-05 行，§1 计数当场补齐 | 看板与文档一致 | ✅ |

## §审阅记录（提交前自查，2026-11-27）

| # | 问题 | 严重性 | 处置 |
|---|---|---|---|
| 1 | 文件末尾 `</style>` 后孤立 `}`（编辑残留），破坏 SFC 解析 | 编译错误 | 删除 |
| 2 | `watch(modelValue, { immediate })` setup 阶段同步调用链 recalcHeight → computeDialogHeight → filteredCandidates，后两者定义在 watch 之后，const TDZ 挂载必抛 ReferenceError（esbuild/eslint 不查 TDZ，build 绿但运行时炸） | 运行时必炸 | watch(modelValue) 移至全部依赖之后，加注释 |
| 3 | 全局 flex 链下 header/footer 默认 flex-shrink:1 会被内容超高压缩 | 稳健性 | 补 flex-shrink: 0 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 宽度默认 720px，可拖拽 640–1200px，右侧 6px 热区 | 全边拖拽 / 无上下限 | 实施细节 |
| D2 | 底部按钮同一行右对齐，取消\|添加中间 12px | 按钮分两行 / 左对齐 | 用户明确一行右下方 |
| D3 | 高度按条数计算，范围 400–700px，无数据 400px | 固定 56vh | 用户要求随数据调整 |
| D4 | 编号 fix-05（fix-02 已被占用） | fix-02 | 看板铁律 |

## §关键证据

- lint：`npx eslint RedundancyPeerMultiAddDialog.vue` → 0 errors 0 warnings，EXIT=0
- build：`✓ built in 21.85s`，EXIT=0
- 眼验：用户确认四边外层热区拖拽、最小高度 480、提示文字靠左、添加按钮缩窄均正常
- 提交：前端 `7b390cc`（1 file changed, 136 insertions(+), 34 deletions(-)）

## §实施记录

- 接手时工作区已有半成品实现（三热区拖拽框架 + dialogWidth/dialogHeight 状态），含 TS 泛型语法错误（`ref<'width'|'height'|'both'|null>`）导致组件编译失败——拖拽完全不生效的根因；修正为 `ref(null)`
- 高度传导链：el-dialog append-to-body 下 scoped 样式打不中 EP 内部元素，用同文件非 scoped `<style>` 块按 class 命中根元素；`.multi-add-body` 补 `height: 100%`
- 热区定位基准：`.multi-add-body` **不设** `position: relative`，热区 absolute 相对 `.el-dialog` 根（默认 relative）→ 覆盖弹窗最外层四边（用户明确要求热区在弹窗边缘而非表格区边缘）
- immediate watch 的 const TDZ 顺序坑：esbuild/eslint 均不报错、运行时才炸，靠人工审阅发现；已把 watch(modelValue) 移至依赖之后并留注释
- 全仓 lint 前置快照：仅 prettier 内联 style 分号 1 警告（自行引入），已修
