# MC2 全量日志行为生态：数据映射与读图说明

这张图回答两个问题：

1. 18.5 万条 MC2 系统日志，在峰值 3 天和常规 67 天之间，工作负载结构发生了什么变化？
2. 322 条 `actor_id` 为空的无归属记录，最终落在哪个行为族、哪种对象归宿？

它不是“对错校验图”，也不是事件级因果图。四列都是聚合计数。

---

## 一、先看哪里

1. 顶部只保留四个数字：总事件、UTC 日数、实体 + 未归属、Top 3 日占比。
2. 默认激活 **聚焦 322 条未归属**：其他流带降到 0.08，琥珀色路径从时间列一路贯通到对象归宿列。
3. 322 条路径最终都进入：

```text
unattributed → task_dispatch → non_file_event
```

其中峰值 3 天 14 条，常规 67 天 308 条。

4. 切到 **峰值 3 天结构偏移**：峰值路径变为深靛蓝；Col 3 操作节点右侧出现峰日均/常日均迷你条和 `×N` 增长倍数。
5. 点击 Col 3 行为族节点：底部抽屉展开该族下 24 类原始操作的峰值/常规/未归属拆分。
6. 点击 Col 4 红色 `cited_publish`：弹出 3 条显式引用发布记录。

---

## 二、数据来源

```text
data/process/official_data/MC2/events.jsonl
data/process/views/mc2/views.json
data/process/views/mc2/file_tracks.jsonl
```

预处理脚本：

```text
scripts/preprocess_mc2_alluvial.py
```

输出：

```text
src/data/alluvial.json（约 22 KB）
```

### 已校验的规模

| 指标 | 值 |
| --- | ---: |
| 事件 | 185,147 |
| UTC 日期 | 70 |
| 原始操作类型 | 24 |
| 可归属实体 | 147 |
| 无归属记录（`actor_id = null`） | 322 |
| Top 3 UTC 日 | 2046-05-10 / 05-11 / 05-12 |
| Top 3 事件 | 79,745（43.07%） |
| 文件轨迹 | 15,310 |
| 同执行者创建→删除文件 | 15,051 |
| 显式引用来源发布 | 3（27290 / 98591 / 373902） |
| 非空四维路径 | 29 |

---

## 三、四列数据通道

### 1. `temporal_regime`

| 节点 | 规则 | 事件数 |
| --- | --- | ---: |
| `peak_3_days` | 日事件量最高的 3 个 UTC 日期 | 79,745 |
| `normal_67_days` | 其余 67 个 UTC 日期 | 105,402 |

峰值 3 天为 05-10、05-11、05-12，合计 43.07%。

### 2. `actor_tier`

| 节点 | 规则 | 实体数 | 事件数 |
| --- | --- | ---: | ---: |
| `unattributed` | `actor_id` 为空 | 0 | 322 |
| `automated_agents` | agent 类型且事件数 ≥ 100 | 49 | 99,618 |
| `human_actors` | person 类型 | 49 | 82,634 |
| `long_tail_entities` | agent 类型且事件数 < 100 | 49 | 2,573 |

147 个可归属实体全部落入后三层，每层 49 个；`unattributed` 是记录层，不是实体层。

### 3. `action_family`

| 行为族 | 原始操作 | 事件数 |
| --- | --- | ---: |
| `file_io` | `read_file` / `create_file` / `delete_file` / `access_files` / `list_files` | 56,106 |
| `email_comm` | 邮件 5 类 + `give_advice` / `ask_agent` | 62,897 |
| `task_dispatch` | `assign_agent_task` / `queue_subordinate_task` | 35,894 |
| `physical_access` | `check_in` / `check_access` / `enter_room` / `propose_meeting` / `suggest_contacts` | 29,662 |
| `post_receipt` | `post_saidit` / `saidit_post` / `post_flex` / `flex_post` / `saidit_post_check` | 588 |

`give_advice` / `ask_agent` 不是邮件，但为了保持题目要求的 5 族结构，归入“邮件与通讯”；抽屉仍保留原始操作明细。

### 4. `artifact_fate`

| 节点 | 规则 | 事件数 |
| --- | --- | ---: |
| `cited_publish` | `saidit_post` 且 `details.content_source` 存在 | 3 |
| `transient_file` | 同执行者创建→删除、且无读取的文件轨迹 | 30,102 |
| `persistent_file` | 非瞬态文件对象事件 | 21,297 |
| `non_file_event` | 无文件对象事件 | 133,745 |

瞬态文件 15,051 份；留存文件 259 份。3 条 cited publish 的 create/delete 轨迹本身归入持久文件事件，发布记录单独归入 `cited_publish`。

---

## 四、路径与聚合

预处理按四维组合聚合：

```text
(temporal_regime, actor_tier, action_family, artifact_fate)
```

得到 29 条非空路径，覆盖全部 185,147 条事件。每条路径保留：

```json
{
  "count": 127,
  "anomaly": null,
  "raw_action_breakdown": {
    "read_file": 127
  }
}
```

- `anomaly = "unattributed"`：该路径的 actor 是 322 条无归属记录。
- `anomaly = "cited_publish"`：该路径的 fate 是 3 条显式引用发布。
- 其余路径按 `temporal` 着色。

页面只渲染 29 条路径 × 3 段 = 87 段 SVG ribbon。

---

## 五、视觉编码

| 数据 | 视觉 |
| --- | --- |
| `temporal_regime = peak_3_days` | 深靛蓝 `#1E3A8A`，默认 opacity 0.35 |
| `temporal_regime = normal_67_days` | 冷静石板蓝 `#64748B`，默认 opacity 0.25 |
| `unattributed` 路径 | 琥珀橙 `#D97706`，默认 opacity 0.88；1px 白描边 |
| `cited_publish` 路径 | 警示红 `#DC2626`；1px 白描边 |
| 节点 | 白底浅灰柱 `#F8FAFC`，左侧 3px 语义色条 |
| 节点名称 | 只显示名称 + 事件数 |
| 百分比/实体数/文件数 | 收进悬停 Tooltip |
| 路径宽度 | 聚合事件数 |
| 路径内部子带 | 按 `sqrt(count)` 在节点内分配 |

颜色语义严格绑定“时间密度态 + 异常焦点”，不使用彩虹色盘。

---

## 六、最小可见高度保底

`src/utils/alluvialFloorLayout.ts`：

1. 每列节点以 `sqrt(count)` 作为视觉权重；
2. 每个节点至少 `minNodeHeight = 14px`；
3. 二分搜索缩放系数，使节点高度 + 间距刚好填满列高；
4. 路径在节点内部按 `sqrt(count)` 分配子带，节点与 ribbon 高度严格一致。

因此：

- `cited_publish` 3 条 → 14px 节点；
- `unattributed` 322 条 → 约 18px 节点；
- `non_file_event` 133,745 条 → 大节点。

长尾关键节点不会被压成 0 像素。

---

## 七、三种透镜

### A. 全量生态概览

- 峰值/常规按默认透明度显示；
- 异常路径仍保留琥珀/红色；
- 用于看整体结构。

### B. 聚焦 322 条未归属（默认）

- 非异常路径 opacity 0.08；
- `unattributed` 路径琥珀色 0.88；
- 322 条路径从时间列贯通到对象归宿列；
- 快速确认它们全部落在 `task_dispatch → non_file_event`。

### C. 峰值 3 天结构偏移

- 峰值路径 opacity 0.72；
- 常规路径 opacity 0.08；
- Col 3 操作节点右侧显示：
  - 峰日均 vs 常日均迷你条；
  - `×N` 增长倍数 badge。
- 当前增长倍数：
  - 文件读写 ×96.4
  - 邮件与通讯 ×1.0
  - 任务派发 ×17.7
  - 物理门禁 ×24.9
  - 发帖与回执 ×2.0

---

## 八、交互

- **悬停节点**：经过该节点的路径高亮，其余路径压暗；节点填充/描边变色。
- **悬停路径**：该路径加深、描边加粗，其余路径压暗。
- **Tooltip**：事件数、全量占比、当前列/源列/目标列占比、Top 5 原始操作。
- **点击 Col 3 行为族节点**：`ActionBreakdownDrawer` 展示该族全部原始操作，拆分峰值/常规/未归属。
- **点击 Col 4 cited_publish 节点或红色流带**：显示 3 条发布记录卡片。
- **下钻回调**：卡片按钮调用 `onDrillDownToMarey(postId)`，同时派发 `mc2:drilldown-marey` 事件；宿主可设置 `window.onDrillDownToMarey`。

---

## 九、能说明什么、不能说明什么

### 可以说明

- 峰值 3 天的工作负载结构与常规 67 天显著不同；
- 322 条无归属记录全部落在任务派发 → 非文件事件路径；
- 3 条显式引用发布分别指向 HiddenOrca.txt / MellowOtter.txt / SwiftWren.txt；
- 各行为族的峰值/常规日均增长倍数。

### 不能说明

- 四列是聚合计数，不是事件级因果链。
- `unattributed` 只是 `actor_id` 缺失，不推断为外部攻击者或匿名人类。
- `cited_publish` 只说明发布记录显式引用了来源文件，不证明文件正文就是帖子正文。
- 行为族是分析口径；原始 24 类明细在 `raw_action_breakdown` 和抽屉中。
- Top 3 日按 UTC 日期切分，跨日事件不重分配。

---

## 十、文件

```text
scripts/preprocess_mc2_alluvial.py
src/utils/alluvialFloorLayout.ts
src/components/MC2WorkloadAlluvial.tsx
src/components/ActionBreakdownDrawer.tsx
src/data/alluvial.json
src/types/alluvial.ts
src/styles.css
```

运行：

```shell
cd /Users/xxc/project/vis/VAST-2026/viz-pages/mc2-alluvial
npm install
npm run preprocess
npm run dev
```
