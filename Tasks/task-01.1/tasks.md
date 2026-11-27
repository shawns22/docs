# task-01.1 任务清单：前端软件图标更换为 FDEStudio（Electron 打包图标 / 运行时窗口图标 / favicon + 显示名同步）

状态：🟡 执行中（2026-11-26）

## §0 开工前基线

- 前端 git 仓库：`main` 分支，有 1 处与本任务相关的未提交改动（`src/renderer/index.html` 标题已改为 FDEStudio，待提交）
- docs/ 看板：空看板（§1 全零），本任务需在 §4.1 加 task-01.1 行
- 图标源文件：`frontend/flight-platform-frontend/resources/FDEStudio.png`（512×512，RGBA，满幅方图，无圆角、无透明留白）
- 现状确认：`electron-builder.yml:76` 指向 `build/icon.ico`，但 `build/` 目录不存在，打包时 electron-builder 静默回退默认 Electron 图标（`isFallback: true`，已实测）

## §流程进度总览

| 流程 | 名称 | 状态 | 落点（产物路径） |
|---|---|---|---|
| F1 | 源图处理与产物生成 | ✅ 已完成 | `resources/FDEStudio.rounded.png`、`build/icon.ico`（合规 ICO 已重建）、`build/icon.png` |
| F2 | Windows 打包图标链路 | ✅ 已完成 | `electron-builder.yml`、`build/icon.ico`；机器级补齐了 winCodeSign 缓存使 rcedit 资源写入步骤得以执行 |
| F3 | 运行时窗口图标链路 | ✅ 已完成 | `src/main/index.js`（import + `linux \|\| win32` 条件） |
| F4 | 渲染进程 favicon 链路 | ✅ 已完成 | `src/renderer/public/favicon.png`、`src/renderer/index.html` |
| F5 | 产品显示名同步 | ✅ 已完成 | `electron-builder.yml`、`package.json`（description/author） |
| F6 | 构建验证与回归 | ✅ 已完成（范围收窄为仅主窗口，见决策 D5） | lint EXIT=0；build EXIT=0；exe + setup 图标 PrivateExtractIcons 验证通过；「任务栏 Electron」定性为 Windows 图标缓存按路径缓存旧 exe + dev 模式固有行为，产物层级无缺陷 |

## §F1 源图处理与产物生成

目标：把 FDEStudio.png 做圆角 + 透明留白规范化，派生多分辨率 ICO。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F1.1 | 用 Python PIL 把 `resources/FDEStudio.png` 裁成圆角半径 72 + 约 6% 透明边距，保存为 `resources/FDEStudio.rounded.png`（512×512，RGBA） | 文件存在，尺寸 512×512，有 alpha 通道，四角为圆角透明 |
| F1.2 | 用 PIL 从 rounded.png 派生 `build/icon.ico`，包含 16/24/32/48/64/128/256 七档，每档 32bpp | ICO 头 `type=1`，`images=7`，各档尺寸与 bpp 正确 |
| F1.3 | 把 rounded.png 复制为 `build/icon.png`（供 Linux/macOS 目标与 electron-builder fallback 参考） | `build/icon.png` 存在，512×512 |

## §F2 Windows 打包图标链路

目标：让 electron-builder 打包时使用新 ICO，不再回退默认 Electron 图标。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F2.1 | `electron-builder.yml` 确认 `win.icon: build/icon.ico`（已存在，不改路径） | 配置行存在且指向 `build/icon.ico` |
| F2.2 | 新建 `build/` 目录并放入 `icon.ico`（F1.2 产物） | `build/icon.ico` 存在，可被 app-builder 解析 |
| F2.3 | 运行 `npm run build:win` | `EXIT=0`，`dist/win-unpacked/FlightPlatform.exe` 存在 |

## §F3 运行时窗口图标链路

目标：主窗口与 4 个子窗口在 Windows dev / Linux 下显示新图标。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F3.1 | `src/main/index.js` 把 `import icon` 指向 `../../resources/FDEStudio.rounded.png?asset` | import 路径正确，无语法错误 |
| F3.2 | `src/main/index.js` `BrowserWindow` 构造参数把 `icon` 条件从 `linux` 改为 `linux \|\| win32` | Windows dev 模式与 Linux 均挂 icon |
| F3.3 | 运行 `npm run dev`（或 `npm start`） | 窗口左上角 / 任务栏（Windows dev）/ 窗口标题栏（Linux）显示新图标 |

## §F4 渲染进程 favicon 链路

目标：浏览器 tab 页显示新图标。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F4.1 | 新建 `src/renderer/public/favicon.png`（从 rounded.png 派生） | 文件存在 |
| F4.2 | `src/renderer/index.html` 加 `<link rel="icon" href="favicon.png" type="image/png">` | HTML 中存在该 link 标签 |
| F4.3 | 运行构建并打开窗口，DevTools Elements 面板 | 存在 link 标签，tab 页显示新图标 |

## §F5 产品显示名同步

目标：安装包 / 快捷方式 / 控制面板显示名与 renderer `<title>` 一致，均为 FDEStudio。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F5.1 | `electron-builder.yml` `productName: FDEStudio` | 配置行改为 `FDEStudio` |
| F5.2 | `nsis.shortcutName: FDEStudio`、`nsis.uninstallDisplayName: FDEStudio` | 两处均改为 `FDEStudio` |
| F5.3 | `appId` 保持 `com.huike.flightplatform` 不变 | 未动，NSIS GUID 不变 |

## §F6 构建验证与回归

目标：确认改动不破坏既有能力，lint 与 build 绿。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F6.1 | `npm run lint` | 无 ESLint 错误，`EXIT=0` |
| F6.2 | `npm run build:win` | `EXIT=0`，产出 exe + setup |
| F6.3 | 人工眼验：exe 图标、任务栏、开始菜单快捷方式、桌面快捷方式、NSIS 安装包图标 | 4 处均为 FDEStudio 飞机圆角图标 |
| F6.4 | 人工眼验：运行时窗口图标、favicon | 均为新图标 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| fix-01 「关于」弹窗 logo 为 Electron 原子图标 | `AboutDialog.vue:42` 用 `assets/common/electron.svg` 作「公司logo」，与新 FDEStudio 品牌不一致（用户截图确认） | 待立项 | fix-01 |
| fix-02 应用用户数据目录名为脚手架默认 `electron-init` | `package.json` `name: electron-init` ⇒ `app.getPath('userData')` = `%APPDATA%\electron-init`（实测安装版运行时创建）。改名涉及 localStorage/会话数据迁移，须专项评估 | 待立项 | fix-02 |
| fix-03 脚手架默认元数据与死资产清理 | `package.json` `homepage: electron-vite.org`、`electron-builder.yml` `linux.maintainer: electronjs.org`；`src/renderer/src/assets/TestBot.ico`（459KB 12档旧图标）零引用且被打入 app.asar | 待立项 | fix-03 |
| fix-04 4 个子窗口挂 icon | `drawingWindow` / `variableSelectionWindow` / `versionDiffWindow` / `redundancyMemberWindow` 未设 icon，dev/Linux 下显示 Electron 默认图标；打包 Windows 由 exe 内嵌 ICO 兜底（决策 D5 收窄的回补项） | 待立项 | fix-04 |

> 说明：dev 模式任务栏名称显示 "Electron"（`node_modules` 内 electron.exe 元数据固有行为）经定性为**非缺陷**，不登记移交项（见实施记录 #5）。

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 源图做圆角 + 留白 | A. 原图直用；B. 另提供新图 | 采用圆角+留白 |
| D2 | 三条链路全覆盖 | A. 仅打包；B. 打包+窗口 | 三条全覆盖 |
| D3 | Python PIL 生成 ICO | A. electron-builder 自动转；B. 新增 npm 依赖 | Python PIL |
| D4 | 显示名一起改 FDEStudio | A. 只改图标；B. 连带 appId | 显示名改，appId 不变 |
| D5 | 4 个子窗口不挂图标，范围收窄为主窗口（2026-11-27 用户确认） | A. 补齐 4 个子窗口 icon 参数 | 保持现状，spec §1 验收口径收窄 |
| D6 | `resources/icon.png` 直接删除并随提交入库（2026-11-27 用户确认） | A. git checkout 恢复 | 删除（全仓库零引用） |
| D7 | `resources/TestBot_32.png` 不入库，移出仓库目录（2026-11-27 用户确认） | A. 一起入库；B. 直接删除 | 移至工作区根 `_icon-backup\` |
| D8 | 收口口径：产物层级证据已足（exe 元数据 + 内嵌图标实测正确），任务栏显示定性为缓存问题，按现状闭环（2026-11-27 用户确认） | A. 等用户新路径副本复核后再闭环 | 闭环 |

## §关键证据

| # | 验证项 | 命令 / 方法 | 实测结果 |
|---|---|---|---|
| 1 | ICO 结构 | Python `struct.unpack` 读 ICO 头 | `reserved=0 type=1 images=7`，7 档 16/24/32/48/64/128/256 全部 `bpp=32`（256 档以 0,0 编码），372,526 字节 |
| 2 | exe 版本资源 | PowerShell `.VersionInfo` | `dist\win-unpacked\FDEStudio.exe`：FileDescription=FDEStudio、ProductName=FDEStudio、CompanyName=Huike、FileVersion=1.0.1 |
| 3 | exe 内嵌图标 | `PrivateExtractIcons(exe, 0, 256, 256)` → PNG | 256×256 提取成功，为完整 FDEStudio 飞机图标（蓝底圆角、白机轮廓、绿色尾迹、机头朝右） |
| 4 | 静态检查 | `npm run lint` | `✖ 253 problems (0 errors, 253 warnings)`，全部为存量 prettier 格式警告，`EXIT=0`（2026-11-27 复跑） |
| 5 | 构建 | `npm run build:win` | `EXIT=0`，`dist/win-unpacked/FDEStudio.exe`（157.9 MB）+ `dist/FDEStudio-1.0.1-setup.exe`（93.4 MB），构建时间 11-27 11:28 |
| 6 | 任务栏「Electron」定性 | 对照 dev `node_modules\electron\dist\electron.exe` 与打包 exe 元数据 | dev exe FileDescription=**Electron**（截图即此回退）；打包 exe FileDescription=**FDEStudio**；开始菜单无 AUMID `com.huike.flightplatform` 快捷方式（setup 未安装）⇒ Windows 按路径缓存旧副本的名称/图标，非产物缺陷 |
| 7 | V1 安装显示名核验 | `FDEStudio-1.0.1-setup.exe /S` 静默安装 + 注册表/文件系统核验 | 安装目录 `%LOCALAPPDATA%\Programs\FDEStudio`；卸载注册表 `DisplayName=FDEStudio, DisplayVersion=1.0.1, Publisher=Huike`（控制面板显示名 ✅）；开始菜单 `FDEStudio.lnk` → 安装 exe；快捷方式图标 32×32 提取为飞机图标 ✅；桌面快捷方式未创建（/S 静默跳过，非缺陷） |
| 8 | V2 运行时核验 | 从开始菜单快捷方式启动 + 进程/属性核验 | 进程 `pid=420` 路径=安装目录 exe，`MainWindowTitle=FDEStudio`；快捷方式 AUMID 属性 = `com.huike.flightplatform`（与 `setAppUserModelId` 一致，任务栏解析链路闭合）；**用户任务栏眼验通过** |
| 9 | V3 favicon 运行时核验 | 本地 `http.server` 起 `out/renderer` + 浏览器加载 | link 标签指向 `http://localhost:18080/favicon.png`；自动化浏览器不发 favicon 请求（Chrome 自动化行为），改由**用户浏览器人工眼验标签页图标通过**（服务日志确认页面与子资源 200） |

## §实施记录

（实施过程中的踩坑、订正）

1. **根因：rcedit 资源写入步骤被跳过**。`app-builder` 把图标 + 版本信息写入 exe 靠 `rcedit`（属 winCodeSign 2.6.0 工具包），此包在本机解压时会创建 macOS 符号链接（`darwin/10.12/lib/*.dylib`），Windows 无此权限 → 报 `Cannot create symbolic link` → 回退临时目录但永不改名为正式缓存 → 每次构建都重下/重解/再失败 → exe 保持原始 `electron.exe`，图标与版本名都没写。修复：从已解压的临时目录 `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\<随机>/` 手工拼出正式缓存 `winCodeSign-2.6.0/`（只拷贝 `rcedit-x64.exe`、`rcedit-ia32.exe`、`windows-*`、`openssl-ia32` 等，跳过 `darwin` 符号链接），`app-builder rcedit` 即可正常运行（EXIT=0，不再下载）。

2. **ICO 格式 bug（已修复）**。首版手工拼的 `build/icon.ico` 每一档 `BITMAPINFOHEADER.biHeight` 写成了 `height`，行序写成自上而下；ICO 规范要求 `biHeight = 2 × height`（XOR + AND 掩码叠放）且自下而上。后果：解码器只读到上半幅，256 档被裁成半架飞机并拉伸，看起来"方向反/被切"。已用 Python PIL 按规范重新生成（biHeight=2×height，底部行优先，32bpp BGRA + 1-bit AND 掩码），PIL 逐档读出尺寸全部正确，`PrivateExtractIcons` 从 exe 提取的 256 档为完整飞机、方向正确。

3. **产物清理**。移出打包范围：`resources/*.bak`、`*.bak.step1`（4 个）→ 工作区 `_icon-backup/`；旧 `resources/icon.png` 按 D6 随提交删除（此前记录为「移至 frontend/_icon-backup/」与事实不符，已订正）；`resources/TestBot_32.png` 按 D7 移至工作区根 `_icon-backup\`。`app.asar` 内 `resources/` 只剩 `FDEStudio.png` / `FDEStudio.rounded.png`。

4. **`package.json` 同步**。`description` → `FDEStudio`、`author` → `Huike`，使安装包 FileDescription / CompanyName 一致。`executableName` 实际已改 `FDEStudio`（spec §5 写的「保持 FlightPlatform」未被采纳，见 spec §9 差异订正 #2）。

5. **「任务栏显示 Electron」根因定性（闭环）**。产物层级三重实测（ICO 头 / exe VersionInfo / PrivateExtractIcons 256px 提取）全部正确 ⇒ 该现象只能来自：(a) Windows shell 图标缓存按 **exe 路径**缓存了旧版（未写资源的）electron.exe 副本的名称与图标——同路径重建不会失效；(b) 截图运行发生在 11-28 重建之前。另：dev 模式（`npm run dev`）任务栏右键头部显示 "Electron" 是 `node_modules` 内 electron.exe 元数据的固有回退行为（AUMID 无开始菜单快捷方式可解析），非缺陷。用户端如需消除原路径残留：清理 `%LOCALAPPDATA%\IconCache.db` + `%LOCALAPPDATA%\Microsoft\Windows\Explorer\iconcache_*.db` 后重启 explorer，或安装 `FDEStudio-1.0.1-setup.exe` 从开始菜单启动（AUMID 正确解析）。

6. **提交**。前端仓库 `8b52b99 feat(build): 更换应用图标为 FDEStudio 并同步显示名`（10 文件：4 改 + 5 新增 + 1 删除）。仓库另有无关未提交改动 `src/renderer/src/App.vue`，按规范未带入本 commit，留待其归属任务处理。

7. **验证层实测补全（2026-11-27）**。静默安装 setup 后：控制面板/开始菜单/AUMID/进程标题全部实测通过，用户任务栏与浏览器 favicon 眼验通过。用户在眼验过程中发现「关于」弹窗 logo 仍是 Electron 原子图标 ⇒ 触发全仓库 Electron 残留审计（共 7 处，4 处登记为 fix-01~04 移交项，见 §未完成/移交项；dev 任务栏行为定性非缺陷）。审计方法：glob `*.ico/*.svg` 资产 + grep `electron.(svg|png|ico)` 与 `飞参判读平台|FlightPlatform`（src 内旧产品名零残留）。

