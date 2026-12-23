# task-03.2 任务清单

**2026-12-15 · 已实施，待实库与桌面验收**

- [x] F1 确认 UI 同期交付、配置全局生效，首批覆盖全部跨 ICD 映射入口。
- [x] F2 检视立项前工作区中已有的后端草稿，按规格核对原有改动、入口、目录查询及错误提示。
- [x] F3 完成目标 76 的位置解析。保留同版本路径和旧快照行为。在首选项接入 ICD 映射配置，复用达梦系统参数持久化和后端全局读取，并验证所有跨 ICD 入口。
- [x] F4 后端定向回归与前端生产构建。后端仓库根执行下列命令，实际 8 项通过，0 失败，0 错误，`BUILD SUCCESS`。

  ```powershell
  mvn -o -pl flight-platform-app -am '-Dtest=CrossIcdJudgementTest,GraphFlightDataResolverTest' '-Dsurefire.failIfNoSpecifiedTests=false' test
  ```

  前端仓库根执行下列命令，实际生产构建成功。临时地址只用于验证构建。

  ```powershell
  $env:FLIGHT_BACKEND_ORIGIN = 'http://localhost:8080'
  npm run build
  ```
- [ ] F5 样本可用后，用只读查询对照真实目标 ICD 的报文、起始字节和位、`sheet_index`，抽取报文前中后多个已知变量核对采样和曲线。补做实际入口及历史快照验证。记录本地 ICD 当前无法完成这一项。

- [ ] F6 桌面验收首选项编辑、预览、应用／确定／取消、恢复默认及服务重启后的持久化。使用普通账号验证只读及有配置权限时的保存行为。

[Issue](./issue.md) · [实施规格](./spec.md)
