# fix-03 任务需求：脚手架默认元数据与死资产清理

立项日期：2026-11-28
过程稿：docs/Fixs/fix-03/
状态：🚧 已立项（issue/spec/tasks 已落地，待开发）

## 问题现状

| # | 死资产 | 现状 | 证据 |
|---|---|---|---|
| 1 | `package.json` `homepage` | `https://electron-vite.org`（脚手架默认） | `package.json:7` |
| 2 | `electron-builder.yml` `linux.maintainer` | `electronjs.org`（脚手架默认） | `electron-builder.yml:109` |
| 3 | `src/renderer/src/assets/TestBot.ico` | 459KB、12 档尺寸旧图标，全仓库零引用，仍被打入 app.asar，白占体积 | 文件存在（已核实） |

## 影响

- 1/2：打包元数据不真实，Linux 包维护者信息指向无关方
- 3：无效体积进安装包；误导后来者以为旧图标仍在用

## 验收标准

- [ ] homepage / maintainer 处理方式经确认（改真实值或删除）
- [ ] TestBot.ico 删除后全仓库 grep 零引用、`npm run build` EXIT=0
- [ ] 打包产物（asar）不再含 TestBot.ico

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2（fix-03 行）
- 来源：`docs/Tasks/task-01.1/tasks.md` §未完成/移交项
