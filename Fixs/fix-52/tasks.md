# fix-52 · 实施与验证

- [x] 前端 `07a2828`、`424e4c1` 完成新建报文、子表大小传递及布局调整。
- [x] 后端 `ff0cedd1` 补齐缺省排序序号，保留显式值。
- [x] 前端仓库执行 `npm run test:icd`，6 项通过。执行 `$env:FLIGHT_BACKEND_ORIGIN='http://localhost:8080'; npm run build`，构建成功。
- [x] 后端仓库执行 `mvn -o -pl flight-platform-app -am test '-Dtest=IcdBlockServiceImplTest' '-Dsurefire.failIfNoSpecifiedTests=false'`，3 项通过。
- [x] 达梦事务写入报文大小 128、排序序号 0，回滚后测试记录为 0。

按用户要求，最终界面由用户自行验证。未执行完整业务联调。
