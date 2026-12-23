# task-01.2 验证流程：移除登录验证码（前后端）

> 依据 `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` §6 验证标准、§11 C6 验证步骤。
> 验证必须给出“可执行命令 + 期望输出”，不可只写“验证通过”。由执行人亲自运行，并将实际输出贴入 §实际证据。

## 0. 验证前提
- 后端：已检出 `backend/flight-platform-backend`，local master 指向 origin/master `a049acee`；已拉取达梦 DM8、`192.168.2.201:5237` 可直连；Redis `192.168.2.201:6379` 可用；Kafka `192.168.2.201:29092` 可用。
- 前端：`frontend/flight-platform-frontend`，`node_modules` 已安装，Node 18.20.8（开发/构建侧）。
- 已获取：一个非 admin 账号的用户名/密码（用于权限复测，01 §6 要点 #5）。

## 1. 后端编译（F3.3）
| 步骤 | 可执行命令 | 期望输出 |
|---|---|---|
| 1.1 | `cd backend/flight-platform-backend && mvn -o -pl flight-platform-app -am compile` | `BUILD SUCCESS`，Total time 以实际为准，EXIT=0；7 个模块全部 `SUCCESS` |

> 若出现 `-am` 增量编译“找不到符号”假错误，按 01 §6.2 要点 #26 原样重跑一次或先 clean 上游模块，不得为此改无关文件。

## 2. 前端静态检查（F2.4）
| 步骤 | 可执行命令 | 期望输出 |
|---|---|---|
| 2.1 | `cd frontend/flight-platform-frontend && npx eslint src/renderer/src/pages/login/LoginPage.vue src/renderer/src/api/login.js` | 0 errors；可能有 prettier 格式化 warning，不计为失败；EXIT=0 |

## 3. 前端构建（F2.5）
| 步骤 | 可执行命令 | 期望输出 |
|---|---|---|
| 3.1 | `npm run build` | `✓ built in …s`，EXIT=0；产出 `out/renderer/assets/LoginPage-*.js` |

## 4. 后端实机登录接口（F4.1）
需启动后端应用（`mvn -o -pl flight-platform-app spring-boot:run`，不带 `-am`，profile `dev,druid`），并在另一终端执行：

| 步骤 | 可执行命令 | 期望输出 |
|---|---|---|
| 4.1 | `curl -v -X POST http://localhost:8080/login -H 'Content-Type: application/json' -d '{"username":"<非 admin 账号>","password":"<密码>"}'` | HTTP 200；响应体含 `token`；**不含** 验证码相关字段（`code`/`uuid`）；**不返回** `验证码错误` / `验证码已失效` |
| 4.2 | 同上，但请求体故意不带 `code`/`uuid`（即只传 `username`/`password`） | HTTP 200，登录成功，证明后端不再强制验证码 |

> 自查用 `curl -v` 或 `netstat`，不要用 `curl -s`（01 §9.1 要点 #6 会静默吞掉连接错误）。

## 5. 前端登录页（F4.2）
| 步骤 | 操作 | 期望表现 |
|---|---|---|
| 5.1 | 启动前端 `npm run dev`，打开登录页 | 页面仅展示“用户名”“密码”两个输入框 + 登录按钮；**不展示** 验证码输入框、验证码图片、刷新图标 |
| 5.2 | 页面源码 / DevTools | DOM 中不存在 `.box-code`、`.code`、`el-image` 等验证码相关元素；控制台无 `getCaptchaAPI` / `/captchaImage` 请求 |

## 6. 非 admin 账号权限复测（F4.3，01 §6 要点 #5）
| 步骤 | 操作 | 期望输出 |
|---|---|---|
| 6.1 | 用非 admin 账号重新登录（登录时 token 快照权限，非 admin 需重新登录才生效） | 登录成功，返回 token；后续受保护端点按 `sys_menu.perms` 正常鉴权，admin 的 `*:*:*` 特殊通道不得用于此验收 |

## 7. 后端数据一致性（F3.2 配套）
| 步骤 | 操作 | 期望输出 |
|---|---|---|
| 7.1 | 直连达梦 DM8，查询 `sys_config` 表 | `sys.account.captchaEnabled` 的 `config_value` 为 `false` |
| 7.2 | 后端启动日志 | 无 `selectCaptchaEnabled` 相关异常；登录链路不再走 Redis `captcha_codes:*` 校验 |

## 8. 回归检查（与本次改动相邻的既有能力）
| 步骤 | 操作 | 期望输出 |
|---|---|---|
| 8.1 | 前端 `npm run lint` 全量 | 与图标/验证码无关的既有能力（渲染引擎、ICD 表格、API 层）不受影响，无新增 lint 报错 |
| 8.2 | 后端 `mvn compile` 已在步骤 1 覆盖 | 无编译回退 |

## 9. 已知预存问题修复：登录日志 `sys_logininfor.info_id` 非空约束
> 本问题**不属 task-01.2 范围**，是 `ruoyi-system` 框架模块的预存缺陷：`SysLogininforServiceImpl.insertLogininfor` 中为 `info_id` 生成雪花 ID 的代码被注释，导致登录后异步写入 `sys_logininfor` 表时 `info_id` 为 null，DM8 抛 `违反列[INFO_ID]非空约束`。验证码移除（4 个文件）未触碰该模块，异常与验证码改动无关。

| 步骤 | 操作 | 期望输出 |
|---|---|---|
| 9.1 | 修改 `ruoyi-system/src/main/java/com/ruoyi/system/service/impl/SysLogininforServiceImpl.java`，取消注释 `if (logininfor.getInfoId() == null) { logininfor.setInfoId(idGenerator.nextId()); }` | 文件仅 3 行变更，无其他改动 |
| 9.2 | `mvn -o -pl flight-platform-app -am compile` | `BUILD SUCCESS`，EXIT=0 |
| 9.3 | 启动后端，任意账号登录，观察控制台日志 | 不再出现 `违反列[INFO_ID]非空约束`；`schedule-pool-20` 线程池无 `ERROR`；登录成功日志正常输出 |

## 10. 实际证据（执行人贴入）
| 验证项 | 实际输出片段（截图/日志/curl 响应） |
|---|---|
| 1.1 后端编译 | |
| 2.1 前端 lint | |
| 3.1 前端构建 | |
| 4.1 登录接口 curl | |
| 4.2 无 code/uuid 登录 | |
| 5.1 登录页截图 | |
| 6.1 非 admin 登录 | |
| 7.1 sys_config 查询 | |
| 9.2 登录日志修复编译 | |
| 9.3 登录后控制台日志 | |

## 11. 验收签 off
- 验证人：__________ 日期：__________
- 结果：☐ 全部通过 ☐ 部分通过（列出失败项）☐ 未通过
- 备注：__________

