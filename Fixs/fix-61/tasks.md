# fix-61 执行与验收清单

**2026-12-15 按用户确认闭环**

- [x] 导入向导显示结构问题及源路径，支持剔除条件或整条规则、查看剔除记录，以及从对应问题撤销剔除。
- [x] 问题筛选按「仅错误、提示、未解决、已解决、全部问题」排列，默认仅错误。角标按当前工程范围统计问题组数。
- [x] 预览和正式导入复用裁剪逻辑，保留剩余节点的源索引。主动剔除后产生的空规则、空规则集显示提示并允许导入草稿。无效剔除路径仍阻断导入，发布遵循原有完整性校验。
- [x] 后端定向覆盖局部非法套表值、保留源索引、剔除整条规则、空规则和空规则集预览及草稿保存调用、无效剔除路径。
- [x] 前端验证筛选计数、提示分类、撤销作用域和预览刷新。生产构建通过。

## 复现命令及实际结果

在后端仓库根执行下列命令，实际输出 `Tests run: 17, Failures: 0, Errors: 0, Skipped: 0` 及 `BUILD SUCCESS`。

```powershell
mvn -o -pl flight-platform-app -am '-Dtest=GroupParentImportPreviewTest,UserContextTemplateImportTest' '-Dsurefire.failIfNoSpecifiedTests=false' test
```

在前端仓库根执行下列命令，实际生产构建退出码为 0。

```powershell
$env:FLIGHT_BACKEND_ORIGIN = 'http://localhost:8080'
npm run build
```

桌面端完整导入、达梦实际落库及非管理员账号验收未执行。闭环状态依据用户确认。

后端提交 `8249c566`，前端提交 `9ceb653`。
