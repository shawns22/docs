# fix-01 任务规格：「关于」弹窗公司 logo 从 Electron 图标替换为汇科品牌标

状态：**✅ 已闭环**（2026-11-27）｜ 前端提交 hash：`38372a2` ｜ 用户眼验通过

> 本文档为执行前快照；落地差异见 tasks.md 实施记录。

## 0a 上游依据

- 看板 `TASK-BOARD.md` §4.2 fix-01 行（源自 task-01.1 收尾时的 Electron 残留审计）
- `AboutDialog.vue:42` 原引用 `assets/common/electron.svg`（Electron 原子图标），全仓库唯一引用点
- 用户提供的品牌标源图：`c:\Users\sheng\Pictures\file___media_Photo_2755_IMG_1795677844_2454_IMG_2454 - 副本.png`（实测 145×150 RGBA、无实际透明、白底、蓝(27,69,155)+红(231,39,81)）

## 0b 接手的前置问题

无。本 fix 为 task-01.1 收尾审计登记的 4 个移交项之一，其余 fix-02~04 仍待承接。

## 1. 任务目标

「关于」弹窗顶部「公司logo」不再显示 Electron 原子图标，改为汇科品牌标；显示尺寸 64×64 不变。

**什么算成**：`npm run lint` / `npm run build` 绿；构建产物含新资产；用户打开「帮助 → 关于」眼验通过。
**本任务不碰**：AboutDialog 其他内容（公司名/版本号/更新日志）、其余 fix-02~04、`_icon-backup`。

## 1.3 任务分解

| 流程 | 名称 | 产物 | 验收判据 |
|---|---|---|---|
| F1 | 源图规格分析与规范化 | `assets/common/fdelog.png`（512×512 RGB 白底、logo 等比居中无变形） | 读图核验尺寸/居中/无拉伸 |
| F2 | 引用替换与旧资产清理 | `AboutDialog.vue` src 指向 fdelog.png；`electron.svg` 删除（已确认全仓库仅此一处引用） | grep 零残留 |
| F3 | 验证 | lint/build EXIT=0；`out/renderer/assets/fdelog-*.png` 产出 | EXIT=0 |
| F4 | 人工眼验 | 用户打开「帮助 → 关于」 | 显示品牌标、非 Electron 图标（待用户确认） |

## 2. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 白底 512×512 正方形规范化（等比 92% 居中） | A. 直接用 145×150 原图（CSS 64×64 会拉伸 ~3%）；B. 白转透明底（有白边 halo 风险） | 采用白底正方形：弹窗背景 #fff，白底隐形且零风险 |

## 3. 实施范围

- 新增：`src/renderer/src/assets/common/fdelog.png`
- 修改：`src/renderer/src/components/PopupWindow/AboutDialog.vue`（仅 img src 一行）
- 删除：`src/renderer/src/assets/common/electron.svg`
- 不改：无其他文件

## 4. 验证方案

| # | 命令 | 期望 |
|---|---|---|
| 1 | `npm run lint` | EXIT=0，0 errors |
| 2 | `npm run build` | EXIT=0，`out/renderer/assets/fdelog-*.png` 存在 |
| 3 | 用户眼验「帮助 → 关于」 | logo 为蓝红品牌标 |

## 5. 实测结果

| # | 结果 |
|---|---|
| 1 | EXIT=0（仅存量 prettier 警告） |
| 2 | EXIT=0（36.57s），`fdelog-BM-PDYyX.png` 已产出 |
| 3 | 用户眼验「帮助 → 关于」 | logo 为蓝红品牌标 | ✅ 通过（2026-11-27 用户确认） |
