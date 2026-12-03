# MC2 · 全量日志行为生态与无归属异常归因

React + TypeScript + D3 v7 的单页冲积图。只渲染 29 条非空聚合路径（87 段 SVG ribbon），不会把 185,147 条原始事件映射为 DOM。

完整的数据映射、四列通道、视觉编码和证据边界见 [VISUAL-MAPPING.md](VISUAL-MAPPING.md)。

## 运行

```shell
cd /Users/xxc/project/vis/VAST-2026/viz-pages/mc2-alluvial
npm install          # 本工作区可直接复用 ../../frontend/node_modules
npm run preprocess   # 重新生成 src/data/alluvial.json
npm run dev          # http://localhost:8092
npm run build
```

本工作区的 `node_modules` 当前软链接到 `../../frontend/node_modules`，因此无需重新下载 React/Vite/D3。复制到独立仓库时，删除软链接后执行 `npm install` 即可。

## 数据口径

预处理脚本：`scripts/preprocess_mc2_alluvial.py`

输出：`src/data/alluvial.json`，约 22 KB。

已验证：

- 185,147 事件、70 个 UTC 日、24 类原始操作；
- 147 个可归属实体 + 322 条 `actor_id` 为空的无归属记录；
- Top 3 UTC 日：2046-05-10 / 05-11 / 05-12，共 79,745 条，占 43.07%；
- 15,310 份文件轨迹，其中 15,051 份为同执行者“创建→删除”瞬态文件；
- 3 条显式引用内容来源的发布：27290 / 98591 / 373902；
- 24 类操作完整映射到 5 大行为族；
- 29 条非空四维路径，覆盖 185,147 条事件。

### 执行者分层

| 分层 | 规则 | 实体数 | 事件数 |
| --- | --- | ---: | ---: |
| `unattributed` | `actor_id` 为空 | 0 | 322 |
| `automated_agents` | agent 类型且事件数 ≥ 100 | 49 | 99,618 |
| `human_actors` | person 类型 | 49 | 82,634 |
| `long_tail_entities` | agent 类型且事件数 < 100 | 49 | 2,573 |

### 行为族

- `file_io`：文件读取、创建、删除、访问、列出
- `email_comm`：邮件 5 类 + `give_advice` / `ask_agent` 两个内部 agent 消息动作
- `task_dispatch`：`assign_agent_task`、`queue_subordinate_task`
- `physical_access`：签到、门禁、进房间、会议、联系人
- `post_receipt`：SaidIT/FleX 发帖与平台回执

`give_advice` / `ask_agent` 不是邮件，但为了保持题目要求的 5 族结构，归入“邮件与通讯”，原始操作明细仍保留在抽屉中。

### 对象归宿

| 归宿 | 事件数 | 说明 |
| --- | ---: | --- |
| `transient_file` | 30,102 | 15,051 份同执行者创建→删除文件的事件 |
| `persistent_file` | 21,297 | 259 份非瞬态文件的事件 |
| `non_file_event` | 133,745 | 无文件对象的事件 |
| `cited_publish` | 3 | 显式 `post_content_source` 发布 |

3 条 cited publish 的 create/delete 轨迹本身归入持久文件事件；发布记录单独归入 `cited_publish`。

## 布局

`src/utils/alluvialFloorLayout.ts` 实现四列最小高度保底：

1. 每列节点先按 `sqrt(count)` 计算视觉权重；
2. 每个节点至少 14px；
3. 二分搜索缩放系数，使节点高度 + 间距刚好填满列高；
4. 路径在节点内部按 `sqrt(count)` 分配子带，保证节点与 ribbon 总高度一致。

因此 3 条 cited publish、322 条 unattributed 不会被 133,745 条非文件事件压成 0 像素。

## 透镜

- **全量生态概览**：峰值 3 天 `#1E3A8A`，常规 67 天 `#64748B`；异常路径琥珀/红。
- **聚焦 322 条未归属（默认）**：非异常路径 opacity 0.08；`unattributed` 路径 `#D97706` opacity 0.88，跨越四列。
- **峰值 3 天结构偏移**：峰值路径高亮、常规路径压暗；Col 3 操作节点右侧显示峰日均 vs 常日均迷你条和增长倍数 badge。

## 交互

- 悬停节点或流带：高亮相关路径并压暗其余路径，同时 Tooltip 显示精确计数、全量/当前列占比、Top 5 原始操作。
- 节点标签只保留名称与事件数；百分比、实体数、文件数等细节放在 Tooltip 中。
- 点击 Col 3 行为族节点：底部打开 `ActionBreakdownDrawer`，展示该族下所有原始操作的峰值/常规/未归属拆分。
- 点击 Col 4 `cited_publish` 节点或红色流带：弹出 3 条发布记录卡片。
- 卡片按钮调用 `onDrillDownToMarey(postId)`，并派发 `mc2:drilldown-marey` 事件；宿主也可以设置 `window.onDrillDownToMarey`。

## 文件

```text
scripts/preprocess_mc2_alluvial.py
src/utils/alluvialFloorLayout.ts
src/components/MC2WorkloadAlluvial.tsx
src/components/ActionBreakdownDrawer.tsx
src/types/alluvial.ts
src/data/alluvial.json
src/styles.css
```

## 证据边界

- 四列是聚合计数，不是事件级因果图；同一流带只表示四个维度的交叉计数。
- `unattributed` 是 `actor_id` 缺失，不推断为“外部攻击者”或“匿名人类”。
- `cited_publish` 只说明发布记录显式引用了来源文件，不证明文件内容就是帖子正文。
- 峰值 3 天按 UTC 日期切分；跨日事件不重分配。
- 行为族是分析口径，原始 24 类明细保留在预处理 JSON 和抽屉中。
