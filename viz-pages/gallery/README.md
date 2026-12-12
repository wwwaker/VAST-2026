# 追踪异常 · 十四图合集

前八张依次展示危机故事线、日志流向、发言排名、部门邮件往来、Agent 沟通网络、活动热力图、运行对照花瓣和差值雷达图。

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

## 09–14 交互视图

打开新图时，服务从官方 MC1、MC2 事件表一次性生成 SVG 和交互数据，按进程缓存。更换数据后请重启服务。浏览器按视图请求 `/api/gallery/signals/{scene}`。点击导航或直接打开 `/?chart=river` 等地址。按 Esc 清除选择。

| 地址参数 | 使用方法 | 数据口径 |
| --- | --- | --- |
| plumes | 点击任一侧的头像或羽片更新底栏 | 全期事件数前五位 Agent。羽长为个人在五人同类操作中的占比。峰值三天按全量事件日计数选取。 |
| river | 选角色、时间段或危机日筛选。点珠子读原文 | MC1 源时间顺序。每点一条消息，分段为稀疏区预留间距。 |
| week | 拖动滑块或在任意小图移动 | 5 月 13–19 日逐小时文件操作数减任务派发数。 |
| terrain | 切换立体、俯视、侧视，移动截面 | 5 月 12 日 02–17 时。中线高度为差额绝对值，颜色区分方向，纵深仅为造型。 |
| rings | 选节点或连线查看数量并锁定关系 | 派发量前 22 位 Agent 的 queue_target_person 关系。人数和计数仅限图中关系。 |
| rain | 切换操作类型，悬停读样本或累计占比 | 去除首尾不完整 UTC 日。密度按组内最高值缩放，分位点抽样展示，累计分布使用全部小时。 |

MC2 以 UTC 统计。操作名含 file 归文件，含 task 归任务，含 post 归发帖，check_in、check_access、enter_room 归签到与门禁，余下归通信与协作。羽谱把文件和任务之外的操作合为其他。

已安装前端依赖并启动 8094 服务后，可设置 CHROME_PATH 为本机 Chrome 可执行文件路径，运行 `node viz-pages/gallery/smoke.mjs` 验证导航与交互。
