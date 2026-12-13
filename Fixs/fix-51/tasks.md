# fix-51 · 实施与验收

- [x] 调整规则工程树机型、工程、文件夹和规则的尺寸与排版。
- [x] 调整阶段、规则和 Group 共用的逻辑树图标、正文和行高。
- [x] 验证构建、测试、100% 和 125% 缩放效果。

## 验证记录

前端提交 `91e62ea`。在前端仓库使用 PowerShell 执行以下命令。

- `$env:FLIGHT_BACKEND_ORIGIN='http://localhost:8080'; npm run build` 构建成功。
- `node --test src/renderer/src/pages/template/utils/editorSession.test.mjs` 5 项通过，0 项失败。
- `node_modules/.bin/eslint.cmd src/renderer/src/pages/template/rule-project/RuleProjectTree.vue src/renderer/src/pages/template/components/TemplateLogicTreeCanvas.vue` 无报错。
- Electron 离屏挂载实际组件，使用模拟节点。100% 和 125% 下实测机型 20×15，其他节点 16×16，正文 14，行高 26，单位均为 CSS px。已目检两种缩放。未连接真实业务数据。
