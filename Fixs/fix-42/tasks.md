# fix-42 共用属性面板任务清单

2026-12-12 按用户确认闭环 · 前端 `18844a3` · customer/6 · [实施规格](./spec.md)

- [x] F1 在 taskResultPropertyModel.mjs 投影当前定义，处理引用树、参数顺序、阶段名称和绘图配置。保留缺失值与显式空串的区别。
- [x] F2 在 TemplateLogicProperties、TemplateRuleProperties 和 TemplateConditionProperties 加入历史模式，保留原有模板编辑入口，禁用历史改值按钮，隔离请求编辑及参数弹窗。
- [x] F3 TaskResultProperties 接入共享面板，TaskFileDetailPage 保留规则原值并按选中行切换实例。标签与阶段筛选沿用原流程。
- [x] F4.1 在前端仓库运行下列验证。Node v24.14.1 下 3 项测试通过，定向 ESLint 与构建退出码均为 0。后端地址只供本次构建使用。

```powershell
node --test src/renderer/src/pages/task/components/taskResultPropertyModel.test.mjs
$p='src/renderer/src/pages'
node_modules/.bin/eslint.cmd "$p/task/TaskFileDetailPage.vue" "$p/task/components/TaskResultProperties.vue" "$p/task/components/taskResultPropertyModel*.mjs" "$p/template/components/Template{Logic,Rule,Condition}Properties.vue"
$env:FLIGHT_BACKEND_ORIGIN='http://localhost:8080'
npm run build
```

- [x] F4.2 Electron 22 独立组件样本眼验。使用模拟字典和面板状态，规则缺少阶段名显示“—”，分组模式 NEVER 显示“不绘图”，条件精度 null 显示“不单独控制”。父子引用折叠后剩一行，展开后可见起始位 0。三类面板均无可编辑控件。
## 闭环保留项

- F4.3 全仓 npm run lint 预期退出码 0，实际 3 错误、264 警告。错误均为未改动的 src/renderer/src/data/icd/treeContextMenu.js 中未使用的 IconApply、IconCancelPublish、nodeData。
- F4.4 未实测。 运行 npm run dev，按规格 §6 用真实任务对照同版本模板，复核窄窗口、阶段切换、关闭重开、网络请求、旧任务值与草稿隔离。
- F4.5 未实测。 回归模板编辑保存、撤销重做、已发布模板请求编辑、阶段模板及版本对比双侧高亮，记录验收结果与提交号。
