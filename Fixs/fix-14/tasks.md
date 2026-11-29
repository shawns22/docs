# fix-14 任务清单：界面文字三灰加深（试点批 → 铺开批）

状态：✅ 已闭环（2026-11-29；前端提交① `eba5eda` + 提交② `b6735b2`，用户拍板闭环）

## §流程进度

| 流程 | 名称 | 状态 |
|---|---|---|
| F1 | 试点批实施（token + 三界面 122 处替换，33 文件） | ✅ 2026-11-29 |
| F2 | 试点批验证与提交（grep 复核 / lint / build / 眼验 / 提交①） | 🚧 验证绿，待眼验 |
| F3 | 铺开批实施（其余命中文件同规则替换） | ⏳ |
| F4 | 铺开批验证与提交（全局零残留 / lint / build / 眼验 / 提交② / 看板回填） | ⏳ |

## §F1 实施记录（2026-11-29）

- token：`assets/base.css` `:root` + `--el-text-color-secondary: #6b6e75`（EP 组件库内部次级灰全局加深，全界面生效）
- 色值替换（有序 sed，捕获前导字符排除 `*-color` 系属性）：试点 glob = `pages/icd/**` + `components/icd/**` + `pages/template/**` + `pages/task/**`
  - `color: #64748b` → `color: #475569`（55 行 / 57 处，2 行单行双值）
  - `color: #909399` → `color: #6b6e75`（39 行）
  - `color: #94a3b8` → `color: #64748b`（24 行 / 26 处）
- 改动 33 文件（icd 组件 10 + icd 页 1 + task 6 + template 16），越界 0

## §F2 验证记录（2026-11-29）

- 残留复核：试点范围 `#909399` / `#94a3b8` 零残留；新 `#64748b` 26 处 = 原 94a3b8 总数（账目吻合）
- `eslint` 33 改动 vue：**0 errors**（27 warnings 均为既有文件的 prettier 格式警告，非本次引入——sed 仅换 hex 数位不改格式）
- `npm run build`：**EXIT=0**
- 眼验：用户确认「效果是好一些」✅；随后要求「继续读取页面，多看看细节」⇒ 全 src 逐色审计，产出长尾分立 fix-15（D5）、状态/链接色不动（D6）
- **提交①：前端 `eba5eda`（34 文件 +122/−117，含 base.css token）**

## §F3/F4（铺开批）

- 铺开批替换（2026-11-29）：试点范围外 10 文件同规则 sed——AppLoading / UpdateDialog / MessageTree / PlotModeCards / ChartPanel / ProblemsPanel / DrawingView / ReportTable / ReportFilterBar / DictionaryManagementPage
- 全 src 终验：`#909399` / `#94a3b8` 零残留（`color:` 口径）；试点文件内 `border-color: #94a3b8` ×2 按 D4 保留（边框非文字）
- **D7+D8 加深（铺开批眼验两轮「还是灰」反馈后收敛）**：
  - D7：base.css `--el-text-color-regular: #47494f` + 次级 #6b6e75→#51545b + 硬编码 `color: #606266`→#47494f ×30 行
  - D8（终档）：`--el-text-color-regular: #303133`（主文字同级黑）+ 次级 →#47494f + 硬编码 #47494f→#303133 ×30 行；全 src `color:` 口径 #606266/#47494f 零残留
  - 最终梯：主/常规 #303133（13.0:1）> 次级 #47494f（9.0:1）> 辅助 #475569（7.6:1）/#64748b（4.8:1）
  - ⚠ :root 变量 HMR 可能不生效，眼验必须整页强刷（Ctrl+Shift+R）或重启 dev
- `eslint` 改动 vue：0 errors；`npm run build` EXIT=0（40.73s）
- 眼验与闭环（2026-11-29）：试点批用户确认「效果是好一些」；铺开批 + D7/D8 两轮迭代后用户拍板「先闭环」——D8 强刷后终验留待日常使用确认，不合适再微调（退档 = 一行改动）
- **提交②：前端 `b6735b2`（28 文件 +53/−51）**
- 看板回填：fix-14 移 §5 归档 ✅
