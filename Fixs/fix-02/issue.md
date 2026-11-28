# fix-02 任务需求：应用用户数据目录为脚手架默认名 `electron-init`，改名涉及用户数据迁移

立项日期：2026-11-28
过程稿：docs/Fixs/fix-02/
状态：🚧 已立项（issue/spec/tasks 已落地，**专项评估**，待开发）

## 问题现状

| 维度 | 现状 | 证据 |
|---|---|---|
| `package.json` `name` | `electron-init`（脚手架默认名） | `package.json:2` |
| userData 目录 | `app.getPath('userData')` 解析为 `%APPDATA%\electron-init`（Electron 以 `name` 为目录名），实测安装版运行时创建 | task-01.1 实施记录 |
| 应用显示名 | 已改为 `FDEStudio`（task-01.1），与数据目录名脱节 | task-01.1 spec D2 |

影响：登录态、localStorage、会话数据等全部落在一个与应用名无关的陌生目录；后续若直接改 `name`，老用户首启读到空目录（丢登录态/本地配置）。

## 约束与风险

- **不能只改 `name`**：必须配套数据迁移（首启检测旧目录存在则整体搬迁），或明确接受「存量用户数据丢弃」（需用户决策）
- 凭据存储用 keytar（OS 凭据管理器），**不随 userData 目录迁移**，不受影响
- 迁移需覆盖 Windows（NSIS 安装版 + portable？）与 Linux（AppImage）差异
- 须先盘点 userData 目录实际内容（localStorage / IndexedDB / cookies / Session Storage / 缓存），确认哪些值得搬

## 验收标准

- [ ] userData 内容盘点清单落档（哪些数据在目录里、各自价值）
- [ ] 新目录名与迁移策略经用户确认
- [ ] 改名后：全新安装写入新目录；带旧数据的升级安装数据完整迁移
- [ ] `npm run build:win` 打包 + 安装实测通过
- [ ] 人工眼验通过

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2（fix-02 行）
- 来源：`docs/Tasks/task-01.1/tasks.md` §未完成/移交项
