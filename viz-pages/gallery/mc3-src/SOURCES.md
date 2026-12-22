# MC3 上游代码与本地适配

| 图 | 实际使用的源码 | 本地改动 |
| --- | --- | --- |
| 36 | [xyflow Layouting](https://github.com/xyflow/xyflow/tree/69efc8e/examples/react/src/examples/Layouting) | 保留 Dagre 布局、React Flow 控件和原示例面板。改用运行记录初始化，移除开发面板和写操作，绑定证据点击，配置画布适配与缩略图。 |
| 37 | [Jaeger UI TraceDiffGraph](https://github.com/jaegertracing/jaeger-ui/tree/69f805a/packages/jaeger-ui/src/components/TraceDiff/TraceDiffGraph) 和 [Plexus](https://github.com/jaegertracing/jaeger-ui/tree/69f805a/packages/plexus) | 保留 DenseTrace、TraceDag.diff、Graphviz Worker、节点和画布。移除远程查询、复制和路由控件，接入本地搜索、事件点击和主题，缩小图间距和嵌入边距。 |
| 38 | [Apache ECharts heatmap.html](https://github.com/apache/echarts/blob/51b1f21/test/heatmap.html) | 提取 main3 的 option。使用正式 ECharts 包渲染，配置阶段和运行轴、色阶、数据缩放、提示和选中行。 |
| 39 | [Langfuse trace-graph-view](https://github.com/langfuse/langfuse/tree/6850606/web/src/features/trace-graph-view) | 保留 ElkGraphRenderer、GraphNode、measureNode 与 elkLayout。用上游的主线程 computeGraphLayout 处理小型本地图，平台按钮和图标由 platform.jsx 适配。 |

各项目的许可和 ECharts NOTICE 位于 vendor 对应子目录。Dify 和 Jaeger 后端作为参考，无代码进入图表。无需运行参考仓库的后端。

## 数据口径

数据取自现有 /api/investigation 的 runs。按模型和任务配对正常运行。图 37 将筛选后的业务事件投影为 span，沿 parent_event_id 向上找到最近的可见祖先。图 38 统计业务阶段，未将所有底层调用重复计入。图 39 结合版本号、控制器选择、读取和审核引用还原关联，未推断未记录的通信。

## 复现

本目录下执行 npm ci 和 npm run build。构建结果写入独立的 ../lab/mc3 目录。运行图集服务后在 gallery 目录执行 node smoke-mc3.mjs。主前端与 MC3 组件独立构建。
