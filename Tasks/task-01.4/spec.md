# task-01.4 任务规格：去掉后端启动等待页，直接显示登录页面

状态：**✅ 已闭环**（2026-11-27，提交 hash：前端 95023ac）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据
- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.4 spec 模板、§3.5 tasks.md、§4 代码改动边界、§6 验证标准、§11 单任务执行清单
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：§4 Electron 约定（主进程与预加载、包与构建约定）、§11 验证命令（`npm run lint`、`npm run build`）
- `docs/Tasks/task-01.4/analysis.md`：基于代码事实的现状分析与推荐方案（已落地）

## 0b 接手的前置问题
| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无适用 | `TASK-BOARD.md` 为空看板，历史任务已清零，无与本任务相关的待处理 fix |

## 1. 任务目标
- 做什么：去掉飞参判读平台前端的后端启动等待页与轮询等待机制，后端未启动或异常时直接显示登录页面，不再持续等待/轮询后端就绪。
- 什么算成：启动前端后直接显示登录页面（不再出现「正在启动后端服务，请稍候...」全屏等待页）；后端已启动时登录正常；后端不可用时点击登录能得到明确错误提示；`npm run lint` 改动文件 0 errors；`npm run build` EXIT=0。
- 本任务不碰什么：不碰后端任何代码（Java、达梦、ClickHouse、Kafka、MinIO、Node 渲染服务）、不碰 `ruoyi-*` 框架模块、不引入新依赖、不改路由/路由守卫逻辑、不改登录页业务逻辑（验证码移除等）。

## 1.3 任务分解（流程 → 步骤）
| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 契约与决策确认 | 确认去掉等待页的改动方案与文件范围 | 决策记录（`tasks.md` §决策记录） | D1~D3 已确认，记录在 spec §3 | §3 |
| F2 | 前端去掉启动等待页 | `App.vue` 始终渲染 `router-view`，移除等待页遮罩与轮询 | `App.vue` 改动 | 登录页直接显示，不再出现等待页；`npm run lint` 全绿；`npm run build` EXIT=0 | §4.2、§5.2 |
| F3 | 验证与回归 | 编译/构建/实测登录链路 | 验收证据（`tasks.md` §关键证据） | lint 0 errors；build EXIT=0；登录页直接渲染；后端不可用时有明确错误提示 | §6 |

## 2. 规格来源与出入
| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| analysis.md §2.1 | `App.vue` 未就绪时全屏显示启动遮罩，就绪后才放行路由页面 | `App.vue:11` `<AppLoading v-if="!backendReady" ... /> <router-view v-else />` | `router-view` 始终渲染，移除等待页遮罩 |
| analysis.md §2.2 | `useBackendReady.js` 通过 IPC 查询 + 事件监听 + 60s 超时，持续等待 | `checkBackendReady` / `onBackendReady` / `startListening` / `retry` | 不再在根组件调用，文件保留不再引用 |
| analysis.md §4 | 推荐方案 A：根组件始终放行 router-view，移除等待页遮罩 | 登录页请求 `/login` 失败由现有错误处理链覆盖 | 采用方案 A |

## 3. 决策点（已确认并执行）
D1：方案 A（`App.vue` 始终放行 router-view，移除等待页遮罩）—— 已执行
D2：`AppLoading.vue` 与 `useBackendReady.js` 保留，仅不再引用 —— 已执行
D3：与 task-01.2 分开提交 —— 已执行（前端提交 95023ac）

## 4. 实施范围
### 新建
- 无

### 修改
前端（独立仓库，单独提交）：
1. `frontend/flight-platform-frontend/src/renderer/src/App.vue`：移除 `AppLoading` import、`useBackendReady` import 与 `backendReady`/`isTimeout`/`retryBackend` 的使用；`<template>` 中 `<AppLoading v-if="!backendReady" ... />` 改为始终渲染 `<router-view />`，保留 `<DialogManager />`

### 测试改动
- 无（纯渲染逻辑改动，无单测）

### 禁区外存量改动
- 无（不改后端，不改 `ruoyi-*`，不新增依赖）

## 5. 关键行为契约
- 启动前端后，`router-view` 始终渲染，直接进入登录页（路由守卫处理未登录跳转）
- 后端未启动或异常时，不再显示「正在启动后端服务，请稍候...」全屏等待页，也不再轮询等待
- 用户在登录页点击登录，若后端不可用，`/login` 请求失败由 `http.js` 拦截器/`showRequestError` 返回明确错误提示
- 后端已启动时，登录流程与验证码移除后的行为一致，不受影响

## 6. 验证方案
| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 静态检查（前端） | `npm run lint`（cwd=`frontend/flight-platform-frontend`） | 改动文件 `App.vue` 0 errors，EXIT=0 |
| 构建（前端） | `npm run build` | EXIT=0，产出 `out/renderer/` |
| 实测登录页 | 启动前端 `npm run dev`，打开窗口 | 直接显示登录页面，无「正在启动后端服务，请稍候...」等待页 |
| 实测后端不可用 | 后端未启动时，在登录页点击登录 | 能得到明确的网络/登录失败提示（非持续等待） |
| 实测后端可用 | 后端已启动时，登录页面正常显示并能登录 | 登录成功，返回 token |

> 涉及错误码/权限/事件契约时需跑 `ErrorCodeCatalogTest` / `KafkaContractTest` / `BusinessPermissionContractTest`：本任务不新增错误码、不改事件、不改权限，故不强制。

## 7. 风险
| 风险 | 处置 |
|---|---|
| 后端完全不可用时，用户在登录页点登录会看到网络错误提示 | 属预期行为，符合「直接显示登录页面」需求；由现有 `http.js` 拦截器/`showRequestError` 统一处理 |
| `useBackendReady.js` / `AppLoading.vue` 若被其他模块引用，移除引用可能报错 | 改动前先全仓库 grep 确认无其他引用；仅移除 `App.vue` 引用，文件保留不删除 |
| 路由守卫与等待页去除无冲突 | 验证登录页/受保护路由跳转正常 |

## 8. 待澄清项
- 无（D1~D3 已确认，方案明确）

## 9. 实施后差异
前端（提交 95023ac）：
- `src/renderer/src/App.vue`：移除 `AppLoading` 与 `useBackendReady` 的 import，移除 `backendReady/isTimeout/retryBackend` 解构与使用；`<template>` 中 `<AppLoading v-if="!backendReady" ... />` 改为始终渲染 `<router-view />`，保留 `<DialogManager />`
- `AppLoading.vue` 与 `useBackendReady.js` 保留文件，仅不再被 `App.vue` 引用

与 spec §4 计划一致，未新增文件，未碰后端，未碰 `ruoyi-*`，未新增依赖，未改路由/路由守卫，未改登录页业务逻辑。
