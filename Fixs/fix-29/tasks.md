# fix-29 任务清单：模板导入写问题清单被 version_id 非空约束拒绝

> 状态：**✅ 已闭环**（2026-12-02：用户实库导入验证通过）

## §1 任务分解

- [x] T1 TemplateImportIssueMapper.insert：INSERT 补 version_id 列（用户手工完成，fix-29 保留）
- [x] T2 ImportIssue model 补 `versionId` 字段（@Data getter，解决 ReflectionException；含语义注释）
- [x] T3 persistIssues：循环外 `projectIcd(templateId)` 反查一次工程绑定 ICD 版本，循环内 set；null 兜底 0L
- [x] T4 Mapper list/get/listOpen 三条 SELECT 补 `version_id versionId` 读出
- [x] T5 compile EXIT=0

## §2 验证记录

| 项 | 结果 |
|---|---|
| `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 实库导入重试（「演示执行」） | **✅ 通过**（2026-12-02 用户验证：导入成功，问题清单正常） |

## §3 眼验清单（内网恢复后）

1. 前端重新导入「演示执行」工程：导入成功，无「工程导入失败」ERROR
2. 问题清单页面正常展示（含 OPEN 项数量）
3. 达梦实查 `fp_template_import_issue` 新行：version_id = 工程绑定 ICD 版本 ID（未绑 ICD 的工程为 0）
4. 按模板查询/解决/忽略 issue 全链路不受影响
