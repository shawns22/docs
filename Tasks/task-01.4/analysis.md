# task-01.4 分析：去掉后端启动等待页，直接显示登录页面

立项日期：2026-11-27
过程稿：docs/Tasks/task-01.4/
状态：🟡 分析中（issue 待补齐，analysis.md 已落地）

---

## 1. 问题描述

用户反馈：打开软件时，若后端服务未启动或异常，应用会显示「正在启动后端服务，请稍候...」的全屏等待页并持续轮询/等待后端就绪，用户无法直接进入登录页。

需求：去掉这个启动等待页和轮询等待机制，后端未启动或异常时**直接显示登录页面**，让用户直接输入账号密码尝试登录（登录失败由接口返回错误，由登录页本身处理提示）。

---

## 2. 现状分析（基于代码事实）

### 2.1 启动等待页整体流程

`src/renderer/src/App.vue:1-14` 是应用根组件，控制「等待页」与「路由页面」的切换：

```vue
<script setup>
import DialogManager from './components/PopupWindow/DialogManager.vue'
import AppLoading from './components/AppLoading.vue'
import { useBackendReady } from './composables/useBackendReady'

// 后端就绪状态：未就绪时全屏显示启动遮罩，就绪后才放行路由页面
const { backendReady, isTimeout, retry: retryBackend } = useBackendReady()
</script>

<template>
  <AppLoading v-if="!backendReady" :is-timeout="isTimeout" @retry="retryBackend" />
  <router-view v-else />
  <DialogManager />
</template>
```

- `backendReady` 为 `false` → 显示 `AppLoading` 全屏遮罩，**不渲染 `router-view`**（登录页等路由页面不显示）。
- `backendReady` 为 `true` → 渲染 `router-view`，正常进入登录页/其他路由。

### 2.2 后端就绪判定逻辑（轮询/等待核心）

`src/renderer/src/composables/useBackendReady.js:11-70`：

```js
const BACKEND_TIMEOUT_MS = 60000
const backendReady = ref(false)
const isTimeout = ref(false)
// ...

export function useBackendReady() {
  if (!initialized) {
    initialized = true
    // 先直接查询一次后端状态（IPC checkBackendReady）
    const checkReady = window.api?.checkBackendReady
    if (checkReady) {
      checkReady()
        .then((ready) => {
          if (ready) { backendReady.value = true; ... }
        })
        .catch(() => { /* 查询失败不阻塞，继续依赖事件监听 */ })
    }
    // 同时注册事件监听 + 60秒超时定时器
    startListening()
  }
  // ...
}
```

- 初始化时通过 IPC `window.api.checkBackendReady()` 查询一次后端状态。
- 未就绪时注册 `window.api.onBackendReady()` 事件监听，等主进程推送 `backend-ready` 事件。
- 同时启动 60 秒超时定时器，超时后 `isTimeout = true`，等待页显示「重试」按钮。
- 用户点「重试」→ `startListening()` 重置超时并重新监听（持续等待）。

### 2.3 等待页 UI

`src/renderer/src/components/AppLoading.vue:6-126`：

- 标题「飞参判读系统」、副标题「正在启动后端服务，请稍候...」
- 条纹滚动进度条（不确定进度，循环动画）
- 超时后显示「启动超时，请检查后端服务是否正常」+「重试」按钮

### 2.4 登录页与后端的关系

`src/renderer/src/pages/login/LoginPage.vue`（已在 task-01.2 中移除验证码）：

- `handleLogin()` 调用 `userStore.login(loginForm)` → `loginAPI(data)` → `http.post('/login', data)`。
- 若后端未启动，`/login` 请求会失败（网络错误），`showRequestError` 提示「登录服务暂不可用」。

**结论**：登录页本身不依赖「后端就绪」遮罩，直接请求 `/login` 即可，后端不可用时由接口层返回错误提示。移除等待页后，用户可直接在登录页尝试登录，失败后按现有逻辑提示，不影响正常路径。

---

## 3. 修改方案

### 方案 A：根组件始终放行 router-view（推荐）

**修改文件：** `src/renderer/src/App.vue`

```vue
<script setup>
import DialogManager from './components/PopupWindow/DialogManager.vue'
// 移除 AppLoading 和 useBackendReady 的引入
</script>

<template>
  <router-view />
  <DialogManager />
</template>
```

- `router-view` 始终渲染，直接进入登录页（路由守卫会处理未登录跳转）。
- 删除 `AppLoading.vue` 及 `useBackendReady.js` 的调用（文件可保留，不再引用；或按需删除）。
- 登录页请求 `/login` 失败时由 `http.js` 拦截器/`showRequestError` 提示错误，无需等待页。

**优点：** 改动最小，直接满足需求；登录失败由现有错误处理链覆盖。
**缺点：** 后端完全不可用时，用户在登录页点击登录会看到网络错误提示（属预期行为，符合「直接显示登录页面」的要求）。

### 方案 B：保留 useBackendReady 但不阻塞 router-view

将 `backendReady` 仅用于显示一个非全屏的轻量提示（如右上角小条），不阻塞 `router-view` 渲染。

**优点：** 用户仍能感知后端状态。
**缺点：** 改动面更大，与「去掉等待页」的需求不完全一致，不推荐。

### 方案 C：彻底删除 useBackendReady 与 AppLoading

删除 `src/renderer/src/composables/useBackendReady.js` 和 `src/renderer/src/components/AppLoading.vue`，并从 `App.vue` 移除引用。

**优点：** 代码最干净，无无用文件残留。
**缺点：** 若其他地方（如主进程或其他 composable）仍引用 `onBackendReady`/`checkBackendReady`，需同步清理，范围不确定。

---

## 4. 推荐方案与影响面

**推荐：方案 A**（根组件始终放行 `router-view`，移除等待页遮罩）。

具体改动（预计）：
1. `src/renderer/src/App.vue`：移除 `AppLoading`、`useBackendReady` 的引入与使用，`router-view` 始终渲染。
2. `src/renderer/src/components/AppLoading.vue`：可保留（未引用即可）或按需删除。
3. `src/renderer/src/composables/useBackendReady.js`：可保留（未引用即可）或按需删除。

**与 task-01.2（验证码移除）的关系：** 两者均改 `App.vue`/`LoginPage.vue` 周边，但 task-01.4 改动的是根组件的渲染逻辑，与验证码移除无冲突，可合并在同一后端/前端提交或单独提交（需按跨仓规则分别提交）。

**与 01 §4 禁区：** 不涉及 `ruoyi-*` 框架模块、不改 `mybatis-config.xml`、不引 MyBatis-Plus、不新增 `application.yml` 顶层配置段，**不在禁区内**，可直接实施。

---

## 5. 验收标准（拟）

- [ ] 启动软件后，后端未启动时直接显示登录页面，不再出现「正在启动后端服务，请稍候...」全屏等待页。
- [ ] 后端已启动时，登录页面正常显示并能正常登录（不受影响）。
- [ ] 后端不可用时，点击登录按钮可得到明确的网络/登录失败提示（由现有错误处理链覆盖）。
- [ ] `npm run lint` 对改动文件 0 errors；`npm run build` EXIT=0。
- [ ] 不影响现有任务创建、调度、执行及状态更新功能（与本次无关，回归确认即可）。

---

## 6. 风险

| 风险 | 处置 |
|---|---|
| 后端完全不可用时，用户在登录页点登录会看到网络错误提示，而非等待页 | 属预期行为，符合「直接显示登录页面」的需求；错误提示由现有 `http.js` 拦截器/`showRequestError` 统一处理 |
| `useBackendReady.js` / `AppLoading.vue` 若被其他模块引用，删除会报错 | 改动前先全仓库 grep 确认无其他引用；仅移除 `App.vue` 引用，文件保留不删除，最小化风险 |
| 路由守卫（`router/guards.js`）在未登录时已跳转 Login，与去掉等待页无冲突 | 验证登录页/受保护路由跳转正常即可 |

---

## 7. 待确认项

- 是否按方案 A 实施（`App.vue` 始终放行 `router-view`，移除等待页遮罩）？
- `AppLoading.vue` 与 `useBackendReady.js` 是保留（未引用）还是删除？
- 本任务是否与 task-01.2（验证码移除）合并为一次前端提交？还是分开提交？（01 §5：一个任务一次提交，跨仓需分别提交；前端与后端是两个独立仓库）

---

> 本文档为分析阶段产出，不代表代码已改动。后续实施需按 01 §3 流程编写 spec.md 与 tasks.md，再按 F 流程逐条推进，**所有提交均需您亲自确认后执行**。
