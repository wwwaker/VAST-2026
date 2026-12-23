# MC2 Q3 · 图 49 历史复发与发布复核

[本地入口](http://127.0.0.1:8094/?chart=recurrence&case=MC2&q=3) · [全图](screenshots/08_q3_full_dashboard.png) · [联动](screenshots/07_linked_selection.png)

## 科研组件

|图表|论文或依据|作者仓库及版本|原始入口|复用代码|修改|官方示例|真实数据|自行重画|
|---|---|---|---|---|---|---|---|---|
|序列编织|Sequence Braiding，Di Bartolomeo 等|[VisDunneRight](https://github.com/VisDunneRight/sequence_braiding/tree/47aa70a9f34fae27aaab8b25deb91f0eb361220f) 47aa70a|index.html 的 new SequenceBraiding|js/SequenceBraiding.js、js/util.js、lib/align_pair_quad.js、lib/pairwise_alignment_dna.js|原文件不改，外部传 options 并叠加交互|[通过](screenshots/01_sequence_braiding_original_demo.png)|[已接入](screenshots/03_sequence_braiding_mc2.png)|否|
|行为交集|UpSet: Visualization of Intersecting Sets，Lex 等，使用 Gratzl 的 UpSet.js 实现|[UpSet.js](https://github.com/upsetjs/upsetjs/tree/22c8c303fe4455b059940510bd4cb06d4211b033)，@upsetjs/bundle 1.11.0|packages/bundle/example/test.html 的 UpSetJS.render|dist/upsetjs.umd.production.min.js，extractSets、generateCombinations、render|官方参数调色、排序与选择回调|[通过](screenshots/02_upset_original_demo.png)|[已接入](screenshots/04_upset_mc2.png)|否|
|Event Flow 备选|作者说明受 LifeFlow 启发|[data-ui](https://github.com/williaster/data-ui/tree/169dd6da1a68299f12d6792e2616e32356ba9395) 0.0.84|packages/demo/examples/06-event-flow/index.jsx|无|无|启动失败|未接入|否|

Sequence Braiding 的 npm 查询返回 404。仓库 dist 构建还打包了 VisConnect 和 D3 5，选用作者首页的四个源码文件，沿用 D3 4.13.0。find_path 调 pairwiseAlignDna，sort_nodes_vertically 使用中位排序及交叉计数，position_links 保留 Catmull–Rom 曲线。检查了 docs/augmentedsb.html 的刷选与额外注释，没有移植其棋局专用统计。Event Flow 的 demo 包没有 storybook 脚本，改用 npm run dev 后缺少 start-storybook。其 React 15/16 和 Aphrodite 1 依赖与项目 React 18 不同，功能亦与主图重叠，未降级主应用。

## 边界与许可

- [vendor](../lab/recurrence/vendor/) 中的原始文件保留作者标识。Sequence Braiding 的 [package.json](../lab/recurrence/vendor/package.json) 声明 ISC，作者 Sara Di Bartolomeo。比对文件保留 Paul Stothard 署名。D3 采用 [BSD-3-Clause](../lab/recurrence/vendor/D3-LICENSE)。Event Flow 为 MIT，未分发其代码。
- [UpSet.js 许可](../lab/recurrence/vendor/UPSET-LICENSE.md) 为 AGPL v3 或商业许可。用于课程的本地版本保留许可证与可读适配源码。对外提供网络服务或分发前应满足相应源码提供和许可要求，商业用途按作者说明处理。
- [generate.py](../lab/recurrence/generate.py) 从官方压缩包提取数据。[analysis.mjs](../lab/recurrence/analysis.mjs) 负责阶段、特征和回放。[view.js](../lab/recurrence/view.js) 调用两个原始入口，新增 D3 时间轴、筛选、分组联动、证据抽屉、复核标注和比率条。组件在单独 iframe 中运行。

## 证据和回放

185,147 个事件中有 108 条 saidit_post。历史标签取同主体发布前一秒的检查与随后两秒内同名前缀说明、文本的成对删除。三案的说明文件派发分别为 HiddenOrca 39 次、MellowOtter 10 次、SwiftWren 186 次。HiddenOrca 缺创建记录。其余两案可观察到创建前一秒读文档，不能据此推定复制。按时间排列的任务保留原始 parties、target_agent 和参数，不推断并行任务之间的因果。

UpSet 以发帖为单位，显示观测特征的互斥组合。公开发布取 saidit_post，Agent 取主体前缀，文件引用取 content_source。同文请求按此前同人、同论坛、同正文匹配 post_saidit。说明派发按同名说明路径匹配，跨角色要求已知且不同的双方，重复直派要求目标为发帖主体且次数大于一。检查、删除和创建均对应原始事件。空心只表示未观测。没有正文真值或完整任务父链，不推断语义异常和多跳因果。

唯一干预位置为 SaidIT 发布入口。仅用 Agent 主体与非空文件引用判断是否送审。统计按时间和样本范围计算，路径每页最多六案。

|模式|送审|异常入选|异常漏选|对照入选|覆盖|对照误报率|
|---|---|---|---|---|---|---|
|[原始](screenshots/05_intervention_before.png)|0/108|0|3|0/105|0%|0%|
|[回放](screenshots/06_intervention_after.png)|3/108|3|0|0/105|100%|0%|

105 条对照没有逐条人工确认。历史入选不等于成功阻止。合法文件型 Agent 发帖也会被选中，非文件异常会漏选。两类边界通过对真实输入更换测试标签检查，不计入历史统计。

## 复现

在本目录运行 npm ci。将表中三个仓库分别克隆到 sequence-braiding、upsetjs、data-ui 并切到对应提交。node demos.mjs 用本地依赖和原示例数据运行两个示例。正式页面使用已随附的 vendor，无需克隆。恢复项目数据后运行 python3 ../lab/recurrence/generate.py 和 node verify.mjs。启动 8094 后运行 node test.mjs。Chrome 测试包含单案、多案、253 条展开事件、缺失、重复、对照、无结果和交集联动。[1280×800](screenshots/dashboard-1280.png)、[1440×900](screenshots/08_q3_full_dashboard.png)、[1920×1080](screenshots/dashboard-1920.png) 均通过。
