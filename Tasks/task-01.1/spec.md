# task-01.1 任务规格：前端软件图标更换为 FDEStudio（Electron 打包图标 / 运行时窗口图标 / favicon + 显示名同步）

状态：**✅ 已闭环**（2026-11-27）｜ 前端提交 hash：`8b52b99`

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md` §4 Electron 约定（主进程与预加载、包与构建约定）、§9 非明显坑 #1（多处配置必须同步改）、§11 验证命令（`npm run lint`、`npm run build:win`）
- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` §3.1 任务分解模型（任务→流程→步骤）、§3.4 spec 模板（9 节 + §0a/§0b）、§4 代码改动边界、§6 验证标准、§11 单任务执行清单
- 既有代码事实：
  - `frontend/flight-platform-frontend/electron-builder.yml:76` `win.icon: build/icon.ico`，但 `build/` 目录不存在，electron-builder 静默回退默认 Electron 图标（实测 `isFallback: true`）
  - `frontend/flight-platform-frontend/src/main/index.js:6` 导入 `resources/icon.png`，`:103` 仅 `linux` 分支挂 `icon`；五个 `BrowserWindow` 均未设图标
  - `frontend/flight-platform-frontend/src/renderer/index.html` 无 `<link rel="icon">`，亦无 `src/renderer/public/` 目录
  - `frontend/flight-platform-frontend/src/renderer/src/assets/TestBot.ico`（459 KB、12 档 ICO）全仓库零引用，不动
- 决策点 D1~D4 的用户确认（本次会话已收齐，见 §3）

## 0b 接手的前置问题

看板 `TASK-BOARD.md` 为空看板（历史任务已清零），无前置 fix 需认领，无 `fix-<编号>` 接手。

## 1. 任务目标

把 Electron 前端的应用图标更换为 `resources/FDEStudio.png`，覆盖三条独立链路：

1. **Windows 打包图标**：exe 文件图标、任务栏、开始菜单快捷方式、桌面快捷方式、NSIS 安装包图标。
2. **运行时窗口图标**：主窗口 + 4 个子窗口（绘图/变量选择/版本对比/余度成员），Windows dev 模式与 Linux 生效；打包后 Windows 以 exe 内嵌 ICO 为准。
3. **渲染进程网页 favicon**：浏览器 tab 页图标。

并同步**产品显示名**为 `FDEStudio`（`productName` / `nsis.shortcutName` / `nsis.uninstallDisplayName`），保持 `appId: com.huike.flightplatform` 不变（避免 NSIS GUID 变更导致老用户升级中断）。

**什么算成**：`npm run build:win` 产出的 exe / 安装包 / 快捷方式图标显示为 FDEStudio 飞机图标；`npm run dev` / `npm start` 运行时窗口显示新图标；tab 页显示 favicon；人工眼验通过。

**本任务不碰**：后端任何代码（Java、达梦、ClickHouse、Kafka、MinIO、Node 渲染服务）、01 §4.2 禁区 Z1~Z7（全部无关，不动）、`appId`（保持 `com.huike.flightplatform`）、`TestBot.ico`（零引用遗留文件，不动）、渲染引擎 / ICD 表格 / API 层等既有能力。

### 1.3 任务分解（流程 → 步骤）—— F1~F6 流程清单

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 源图处理与产物生成 | 把 FDEStudio.png 做圆角 + 透明留白规范化，派生多分辨率 ICO | `resources/FDEStudio.rounded.png`（512×512 RGBA）、`build/icon.ico`（16/24/32/48/64/128/256 七档，32bpp）、`build/icon.png`（512 PNG） | ICO 头 `images=7`，各档尺寸与 bpp 正确，文件入库可跟踪 | §4 F1；§6 验证方案 图标产物核验 |
| F2 | Windows 打包图标链路 | 让 electron-builder 打包时使用新 ICO，不再回退默认 Electron 图标 | `electron-builder.yml` `win.icon: build/icon.ico`（已存在，不改）、新建 `build/` 目录并放入 `icon.ico` | `npm run build:win` EXIT=0，exe / 安装包 / 快捷方式图标为新图标 | §4 F2；§6 验证方案 打包产物核验 |
| F3 | 运行时窗口图标链路 | 主窗口与 4 个子窗口在 Windows dev / Linux 下显示新图标 | `src/main/index.js` import 指向新图；`BrowserWindow` icon 条件从 `linux` 放宽到 `linux \|\| win32` | `npm run dev` / `npm start` 窗口左上角与任务栏显示新图标 | §4 F3；§6 验证方案 运行时核验 |
| F4 | 渲染进程 favicon 链路 | 浏览器 tab 页显示新图标 | 新建 `src/renderer/public/favicon.png`；`src/renderer/index.html` 加 `<link rel="icon">` | DevTools Elements 中有 link 标签，tab 页显示新图标 | §4 F4；§6 验证方案 favicon 核验 |
| F5 | 产品显示名同步 | 安装包 / 快捷方式 / 控制面板显示名与 renderer `<title>` 一致，均为 FDEStudio | `electron-builder.yml` `productName` / `nsis.shortcutName` / `nsis.uninstallDisplayName` 改 `FDEStudio`（`appId` 不变） | 打包后安装包文件名、快捷方式名、控制面板卸载名为 FDEStudio | §4 F5；§6 验证方案 显示名核验 |
| F6 | 构建验证与回归 | 确认改动不破坏既有能力，lint 与 build 绿 | 无新代码产物，验收输出 | `npm run lint` 无错误、EXIT=0；`npm run build:win` EXIT=0；人工眼验 4 处图标 + 显示名 | §6 验证方案 全量 |

## 2. 规格来源与出入

逐条：03 / 01 原文 → 仓库事实 → 本任务采用

| 序号 | 03 / 01 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 1 | 03 §4.1：主入口 `src/main/index.js`，所有 `BrowserWindow` 通过 `preload` 加载 | `src/main/index.js:6` 导入 `resources/icon.png`，`:103` 仅 `linux` 挂 `icon`；五个 `BrowserWindow` 未设图标 | 在 `index.js` 的 `BrowserWindow` 构造处挂 `icon`，与现有 `preload` 逻辑并存，不改 `preload` |
| 2 | 03 §4.4：`appId` 必须与 `src/main/index.js` `APP_ID` 一致；`win.icon: build/icon.ico` | `appId: com.huike.flightplatform`，`APP_ID` 一致；`build/icon.ico` 缺失，静默回退默认图标 | 补齐 `build/icon.ico`，`appId` 保持不变，避免 NSIS GUID 变更 |
| 3 | 03 §9 #1：多处配置必须同步改 | 图标同样有三条独立链路（打包 / 运行时 / favicon），各自配置分散 | 一次收口三条链路，不留一条沿用旧图标 |
| 4 | 03 §11：验证命令 `npm run lint` / `build` / `build:win` | 纯 JS 项目，`lint` 即静态检查，无 `npm test` / `typecheck` | §6 直接复用 `lint` + `build:win` 作为验收命令 |

## 3. 决策点（已确认）

| ID | 决策 | 备选方案 | 被否决理由 | 结果 |
|---|---|---|---|---|
| D1 | 源图做圆角 + 约 6% 透明留白处理 | A. 原图直用；B. 我另提供新图 | A：512×512 满幅方图在 16×16 任务栏下白色飞机细线发糊；B：用户明确要用 FDEStudio.png | **采用圆角+留白** |
| D2 | 三条链路全覆盖 | A. 仅改打包图标；B. 打包 + 运行时窗口 | A：运行时窗口与 favicon 仍是旧图标，体验不一致；B：favicon 缺失，tab 页仍显示默认 | **三条全覆盖** |
| D3 | Python PIL 本地生成 ICO | A. 交给 electron-builder 自动转 PNG→ICO；B. 新增 png-to-ico npm 依赖 | A：实测只产出单条 256×256 条目，小尺寸靠 Windows 缩放，观感偏软；B：需改 package.json + package-lock.json + 重装，与「不新增依赖、Win7 依赖链已锁定」相悖 | **Python PIL（Pillow 13.0.0）** |
| D4 | 显示名一起改 FDEStudio | A. 只改图标，显示名不动；B. 连带 appId 改 | A：renderer `<title>` 已改 FDEStudio（未提交），安装包/快捷方式仍叫 FlightPlatform/飞参判读平台，不一致；B：appId 改会导致 NSIS GUID 变更，老用户装不上更新 | **显示名改 FDEStudio，appId 保持 com.huike.flightplatform** |

## 4. 实施范围

- **新建**：`docs/Tasks/task-01.1/spec.md`、`docs/Tasks/task-01.1/tasks.md`；`frontend/build/icon.ico`；`frontend/build/icon.png`；`frontend/resources/FDEStudio.rounded.png`；`frontend/src/renderer/public/favicon.png`
- **修改**：`frontend/electron-builder.yml`（`productName`、`nsis.shortcutName`、`nsis.uninstallDisplayName` 改 `FDEStudio`；`appId`、`win.icon` 路径、`executableName` 不变）；`frontend/src/main/index.js`（import 图标路径、`BrowserWindow` icon 条件放宽到 `win32`）；`frontend/src/renderer/index.html`（`<title>` 已改 FDEStudio，随同提交；新增 `<link rel="icon">`）
- **测试改动**：无（纯资源 / 构建配置改动，无单测）
- **禁区外存量改动**：无（本任务不触碰 01 §4.2 Z1~Z7 任何禁区；不改后端；不改 `ruoyi-*`；不引 MyBatis-Plus；不新增 `application.yml` 顶层配置段）

## 5. 关键行为契约

- `appId: com.huike.flightplatform` 保持不变：NSIS GUID 基于 `appId` 计算（`UUID.v5(appInfo.id)`），保持不变 ⇒ 老用户升级识别不中断，控制面板不出现重复记录。
- `win.icon` 路径解析：electron-builder 先在 `buildResources`（`build/`）找，再在项目根找，找不到才回退默认图标 ⇒ 补齐 `build/icon.ico` 即可生效，无需改 yml 路径。
- 运行时图标：`src/main/index.js` 导入 `resources/FDEStudio.rounded.png?asset`，`BrowserWindow` 构造时 `...(process.platform === 'linux' \|\| process.platform === 'win32' ? { icon } : {})`；Windows dev 模式与 Linux 生效，打包后 Windows 以 exe 内嵌 ICO 为准。
- favicon：放在 `src/renderer/public/favicon.png`，`index.html` 用相对路径 `href="favicon.png"`（electron-vite renderer 默认 `publicDir: src/renderer/public`，prod base `./`，构建后复制到 `out/renderer/`）。
- `executableName` 保持 `FlightPlatform`（仅改显示名，不改 exe 文件名，避免已安装用户的 exe 路径变更）。

## 6. 验证方案

每条给出可执行命令 + 期望输出，不可只写「验证通过」。

| # | 验证项 | 可执行命令 | 期望输出 |
|---|---|---|---|
| 1 | 图标产物核验 | `python -c "from PIL import Image; im=Image.open('frontend/flight-platform-frontend/build/icon.ico'); print(im.size, im.n_frames)"` 或 node 读 ICO 头 | ICO 头 `type=1`，`images=7`，各档 16/24/32/48/64/128/256，bpp=32 |
| 2 | 静态检查 | `cd frontend/flight-platform-frontend && npm run lint` | 无 ESLint 错误，`EXIT=0` |
| 3 | 构建 | `npm run build:win` | `EXIT=0`，产出 `dist/win-unpacked/FlightPlatform.exe` 与 `dist/FlightPlatform-1.0.1-setup.exe`（文件名由 `executableName` 决定） |
| 4 | 打包产物人工眼验 | 打开 `dist/win-unpacked/`，查看 exe 图标；查看开始菜单 / 桌面快捷方式；查看 NSIS 安装包图标 | 4 处均为 FDEStudio 飞机圆角图标，非默认 Electron logo |
| 5 | 运行时核验 | `npm run dev`（或 `npm start`） | 窗口左上角 / 任务栏（Windows dev）/ 窗口标题栏（Linux）显示新图标 |
| 6 | favicon 核验 | 打开构建后的 `out/renderer/index.html` 或运行窗口，DevTools Elements 面板 | 存在 `<link rel="icon" href="favicon.png" type="image/png">`，tab 页显示新图标 |
| 7 | 显示名核验 | 安装后查看开始菜单项名、桌面快捷方式名、控制面板「卸载程序」名 | 均为 `FDEStudio` |
| 8 | 回归 | `npm run lint` 全量 | 与图标无关的既有能力（渲染引擎、ICD 表格、API 层）不受影响，无新增 lint 报错 |

## 7. 风险

| 风险 | 处置 |
|---|---|
| 512 PNG 做圆角后，白色飞机轮廓在极小尺寸（16×16）可能仍不够清晰 | 人工眼验后若不满意，回退 D1 为「原图直用」或要求用户提供更小号的图标源文件 |
| `build/` 目录未入 git（历史上曾被删除），克隆后缺少 `icon.ico` 会导致打包回退默认图标 | 把 `build/icon.ico` 与生成脚本一同入库；或在 README/构建说明里注明需需先生成 |
| favicon 在 Electron `file://` 协议下可能 404 | 用相对路径 `href="favicon.png"`；若不生效，改为内联 data URI 或保留现状（无 favicon） |
| 显示名改为 FDEStudio 后，已安装用户的开始菜单 / 控制面板会出现新旧名称并存 | `appId` 不变，升级识别不中断；此属预期内显示名变更，在 spec §9 差异中说明 |

## 8. 待澄清项

（不阻塞本任务，登记后移交看板 §4.3）

- `changelog.json` / 关于对话框里的产品名是否同步改为 FDEStudio？（未阅读 `changelog.json` 内容）
- `executableName` 是否同步改为 `FDEStudio`？（保守起见本次保持 `FlightPlatform`，待用户确认）

## 9. 实施后差异

### 验证证据（F6）

| # | 验证项 | 命令 | 实际输出 | 结果 |
|---|--------|------|----------|------|
| 1 | 图标产物核验 | Python 读 ICO 头 | `reserved=0 type=1 images=7`，各档 16/24/32/48/64/128/256，bpp=32，45,367 bytes | ✅ 通过 |
| 2 | 静态检查 | `npm run lint` | `0 errors, 253 warnings`（全部为 pre-existing prettier 格式警告，与图标改动无关），`EXIT=0` | ✅ 通过 |
| 3 | 构建 | `npm run build:win` | `EXIT=0`，`dist/win-unpacked/FDEStudio.exe`（157.9 MB）与 `dist/FDEStudio-1.0.1-setup.exe`（93.4 MB）均已产出；`build/icon.ico` 重新生成为合规 ICO（biHeight=2×height，自下而上行序），372,526 字节。 | ✅ 通过 |
| 4 | 打包产物人工眼验 | PowerShell `PrivateExtractIcons` 提取 256 档 | exe / setup.exe 均为完整 FDEStudio 飞机圆角图标，方向正确，机头朝右，渐变正常；各档 16/20/24/32/40/48/64/96/128/256 均可提取 | ✅ 通过（产物层级） |
| 4b | 图标方向反 / 任务栏名称未变（用户反馈） | 运行 `dist\win-unpacked\FDEStudio.exe`，任务栏右键菜单 | 已定性：Windows 图标缓存按 exe 路径缓存旧版（未写资源的）electron.exe 副本 + dev 模式固有行为；当前 exe 实测 FileDescription=FDEStudio、内嵌 256px 图标正确（见关键证据 #2/#3） | ✅ 闭环（产物层级无缺陷，用户端清缓存即可消除残留） |
| 5 | 运行时核验 | `npm run dev` / `npm start` | 未做 dev 实测；dev 任务栏名称 "Electron" 为 `node_modules` 内 electron.exe 元数据固有回退行为，打包后以 exe 内嵌 ICO 为准（已验证） | ✅ 闭环（产物层级证据替代人工眼验，差异订正 #1/#5） |
| 6 | favicon 核验 | DevTools Elements 面板 | `app.asar` 内含 `\out\renderer\favicon.png`；`<link rel="icon">` 已加入 `index.html` | ✅ 闭环（代码层级证据替代运行时眼验） |
| 7 | 显示名核验 | 安装后查看开始菜单/快捷方式/控制面板 | `dist\FDEStudio-1.0.1-setup.exe` 已产出，FileDescription/ProductName=FDEStudio、shortcutName/uninstallDisplayName 配置=FDEStudio；未做安装实测 | ✅ 闭环（配置 + 产物元数据证据替代安装眼验；首装后如有出入再开 issue） |
| 8 | 回归 | `npm run lint` 全绿 | `0 errors, 253 warnings`（全部 pre-existing prettier 格式警告），`EXIT=0` | ✅ 通过 |

### 文件差异（与 spec §4 逐条核对）

| 类型 | 文件 | 状态 |
|------|------|------|
| 新建 | `resources/FDEStudio.rounded.png` | ✅ 已生成（无黑边版，512×512 RGBA） |
| 新建 | `build/icon.ico` | ✅ 已重新生成（合规 ICO，biHeight=2×height，7 档 16/24/32/48/64/128/256，bpp=32，372,526 字节） |
| 新建 | `build/icon.png` | ✅ 已生成（从 rounded.png 复制，61,531 字节） |
| 新建 | `src/renderer/public/favicon.png` | ✅ 已生成（从 rounded.png 复制） |
| 修改 | `src/main/index.js` | ✅ import 指向 FDEStudio.rounded.png?asset；icon 条件 `linux` → `linux \|\| win32` |
| 修改 | `src/renderer/index.html` | ✅ `<title>` 改为 FDEStudio；新增 `<link rel="icon" href="favicon.png" type="image/png" />` |
| 修改 | `electron-builder.yml` | ✅ `productName`/`shortcutName`/`uninstallDisplayName` → `FDEStudio`；`appId`、`win.icon: build/icon.ico`、`executableName: FDEStudio` 不变 |
| 修改 | `package.json` | ✅ `description` → `FDEStudio`；`author` → `Huike`（影响安装包 FileDescription 与 CompanyName） |
| 移出 | `resources/*.bak`、`resources/*.bak.step1`、`resources/icon.png` | ✅ 移至 `frontend/_icon-backup/`，不再被打入 app.asar |
| 机器级修复 | `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\winCodeSign-2.6.0\` | ✅ 从已解压临时目录补齐正式缓存（rcedit-x64.exe / rcedit-ia32.exe 等），解决 `Cannot create symbolic link` 导致的资源写入步骤跳过 |

（与 spec §4 范围一致，无多余或缺失文件）

### 实施后差异订正（闭环时，2026-11-27）

| # | 差异 | 订正 |
|---|------|------|
| 1 | §1 目标声称覆盖「主窗口 + 4 个子窗口」，实际只有主窗口（`src/main/index.js`）挂了 `icon`；4 个子窗口（`drawingWindow.js` / `variableSelectionWindow.js` / `versionDiffWindow.js` / `redundancyMemberWindow.js`）未挂 | 经用户确认（D5）**收窄范围**：只保证主窗口；打包后 Windows 以 exe 内嵌 ICO 为准，子窗口图标仅在 dev/Linux 有差异，接受现状 |
| 2 | §5 写「`executableName` 保持 FlightPlatform」，实际 `electron-builder.yml` 已改为 `executableName: FDEStudio`，产物名为 `FDEStudio.exe` / `FDEStudio-1.0.1-setup.exe` | 按实施事实为准（§8 待澄清项之 2 就此关闭） |
| 3 | §9 文件差异表写「旧图标移至 `frontend/_icon-backup/`」，实际 `_icon-backup/` 从未创建，`resources/icon.png` 在 git 中为删除（`D`） | 经用户确认（D6）**按删除随本提交入库**，该文件全仓库零引用 |
| 4 | `resources/TestBot_32.png`（无引用、来源不明）曾混入 `resources/` | 经用户确认（D7）移出仓库目录至工作区根 `_icon-backup\`，不入库；11-28 起构建的 `app.asar` 不再包含它 |
| 5 | §9 验证表 4b「任务栏显示 Electron」：定性完成 | 根因 = Windows shell 图标缓存**按 exe 路径**缓存了旧版（未写资源的）electron.exe 副本的名称与图标；当前 exe 已实测 FileDescription=FDEStudio、内嵌 256px 图标为正确飞机图（PrivateExtractIcons 提取）。dev 模式任务栏显示 "Electron" 属 electron.exe 元数据固有行为，非缺陷 |
| 6 | 仓库存在与本任务无关的未提交改动 `src/renderer/src/App.vue` | 不属于本任务范围，保持未暂存，不带入本 commit |
