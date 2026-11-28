# fix-03 任务规格：脚手架默认元数据与死资产清理

状态：**🚧 执行中**（2026-11-28 立项）

## 1. 背景

task-01.1 改名/换图标时发现三处脚手架遗留元数据与死资产（见 issue.md）。

## 2. 现状快照（已核实）

- `package.json:7` `"homepage": "https://electron-vite.org"`
- `electron-builder.yml:109` `maintainer: electronjs.org`（linux 段）
- `src/renderer/src/assets/TestBot.ico`（459KB，零引用）

## 3. 决策点

| ID | 决策点 | 选项 | 待定 |
|---|---|---|---|
| D1 | homepage：A. 删除字段；B. 改为公司主页/文档地址 | — | — |
| D2 | linux.maintainer：A. 改为公司/团队名；B. 删除（若不发 Linux 包则无影响） | — | — |
| D3 | TestBot.ico：直接删除文件并随提交入库 | A. 保留 | 倾向删除（零引用） |

## 4. 实施范围

- `package.json` homepage 字段
- `electron-builder.yml` linux.maintainer
- 删除 `src/renderer/src/assets/TestBot.ico`

## 5. 验收标准

- 全仓库 grep `TestBot` / `electron-vite.org` / `electronjs.org` 零残留（文档除外）
- `npm run lint` / `npm run build` EXIT=0
- 如打包验证方便：asar 清单不含 TestBot.ico

## 6. 不做

- 不动 appId / 显示名 / 图标资产（task-01.1 已定案）
- 不顺手清其他未登记的脚手架痕迹
