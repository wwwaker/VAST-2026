# 追踪异常 · 三项调查

项目按 MC1 并购泄密、MC2 异常发帖、MC3 协作失效组织。选择问题后可打开“数据映射与结论”。[调查索引](调查索引.md)与网页共用 lab/guide.js 中的分析内容。共 46 张图，沿用原图号，跨题视图使用 case 参数切换数据源。

前八张依次展示危机故事线、日志流向、发言排名、部门邮件往来、Agent 沟通网络、活动热力图、运行对照花瓣和差值雷达图。

## 开始页

[首页](http://127.0.0.1:8094/) 提供 MC1、MC2、MC3 和 [MC3 HTML](http://127.0.0.1:8094/MC3-Submission/AgentScope.html) 四个入口。点击左上角标题返回首页。图集保留最近两个图表页面，较早页面重新打开时会重新初始化。MC3 的实验图只请求 `/api/investigation?scope=mc3`。

## 图集主题

首次打开默认使用英文白色主题。右上角的 English · Light 与深色中文按钮切换图集主题。浏览器记住选择，切换时重新加载当前图，图内临时选择会重置。也可以用 [英文图 17](http://127.0.0.1:8094/?chart=lineage&case=MC1&q=2&style=paper) 或 [中文图 17](http://127.0.0.1:8094/?chart=lineage&case=MC1&q=2&style=classic) 指定模式。英文模式的 Findings 按题列出核心结论和对应图表。

启动服务后在本目录执行 `node smoke-paper.mjs` 检查英文视图和主题切换。用 `ONLY=alluvial,lineage,recurrence` 选择图表子集。离线版 [AgentScope](../../MC3-Submission/AgentScope.html) 单独记忆深浅色设置，构建与验证步骤见 [MC3 说明](mc3-src/agentscope/README.md)。

## 本地运行

从仓库根目录运行。已有主数据库和匹配的数据快照时，可以跳过恢复和导入。

```sh
python -m pip install -r backend/requirements.txt
python tools/data_bundle.py restore
(cd backend && python -m app.ingest.cli --all --fresh)
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn --app-dir viz-pages/gallery server:app --host 127.0.0.1 --port 8094
```

浏览器打开 <http://127.0.0.1:8094/>。详情见[项目安装说明](../../README.md#安装与启动)。MC2 冲积图使用仓库已提交的静态构建。橙色流程和发布节点保留原交互，发布记录可打开随合集提供的三案例铁路图。

## 两种运行对照

花瓣以瓣长表示同一指标的数值，实色是变体，虚线是正常运行。差值雷达以虚线圈为零，圈外为增加，圈内为减少。每轴分别按所有配对的最大绝对差确定尺度。点击任意小图可核对两次运行的精确原值。两张矩阵共享比较情形，数据来自仓库的 CUSTOM 快照。

## 09、10、12–14 交互视图

打开图 09、10、12–14 时，服务从官方 MC1、MC2 事件表一次性生成 SVG 和交互数据，按进程缓存。更换数据后请重启服务。浏览器按视图请求 `/api/gallery/signals/{scene}`。点击导航或直接打开 `/?chart=river` 等地址。按 Esc 清除选择。

| 地址参数 | 使用方法 | 数据口径 |
| --- | --- | --- |
| plumes | 点击任一侧的头像或羽片更新底栏 | 全期事件数前五位 Agent。羽长为个人在五人同类操作中的占比。峰值三天按全量事件日计数选取。 |
| river | 选角色、时间段或危机日筛选。点珠子读原文 | MC1 源时间顺序。每点一条消息，分段为稀疏区预留间距。 |
| terrain | 切换立体、俯视、侧视，移动截面 | 5 月 12 日 02–17 时。中线高度为差额绝对值，颜色区分方向，纵深仅为造型。 |
| rings | 选节点或连线查看数量并锁定关系 | 派发量前 22 位 Agent 的 queue_target_person 关系。人数和计数仅限图中关系。 |
| rain | 切换操作类型，悬停读样本或累计占比 | 去除首尾不完整 UTC 日。密度按组内最高值缩放，分位点抽样展示，累计分布使用全部小时。 |

MC2 以 UTC 统计。操作名含 file 归文件，含 task 归任务，含 post 归发帖，check_in、check_access、enter_room 归签到与门禁，余下归通信与协作。羽谱把文件和任务之外的操作合为其他。

已安装前端依赖并启动 8094 服务后，可设置 CHROME_PATH 为本机 Chrome 可执行文件路径，运行 `node viz-pages/gallery/smoke.mjs` 验证导航与交互。

## 16–22 调查视图

图 17 直接打开词图，图 18 直接打开回复弧线。见[设计说明与验证方法](DESIGN.md)。从 [异常矩阵](http://127.0.0.1:8094/?chart=matrix) 进入，使用下方按钮切换关联视图。

## 25–29 专题图

图 27 直接打开发帖案例的派发详情。见[调查案例与读图说明](CASES.md)。

## 43–48 专题审计图

图 43–45 对齐 MC2 的三条明确引用发帖记录、回放候选复核规则，并展示发布入口的人工复核建议。图 46–48 汇总 CUSTOM 实验样本中的偏差频数、审核/版本/发布组合和单次运行证据链。所有图表均可点开原始事件字段。样本频数与历史规则命中用于回顾性检查，不代表生产概率或真实拦截效果。

## MC1 参考答卷

MC1 图 31–35 复用本仓库 Mc1Workspace 的事件流、热力图和沟通网络，按题目预设筛选，使用本地 MC1 数据接口。各题「数据映射与结论」里的参考链接另行显示 [UniKonstanz-Ilgaz-MC1](https://github.com/keremilgaz/VAST_Challenge_2026/tree/8a509c3f14d44fb6df190b707ef98f7b069a6ee3/submission) 的原答卷、配图及中文阅读摘要。页面中的原图为静态截图，可点击放大。另两个团队的链接指向 IEEE VIS 项目摘要。

本地查看时，在本目录执行以下命令。参数指向独立克隆的参考仓库根目录。

```sh
python3 import-mc1-reference.py ../../../MC1-references/UniKonstanz
```

导入器只提取三题正文和六幅图。生成的 lab/references/local/ 已排除在 Git 外，缺少本地材料时页面提供原答卷链接。对外部署时请排除此目录。

## MC3 上游交互组件

图 36–39 分别接入 React Flow、Jaeger UI、ECharts、Langfuse。共享一份选中的运行记录。[源码、版本、数据映射与构建方法](mc3-src/SOURCES.md)。

## MC2 第三问主图

[图 49](http://127.0.0.1:8094/?chart=recurrence&case=MC2&q=3) 联动时间轴、Sequence Braiding、UpSet.js 和发布回放。见[复用记录与测试](research-viz/REUSE_REPORT.md)。
