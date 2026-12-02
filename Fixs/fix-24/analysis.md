# fix-24 分析文档：数据列表页列精简与密度优化

> 关联：[issue.md](./issue.md) ｜分析时间：2026-12-01 ｜代码基线：前端 `b0345a8`
> 本文只做分析与设计，**未改任何业务代码**；D1~D7 待拍板后再实施。

## 1. 代码定位

| 关注点 | 位置 |
|---|---|
| 页面 | [TaskFileManagementPage.vue](../../../frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskFileManagementPage.vue)（路由名 `TaskFileManagement`，默认首页） |
| 表格列定义 | 同文件 L190-308（13 个 `el-table-column`） |
| 表格属性 | 同文件 L175-189（`size="default"`、`border`、`row-key="dataId"`） |
| 合并源三列 | L228-279（处理状态 / 任务进度 / 通过情况） |
| 任务类型列 | L220-227；筛选分段 L26-33；选项/文案 L437-443 |
| 统计横幅 | 模板 L140-174；样式 L1197-1289 |
| 任务进度样式 | L1291-1366（含判读中流光动画） |
| 行高来源 | `element-plus/theme-chalk/el-table.css`：`.el-table--default .el-table__cell{padding:8px 0}`、`.el-table .cell{line-height:23px}`、`.el-table--small .el-table__cell{padding:4px 0}` |
| 后端字段 | `TaskFileItem.java`；`TaskFileQueryService.toItem`（L213-235，taskType = 最新任务 creationType 小写） |
| mock | `api/mock/dataFileMock.js`（L83 任务类型模式、L133 飞机号、L137 recordType、L165 任务类型过滤） |

## 2. 行高结论（需求 4）

### 2.1 计算

```
默认行：padding 8 + line-height 23 + padding 8 = 39px
有进度行：padding 8 + (18 + 3 + 16) + padding 8 = 53px
```

- `.progress-cell` 是 `flex-direction: column`，进度条行 18px 与阶段文字 16px 上下堆叠，行高被撑到 53px。
- 这是「表格看起来高、行高不一致」的直接原因，**不是** `size` 一个属性就能解决：即便换 `size="small"`（31px），进度行仍会到 45px。

### 2.2 目标

合并成一列并强制单行后，行高只由单行内容决定：

```
padding 4 + line-height 20 + padding 4 = 28px（目标）
```

- 状态徽标（12px 字 + 上下 2px padding ≈ 20px）正好落在 20px 行盒内。
- 迷你进度条用 4px 高、内联摆放，不再占第二行。
- 表头单独保留稍高（建议 32px），避免表头过于局促。

## 3. 统计横幅高度结论（需求 5 /「图 1」）

### 3.1 计算

```
overview 单元格 = padding 7 + label 16 + gap 5 + 数值 27.6 + (margin 7 + bar 4) + padding 8 ≈ 74.6px
网格行高 = max(overview 74.6, figure 56.7) ≈ 75px
```

### 3.2 目标

改为「标签 + 数值同一行」，数值字号下调，构成条压薄：

```
padding 5 + max(标签 16, 数值 21) + (margin 3 + bar 3) + padding 5 ≈ 37px
```

- overview：`任务总数  2 个任务` 一行；构成条仍横向铺满该格底部（3px 高）。
- 三个 figure：`● 判读成功  1  50%` 一行。
- 预计从 ≈75px 降到 ≈37px（约 −50%）。

## 4. 改动设计

### 4.1 列重构

删除 aircraftNumber 列、「机号」改标题为「飞机号」、三列合一后的列集合：

| 顺序 | 列名 | 字段 | 宽度 | 变化 |
|---|---|---|---|---|
| 1 | 机型 | planeType | 90 | 不变 |
| 2 | 飞机号 | planeCode | 90 | 仅改标题（原「机号」） |
| 3 | 出厂编号 | factoryNumber | 110 | 不变 |
| 4 | 日期 | createTime | 110 | 不变 |
| 5 | 文件名称 | dataName | min 200 | 不变 |
| 6 | 文件大小 | dataSize | 100 | 不变 |
| 7 | 任务类型 | —（占位） | 90 | 内容改预留占位 |
| 8 | 判读情况 | 合并 | **330** | 合并 105+150+190=445 → 330 |
| 9 | 规则详情 | — | 95 | 不变 |
| 10 | 操作 | — | 100 | 不变 |

宽度核算：固定合计 1125 + 文件名称 200 = **1325px**（原 1540px，节省约 215px），更不易出现横向滚动。

### 4.2 合并列「判读情况」设计（需求 2）

单行 flex（`display:flex; align-items:center; gap:8px; white-space:nowrap; overflow:hidden`），按 `judgeStatus` 分支：

| 状态 | 呈现（一行） | 数据来源 |
|---|---|---|
| 未判读 | `● 未判读` | judgeStatus=unjudged |
| 判读中 | `[● 判读中 62%] · 规则判读`（徽标背景按 62% 填充，进度与标签一体） | progress / currentPhase |
| 已判读 | `● 已判读  未通过`（结论词，不带任何数字） | judgeSummary |
| 已判读但无汇总 | `● 已判读  —` | 兜底（现状同款） |

结构草案：

```vue
<el-table-column label="判读情况" prop="judgeStatus" width="260" sortable="custom">
  <template #default="{ row }">
    <div class="judge-cell" :title="judgeCellTitle(row)">
      <span
        class="status-badge"
        :class="[row.judgeStatus, { 'is-progress': row.judgeStatus === 'judging' && row.progress != null }]"
        :style="row.judgeStatus === 'judging' && row.progress != null
          ? { '--judging-progress': progressValue(row.progress) + '%' }
          : null"
      >
        <i></i>{{ statusLabel(row.judgeStatus) }}
        <span v-if="row.judgeStatus === 'judging' && row.progress != null" class="badge-progress">
          {{ progressText(row.progress) }}
        </span>
      </span>
      <span v-if="row.judgeStatus === 'judging'" class="phase-text">{{ getPhase(row.currentPhase) || '—' }}</span>
      <span v-else-if="row.judgeStatus === 'judged'" class="judge-verdict" :class="judgeVerdict(row.judgeSummary).cls">
        {{ judgeVerdict(row.judgeSummary).text }}
      </span>
    </div>
  </template>
</el-table-column>
```

要点：

- 判读中：百分比直接写进「判读中」徽标，徽标背景用 `--judging-progress` + `linear-gradient` 按进度填充，不再单独占一条进度条。
- 已判读：不显示进度，也不显示通过/未通过数字；`judgeVerdict` 按「未通过 > 异常 > 通过」给一个结论词。
- 整格 `title` 拼完整文案，避免窄屏被截断后看不到信息。
- `sortable="custom"` 保留状态排序（`onSortChange` 已把 `judgeStatus` 映射为 `status`，无需改后端）。

### 4.3 「任务类型」接入 record_type（需求 3）

- 数据源：ClickHouse `${database}.DATA_INFO.record_type`，经 `TaskFileClickHouseMapper.selectAllTaskFiles` → `TaskFileRow.recordType` → `TaskFileItem.recordType` 已是现成链路，后端无需改动。
- 前端列改为绑定 `prop="recordType"`，渲染 `display(row.recordType)`（空值显示 `—`），宽 90px + `show-overflow-tooltip`；原样展示，不做中文映射与配色。
- 删除 `TASK_TYPE_OPTIONS` 分段控件（L26-33）、`TASK_TYPE_LABELS` / `taskTypeLabel`、`.type-badge` 样式、`filters.taskType` 与 `buildQuery` 中的 `taskType` 参数。
- 规则详情弹层副标题 `ruleModalSub`（L595-603）里的「手动/自动判读」改为「判读」。
- 后端 `taskType` 字段与查询参数保留不动（兼容与后续启用）。

### 4.4 表格紧凑化（需求 4）

```css
/* 数据行 28px：4 + 20 + 4 */
.task-table :deep(.el-table__body .el-table__cell) { padding: 4px 0; }
.task-table :deep(.el-table__body .cell) { line-height: 20px; }
/* 表头略高，避免拥挤 */
.task-table :deep(.el-table__header .el-table__cell) { padding: 6px 0; }

.judge-cell { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; }
.status-badge { padding: 1px 8px; line-height: 18px; }   /* 原 2px 10px，整体压低 */
.mini-meter { width: 44px; height: 4px; border-radius: 2px; background: #e6edf5; overflow: hidden; }
.mini-meter > i { display: block; height: 100%; background: linear-gradient(90deg,#2563eb,#60a5fa); transition: width .8s ease; }
```

- 删除 `.progress-cell` 的纵向堆叠与 `max-width:160px` 限制（若确认无其他引用后整体移除）。
- 文件名仍保持单行省略（`show-overflow-tooltip` 已开）。

### 4.5 统计横幅单行化（需求 5）

```css
.statistics { grid-template-columns: minmax(200px,1.15fr) repeat(3, minmax(0,1fr)); }
.stat-overview, .stat-figure { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; padding: 5px 14px; }
.stat-label { height: auto; line-height: 18px; }
.stat-value { margin-top: 0; gap: 4px; }
.stat-overview .stat-value strong { font-size: 18px; }
.stat-figure .stat-value strong { font-size: 16px; }
.stat-composition { flex-basis: 100%; height: 3px; margin-top: 3px; }
```

- 四格内容各占一行；overview 的构成条换行到单元格底部（3px），仍然「标签+数值」同一行。
- 预计横幅 ≈37px。

## 5. 影响面

| 层 | 是否改动 | 说明 |
|---|---|---|
| 前端页面 | ✅ 1 个文件 | `TaskFileManagementPage.vue`（模板 + 样式 + 少量脚本常量） |
| 前端 mock | 可选 | `dataFileMock.js` 保留 taskType 字段即可；若删筛选，mock 的 taskType 过滤分支可保留（无调用）或一并清理 |
| 后端 | ❌ | 不改接口/字段/SQL |
| 其他页面 | ❌ | 统计横幅样式为页面 scoped，不会外溢 |

## 6. 风险与对策

| 风险 | 说明 | 对策 |
|---|---|---|
| 合并列在窄窗口溢出 | 330px 内三态内容较长 | `nowrap + overflow hidden` + 整格 `title`；必要时把「通过情况」计数缩写为「12/3/1」 |
| 状态徽标在 20px 行盒内被裁 | 徽标 padding/边框累计高度 | 徽标 `line-height:18px; padding:1px 8px`，实测 28px 行不裁切 |
| 排序丢失 | 合并后原「处理状态」排序入口变化 | 合并列继续 `sortable="custom"` + `prop="judgeStatus"`，后端映射不变 |
| 预留列语义为空 | 长期显示 `—` 可能被误解 | 表头 tooltip 或注释说明「预留」；若选 `recordType` 方案则无此问题 |
| 判读中动画 | 迷你进度条替换 `el-progress` 后动画失效 | 把 `.is-progress-active` 的流光样式迁到 `.mini-meter` |

## 7. 决策结论（2026-12-01 用户确认）

1. **D1** 合并列列名 = **「判读情况」**。
2. **D3** 进度仅判读中显示，并与「判读中」标签一体化；已判读不显示进度；通过情况不带数字，只给「未通过 > 异常 > 通过」结论。
3. **D5** 「任务类型」列 = **保留列、统一显示 `—`**（预留，不接接口）。
4. **D7** 「机号」→「飞机号」= **全页同步改**（表头、筛选标签、树 tooltip、面包屑、规则弹层副标题）。
5. D2 单行呈现 / D4 保留状态排序 / D6 移除任务类型筛选项：按本文推荐方案执行。
