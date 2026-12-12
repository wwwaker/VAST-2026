# VAST-2026 独立可视化页面

这个目录放两个与主应用解耦的单页可视化。它们读取同一份 `data/process/` 数据，但不依赖后端服务；每个页面都可以单独打开、单独演示，也可以后续把组件合并回主应用。

## 十四图合集

[打开合集运行说明](gallery/README.md)。合集位于独立的 8094 端口，包含两张独立原型，并加入发言排名、部门邮件、Agent 沟通网络、活动热力图和两张 CUSTOM 运行对照图，以及贡献羽谱、信息河、七日走势、活动地形、任务双环和雨云分布。

## 页面

| 页面 | 目录 | 回答的问题 | 技术 |
| --- | --- | --- | --- |
| MC1 · 危机故事线（Shadow-Ribbon） | `mc1-storyline/` | 并购消息如何在 18:00 解禁前进入公开渠道？谁在什么时候公开、谁在内部犹豫？ | 原生 HTML/CSS/JS + D3 v7，静态文件 |
| MC2 · 全量日志行为生态（Alluvial） | `mc2-alluvial/` | 18.5 万条系统日志在峰值期和常规期的行为结构如何变化？322 条无归属记录最终流向哪里？ | React 18 + TypeScript + D3 v7 + Vite |

两个页面都采用“聚合后绘图”的方式：不会把 912 条或 185,147 条原始事件逐条映射成 DOM。

## 数据通道总览

```text
data/process/
├─ official_data/MC1/events.jsonl
├─ official_data/MC2/events.jsonl
├─ custom_dataset/…                    （本目录两个页面暂不使用）
└─ views/
   ├─ mc1/views.json
   ├─ mc2/views.json
   └─ mc2/file_tracks.jsonl
```

### MC1 通道

```text
views/mc1/views.json
  messages_by_id / timeline / heatmaps / event_markers / market_by_round / network
        +
official_data/MC1/events.jsonl
  raw.internal_state（补全内部状态）
        ↓
mc1-storyline/build_data.py
  校验 912 条消息、309 valid_reply、174 future_reference、13 个 Curated 标记
        ↓
mc1-storyline/data.js（静态数据包）
        ↓
mc1-storyline/app.js
  D3 四层 SVG：Context Strip / 上走廊 / 主故事线 / 下走廊
```

核心数据通道：

- **时间**：MC1 时间无时区，按原始字符串解析；常规期压缩为 13 个轮次槽位，6/5 按分钟展开。
- **Agent**：7 个 Agent，按切片的消息数、同频道共现、有效回复、收件关系计算对话权重。
- **内部状态**：`reacting` / `rationalizing` / `deliberating`，合并为每条消息一个裂变胶囊。
- **回复/逆时**：`valid_reply` 画下走廊蓝灰弧；`future_reference` 画上走廊橙色虚线；`unresolved_text` / `empty_reference` 只计数不画弧。
- **泄密边界**：17:25 法务公开帖程序化检索，与 18:00 解禁线计算 `-35 min`。

详细说明：[mc1-storyline/VISUAL-MAPPING.md](mc1-storyline/VISUAL-MAPPING.md)

### MC2 通道

```text
views/mc2/views.json
  actor_profiles / overview / activity
        +
official_data/MC2/events.jsonl
  185,147 条事件、actor_id、event_type、file_id、relationships
        +
views/mc2/file_tracks.jsonl
  15,310 个文件轨迹
        ↓
mc2-alluvial/scripts/preprocess_mc2_alluvial.py
  70 天 / 24 类 / 147 实体 / 322 无归属 / Top 3 日 43.07%
  同执行者创建→删除文件 15,051
        ↓
mc2-alluvial/src/data/alluvial.json（约 22 KB）
  4 列节点 + 29 条非空四维路径
        ↓
mc2-alluvial/src/utils/alluvialFloorLayout.ts
  最小 14px 节点保底 + 平方根视觉权重 + 列高归一化
        ↓
mc2-alluvial/src/components/MC2WorkloadAlluvial.tsx
  React + D3 area/curveBumpX 绘制 87 段聚合 ribbon
```

核心数据通道（四列）：

1. **时间密度态**：`peak_3_days`（Top 3 UTC 日）/ `normal_67_days`（其余 67 日）
2. **执行者层级**：`unattributed`（322 条）/ `automated_agents`（49 实体）/ `human_actors`（49 实体）/ `long_tail_entities`（49 实体）
3. **行为族**：`file_io` / `email_comm` / `task_dispatch` / `physical_access` / `post_receipt`
4. **对象归宿**：`cited_publish`（3 条）/ `transient_file`（15,051 文件 / 30,102 事件）/ `persistent_file`（259 文件 / 21,297 事件）/ `non_file_event`（133,745 事件）

每条路径都保留 `raw_action_breakdown`（24 类原始操作明细）。页面只渲染 29 条路径的 87 段 ribbon，不把 185,147 条事件铺成 DOM。

详细说明：[mc2-alluvial/VISUAL-MAPPING.md](mc2-alluvial/VISUAL-MAPPING.md)

## 运行

### MC1

```shell
cd viz-pages/mc1-storyline
python3 -m http.server 8090
# http://127.0.0.1:8090/
```

也可以直接打开 `mc1-storyline/index.html`；D3 已放在本地 `vendor/`，数据在 `data.js`。

重新生成数据：

```shell
cd /Users/xxc/project/vis/VAST-2026
python3 viz-pages/mc1-storyline/build_data.py
```

### MC2

```shell
cd viz-pages/mc2-alluvial
npm install
npm run preprocess
npm run dev
# http://localhost:8092/
```

生产构建：

```shell
npm run build
```

重新生成聚合数据：

```shell
cd /Users/xxc/project/vis/VAST-2026
python3 viz-pages/mc2-alluvial/scripts/preprocess_mc2_alluvial.py
```

## 两个页面的共同口径

- **原始数据只读**：两个页面都不修改 `data/process/`，只读取并生成各自的数据包。
- **聚合后绘图**：MC1 只绘制 7 条 Agent 彩带和 86 个影子胶囊；MC2 只绘制 29 条路径。
- **时间语义**：MC1 无时区，不能转 UTC；MC2 是 UTC，Top 3 日按 UTC 日期切分。
- **人工标注**：MC1 的 13 个事件标记是人工整理；MC2 的 `unattributed` 是 `actor_id` 缺失，不是自动判定为攻击者。
- **派生值**：MC1 的影子轨偏离度、MC2 的路径占比都是分析口径，不是原始日志字段。

## 合并回主应用

- MC1：`app.js` 是自包含 IIFE，可放入 React 的 `useEffect + ref`；`data.js` 可改为接口或 JSON 导入。
- MC2：`MC2WorkloadAlluvial.tsx` 和 `ActionBreakdownDrawer.tsx` 是独立组件，接收 `data` 与 `onDrillDownToMarey`；可直接挂到主应用路由或面板。
- 两个页面的 CSS 都独立命名，不依赖主应用样式。

## 证据边界

这些图用于调查和演示，不是自动结论：

- MC1：影子轨只表示内部文本与公开文本的差异，不代表“说谎”；事件标记是人工整理。
- MC2：四列是聚合计数，不是事件级因果；`unattributed` 只是缺少执行者字段；`cited_publish` 只表示显式引用来源文件，不证明帖子正文来自该文件。
