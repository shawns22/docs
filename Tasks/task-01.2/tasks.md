# task-01.2 任务清单：移除登录验证码功能（前后端）

状态：✅ 已闭环（2026-11-27，前端提交 4eda557 / 后端提交 302e0ff9）

## §0 开工前基线
- 后端 git 仓库：已建立本地基线（local master 指向 origin/master `a049acee`，通过 `git add -A` 建索引后 `git reset` 取消全部暂存，仅按具体文件提交本任务改动）。工作树中仍有 16 个预存在的修改（未由本任务造成，未纳入提交）。
- 前端 git 仓库：`main` 分支，有 1 处与本任务无关的未提交改动（`src/renderer/index.html` 标题改为 FDEStudio，属 task-01，未纳入本次提交）。
- docs/ 看板：`task-01`（图标更换，执行中）与 `task-01.2`（本验证码移除任务，已闭环）并列。

## §1~§n 流程 F1~Fn

### F1 契约与决策确认
| 步骤 | 内容 | 期望 |
|---|---|---|
| F1.1 | 整理后端/前端验证码代码清单（已完成，见 spec §0a） | 清单完整 |
| F1.2 | 提出 D1~D3 决策点，获取用户拍板 | 决策记录写入 spec §3 |
| F1.3 | 确认改动文件清单（spec §4） | 清单与后续 `git status` 逐条核对 |

### F2 前端移除验证码 UI
| 步骤 | 内容 | 期望 | 状态 |
|---|---|---|---|
| F2.1 | `LoginPage.vue`：移除 `getCaptchaAPI` import、`code`/`uuid` 字段、`captchaUrl`、`getCaptchaImage()`、`onBeforeMount` 调用、失败分支刷新、`code` 校验规则 | 代码不再引用 captcha | ✅ 已完成 |
| F2.2 | `LoginPage.vue`：移除验证码 `el-form-item` 表单行、`.box-code`/`.code` 样式块 | 模板与样式无验证码 | ✅ 已完成 |
| F2.3 | `api/login.js`：删除 `getCaptchaAPI` 导出 | API 无验证码端点 | ✅ 已完成 |
| F2.4 | `npx eslint` 两个文件 | 0 errors，exit 0 | ✅ 已完成 |
| F2.5 | `npm run build` | EXIT=0，`✓ built in 23.84s` | ✅ 已完成 |

### F3 后端移除验证码校验
| 步骤 | 内容 | 期望 | 状态 |
|---|---|---|---|
| F3.1 | `SysConfigServiceImpl.selectCaptchaEnabled()` 恢复从 DB 读取 `sys.account.captchaEnabled`，不删除类 | 后端不再强制验证码 | ✅ 已完成 |
| F3.2 | `sql/ruoyi.sql` `sys.account.captchaEnabled` 值 `true` → `false` | 数据行与代码一致 | ✅ 已完成 |
| F3.3 | `mvn -o -pl flight-platform-app -am compile` | BUILD SUCCESS，EXIT=0 | ✅ 已完成 |
| F3.4 | `SysLogininforServiceImpl.insertLogininfor()` 取消注释雪花 ID 生成（修复预存 `info_id` 非空约束异常） | 登录后不再抛 `违反列[INFO_ID]非空约束` | ✅ 已完成（用户亲自验证） |

### F4 验证与回归
| 步骤 | 内容 | 期望 | 状态 |
|---|---|---|---|
| F4.1 | 启动后端，`curl /login` 仅带 `username`/`password` | HTTP 200 返回 token | ✅ 已完成（用户亲自验证） |
| F4.2 | 启动前端，登录页无验证码控件 | 页面正常渲染 | ✅ 已完成（用户亲自验证） |
| F4.3 | 非 admin 账号登录复测 | 登录成功 | ✅ 已完成（用户亲自验证） |

> 基础代码验证已完成：后端 `mvn compile` BUILD SUCCESS、前端 `npx eslint` 两文件 0 errors、`npm run build` EXIT=0。F4.1~F4.3 由用户亲自执行端到端登录实测，验证码功能移除正常，登录日志 `sys_logininfor.info_id` 预存异常已修复并验证通过。

## §未完成/移交项
| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | 所有流程均已完成 | — | — |

## §决策记录
| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | A（开关配置，不删除类） | A / B / C | 已确认并执行 |
| D2 | 不删除，全部保留 | 保留类 / 删除类 | 已确认并执行 |
| D3 | 仅移除字段 | 仅移除字段 / store 显式限制 payload | 已确认并执行 |

## §关键证据
- 后端编译：`mvn -o -pl flight-platform-app -am compile` → `BUILD SUCCESS`，Total time: 01:06 min，7 个模块全部 SUCCESS（ruoyi-system 含改动的 SysConfigServiceImpl 已编译通过）。
- 前端静态检查：`npx eslint src/renderer/src/pages/login/LoginPage.vue src/renderer/src/api/login.js` → 0 errors，1 warning（prettier 格式化，非错误），exit 0。
- 前端构建：`npm run build` → `✓ built in 23.84s`，exit 0，`LoginPage-njXt5E9M.js` 已输出。
- 提交 hash：前端 `4eda557`，后端 `302e0ff9`。

## §实施记录
- 后端 git 基线：local master 指向 origin/master `a049acee`；提交前 `git add -A` 建索引，再 `git reset` 取消全部暂存，仅 `git add` 2 个目标文件提交，避免带入 16 个预存修改。
- 跨仓提交：前端 `4eda557`（frontend 仓库）、后端 `302e0ff9`（backend 仓库）、docs 变更另行提交（docs 仓库）。
