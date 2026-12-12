# fix-50 · 实施清单

- [x] 核实总线选项来源和三个详情入口，登记需求。
- [x] 核对 ICDProjectTree.vue 所用树接口是否返回 bus 和 redundancy。若缺失，评估批量补齐，避免逐条请求详情。
- [x] 统一总线控件，核对三类详情的回填与保存。
- [x] 增加展示层分组和排序测试，覆盖缺值、跨 ICD 同名组及原始 ID 保留。
- [ ] 核对真实父节点解析、搜索、菜单、复制粘贴和保存后定位。
- [x] 前端仓库运行 npm run test:icd 和 npm run build，预期测试无失败、构建退出码为 0。对改动文件执行 ESLint，预期无错误。
- [ ] 按 [规格](./spec.md) 在桌面端逐项眼验，记录结果并更新看板。

## 2026-12-12 实施记录

前端 153ce54，后端 67352fec。树查询复用原字段，未新增查询。部署时先更新后端，旧接口缺字段会使报文进入“others”分组。

- 后端根目录运行 mvn -o -pl flight-platform-app -am test "-Dtest=Icd*Test" "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379"，预期并实测 6 项通过，BUILD SUCCESS。
- 前端根目录运行 node --test scripts/icd-bus-groups.test.mjs 和 npm run test:icd，分别通过 1 项、6 项。PowerShell 执行 $env:FLIGHT_BACKEND_ORIGIN='http://localhost:8080' 后运行 npm run build，构建成功。组件与分组脚本 ESLint 0 错误、10 个警告。
- Edge 挂载实际树和异步流详情，使用模拟接口眼验四个选项与 BUS1-CHA 到 BUS4-CHA 的保存迁移，旧组消失且报文保持高亮。待真实桌面端非管理员账号联调、实库重开及其余交互验收。

## 2026-12-12 闭环记录

按用户确认闭环。前端 5fd7549 将兜底分组改名为 others，更新后 7 项前端测试及构建通过。上方未勾选项保留为验证范围说明，未记录实库和完整桌面端验收结果。
