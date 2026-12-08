# 追踪异常 · 八图合集

合集依次展示危机故事线、日志流向、发言排名、部门邮件往来、Agent 沟通网络、活动热力图、运行对照花瓣和差值雷达图。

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
