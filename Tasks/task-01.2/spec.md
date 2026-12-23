# task-01.2 任务规格：移除登录验证码功能（前后端）

状态：**✅ 已闭环**（2026-11-27，提交 hash：前端 4eda557 / 后端 302e0ff9）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据
- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：协作流程与标准（§2 启动节奏、§3 标准执行流程、§3.4 spec 模板、§4 代码改动边界、§6 验证标准、§11 单任务执行清单）。
- `docs/Refs/02-flight-platform-backend-项目结构分析报告-20261125.md`：§7 业务域与控制器对照（验证码不属任何自研业务域，全部在 ruoyi-* 框架模块）、§8.2 数据存储（sys_config 表）。
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：§6 API 层语义（`/login` 端点、unwrapResponse 信封）、§11 验证命令（`npm run lint` / `npm run build`）。
- 后端探测结果：验证码全部 Java 逻辑位于 `ruoyi-*` 框架模块（`CaptchaController`、`SysLoginService`、`SysRegisterService`、`SysConfigServiceImpl`、`CaptchaConfig`、`CaptchaResponse` 等），`flight-platform-app` 仅持有 `application.yml` 的 `ruoyi.captchaType: math` 与 i18n 消息；`selectCaptchaEnabled()` 硬编码返回 `true`，DB 行 `sys.account.captchaEnabled = true` 形同虚设。
- 前端探测结果：验证码仅涉及 2 文件（`LoginPage.vue`、`api/login.js`），无 i18n、无路由守卫、无测试覆盖。

## 0b 接手的前置问题
| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无适用 | `TASK-BOARD.md` 为空看板，历史任务已清零，无与本任务相关的待处理 fix |

## 1. 任务目标
- 做什么：移除飞参判读平台登录页面的验证码功能，使登录只需「用户名 + 密码」。前端不再展示验证码输入框与刷新图片，不再调用 `/captchaImage`；后端登录/注册不再强制验证码校验。
- 什么算成：登录页渲染无验证码控件；登录接口仅提交 `username`/`password`；后端登录成功（无需先获取验证码）；`npm run lint` 与 `npm run build` 全绿；后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0。
- 本任务不碰什么：不引 MyBatis-Plus、不改 ClickHouse、不新增 `application.yml` 顶层配置段、不改 `error-codes.md` 台账（`AUTH.CAPTCHA_*` 为已废常量，保持不动）、不碰 `node-renderer/`、不碰预先存在的 `task-01`（图标更换任务）。

## 1.3 任务分解（流程 → 步骤）
| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 契约与决策确认 | 确认验证码移除的契约影响与 `ruoyi-*` 改动方案 | 决策记录（`tasks.md` §决策记录） | D1~D3 已拍板，记录在 spec §3 | §3 |
| F2 | 前端移除验证码 UI | 从登录页与 API 层彻底移除验证码 | `LoginPage.vue`、`api/login.js` 改动 | 登录页无验证码控件；`npm run lint` 全绿；`npm run build` EXIT=0 | §4.2、§5.2 |
| F3 | 后端移除验证码校验 | 后端登录/注册不再强制验证码 | `ruoyi-*` 框架模块改动（`SysConfigServiceImpl` 或 `SysLoginService`/`SysRegisterService`） | `mvn compile` EXIT=0；`curl /login` 无需 `code`/`uuid` 即可成功 | §4.3、§5.3 |
| F4 | 验证与回归 | 编译、lint、实测登录链路 | 验收证据（`tasks.md` §关键证据） | 编译 EXIT=0；lint 全绿；非 admin 账号登录实测成功 | §6 |

## 2. 规格来源与出入
| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 01 §4.4 | 不新增 `application.yml` 顶层配置段 | `ruoyi.captchaType` 已在 `application.yml` | 不新增顶层段；`captchaType` 保留不动 |
| 01 §4.2 Z1~Z7 | `ruoyi-*` 为框架基座，默认不动；禁区改动需用户确认 | 验证码逻辑全部在 `ruoyi-*` | 改 `ruoyi-*` 需用户确认，列为决策点 D1 |
| 01 §6 | 验证需可执行命令 + 期望输出 | 后端 `mvn compile`，前端 `lint`/`build` | 纳入 §6 |

## 3. 决策点（已确认并执行）
D1：**A（开关配置，不删除类）** —— `SysConfigServiceImpl.selectCaptchaEnabled()` 恢复从 DB 读取 `sys.account.captchaEnabled`，`sql/ruoyi.sql` 行值 `true→false`。`CaptchaController`/`CaptchaResponse`/`CaptchaException` 等类全部保留。
D2：**不删除，全部保留**。
D3：**仅从 `loginForm` 移除 `code`/`uuid`**。

## 4. 实施范围
### 新建
- 无

### 修改
前端（独立仓库，单独提交）：
1. `frontend/flight-platform-frontend/src/renderer/src/pages/login/LoginPage.vue`：移除 `getCaptchaAPI` import、`code`/`uuid` 字段、`captchaUrl` 状态、`getCaptchaImage()` 函数、`onBeforeMount` 中的调用、失败分支的刷新、`code` 校验规则、验证码表单行、`.box-code`/`.code` 样式块
2. `frontend/flight-platform-frontend/src/renderer/src/api/login.js`：删除 `getCaptchaAPI` 导出

后端（待 D1 拍板后确定具体文件，均在 `ruoyi-*` 框架模块）：
3. `ruoyi-system/.../service/impl/SysConfigServiceImpl.java`（选 A）：`selectCaptchaEnabled()` 从 DB 读取
4. `ruoyi-framework/.../web/service/SysLoginService.java`（选 B）：跳过 captcha 校验
5. `ruoyi-framework/.../web/service/SysRegisterService.java`（选 B）：跳过 captcha 校验
6. `sql/ruoyi.sql`（可选，与 D1/A/B 配合）：`sys.account.captchaEnabled` 行值 `true` → `false`
7. `ruoyi-system/.../service/impl/SysLogininforServiceImpl.java`（预存问题修复，非验证码范围）：`insertLogininfor()` 取消注释雪花 ID 生成，修复登录日志 `info_id` 非空约束异常

### 测试改动
- 无（后端无 `src/test`，前端无 captcha 测试）

### 禁区外存量改动
- 无

## 5. 关键行为契约
- 登录请求体：`{ username, password }`，不再携带 `code`/`uuid`
- 后端登录：不再校验验证码，直接走 `loginPreCheck` → 密码比对 → 生成 token
- 注册：同理（若 `captchaEnabled` 为 `false`）
- 错误码：不新增；`AUTH.CAPTCHA_INVALID` / `AUTH.CAPTCHA_EXPIRED` 保持为已废常量，不发送

## 6. 验证方案
| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 编译（后端） | `mvn -o -pl flight-platform-app -am compile`（cwd=`backend/flight-platform-backend`） | EXIT=0 |
| 静态检查（前端） | `npm run lint`（cwd=`frontend/flight-platform-frontend`） | 无错误退出 |
| 构建（前端） | `npm run build` | EXIT=0，无报错 |
| 实测登录 | 启动后端，`curl -v -X POST /login -H 'Content-Type: application/json' -d '{"username":"...","password":"..."}'` | HTTP 200，返回 token，无验证码相关报错 |
| 实测登录页 | 启动前端，打开登录页 | 页面无验证码输入框与验证码图片 |
| 权限复测 | 用非 admin 账号登录（01 §6 要点 #5） | 登录成功，非 admin token 正常 |

> 涉及错误码/权限/事件契约时需跑 `ErrorCodeCatalogTest` / `KafkaContractTest` / `BusinessPermissionContractTest`：本任务不新增错误码、不改事件、不改权限，故不强制；若 D1 选改 `ruoyi-*`，建议跑 `ErrorCodeCatalogTest` 回归。

## 7. 风险
| 风险 | 处置 |
|---|---|
| 后端 captcha 逻辑在 `ruoyi-*` 框架模块，§4.1 要求 ruoyi-* 默认不动 | 改前先获取用户确认（D1）；若用户拒绝碰 `ruoyi-*`，则本任务只能做前端 UI 移除，后端登录仍会强制验证码，需说明 |
| 前端移除后若后端仍强制校验，登录会失败 | 前后端同步上线，或先改后端再改前端 |
| 后端 git 仓库当前为零提交（re-initialized，无 commits），无基线可核对 `git status` 与 spec §4 | 立项前先与用户确认后端 git 状态处理方式（是否从远程拉取 master） |

## 8. 待澄清项
- 后端 git 零提交状态如何处理（见 §7 风险第 3 条）→ 登记到看板 §4.3
- D1~D3 决策点待用户拍板

## 9. 实施后差异
前端（提交 4eda557）：
- `src/renderer/src/pages/login/LoginPage.vue`：移除 `getCaptchaAPI` import、`code`/`uuid` 字段、`captchaUrl` 状态、`getCaptchaImage()` 函数、`onBeforeMount` 预获取、失败/异常分支验证码刷新、`code` 校验规则、验证码表单行、`.box-code`/`.code` 样式块
- `src/renderer/src/api/login.js`：删除 `getCaptchaAPI` 导出

后端（提交 302e0ff9）：
- `ruoyi-system/src/main/java/com/ruoyi/system/service/impl/SysConfigServiceImpl.java`：`selectCaptchaEnabled()` 由硬编码 `return true` 改为从 DB 读取 `sys.account.captchaEnabled`（恢复被注释代码），不删除任何类
- `sql/ruoyi.sql`：`sys.account.captchaEnabled` 行值 `true→false`

预存问题修复（用户亲自执行，尚未提交）：
- `ruoyi-system/src/main/java/com/ruoyi/system/service/impl/SysLogininforServiceImpl.java`：`insertLogininfor()` 取消注释雪花 ID 生成（`if (logininfor.getInfoId() == null) { logininfor.setInfoId(idGenerator.nextId()); }`），修复登录日志 `info_id` 非空约束异常。用户已亲自验证编译通过、登录后无 `违反列[INFO_ID]非空约束` 异常。

与 spec §4 计划一致，未新增文件，未碰 `ruoyi-*` 中的验证码类（全部保留），未新增 `application.yml` 顶层配置段，未碰 `node-renderer/`、未碰 `task-01`（图标任务）。
后端 git 仓库已建立本地基线（local master 指向 origin/master `a049acee`），提交前已 `git add -A` 建基线，再按具体文件 `git add` 仅提交本任务 2 个文件；16 个预存在的修改保持未暂存未提交。
