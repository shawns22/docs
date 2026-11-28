# fix-02 任务规格：应用用户数据目录改名 + 数据迁移专项评估

状态：**🚧 执行中**（2026-11-28 立项；本任务性质为**评估先行**，F1 盘点结论出来前不写实施代码）

## 1. 背景

`package.json` `name: electron-init`（脚手架默认名）→ Electron `app.getPath('userData')` = `%APPDATA%\electron-init`。task-01.1 已把显示名改为 FDEStudio，数据目录名与应用名脱节。改名会改变存量用户数据路径，必须先盘点再定迁移策略。

## 2. 现状快照（已核实）

- `package.json:2` `"name": "electron-init"`
- userData 目录内容待盘点（预期含：`Local Storage`、`IndexedDB`、`Cookies`、`Session Storage`、`Cache`、`GPUCache` 等 Chromium 惯例目录）
- 凭据走 keytar（OS 凭据管理器），不在 userData 内
- 后端地址等常量硬编码在代码（`src/main/backend.js` 等），不在 userData 内

## 3. 决策点（F1 盘点后由用户确认）

| ID | 决策点 | 待定 |
|---|---|---|
| D1 | 新目录名（跟随新 `name`；候选：`fdestudio` / `flight-platform` / 保持 electron-init） | — |
| D2 | 存量数据策略：A. 首启自动迁移（检测旧目录→搬迁）；B. 放弃存量（新目录从零开始，旧目录残留）；C. 引导用户手动迁移 | — |
| D3 | 迁移范围：仅 localStorage/IndexedDB 等状态数据，缓存类（Cache/GPUCache）不搬 | — |
| D4 | 迁移失败兜底：搬一半失败/锁文件占用时的回退行为 | — |

## 4. 实施草案（D1~D4 确认后细化）

- `package.json` `name` 改为 D1 结论
- 首启迁移（若 D2 选 A）：主进程 `app.whenReady` 前检测旧目录存在且新目录为空 → 停应用复制（状态数据）→ 标记完成（防重复迁移）
- 迁移逻辑放 `src/main/` 独立模块（如 `userDataMigration.js`），带日志与失败兜底
- dev 态不受影响（dev userData 同样按新 name 落盘，属开发者本机一次性迁移）

## 5. 验收标准

见 issue.md；实施前先交付**盘点报告**（F1）。

## 6. 不做

- 不动 keytar 凭据逻辑
- 不动后端地址三处硬编码
- 不评估 portable 版数据目录差异（Windows portable 若实际使用再补）
