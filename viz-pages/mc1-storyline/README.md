# MC1 · 危机故事线（Shadow-Ribbon）

一个无后端依赖的单页可视化。直接打开 `index.html` 即可，也可以在当前目录运行：

```shell
python3 -m http.server 8090
```

然后访问 <http://127.0.0.1:8090/>。

## 文件

```text
index.html          页面骨架
styles.css          暗色调查台样式与对读弹窗
app.js              D3/SVG 绘图、布局、交互
data.js             由 build_data.py 生成的数据包，浏览器直接读
build_data.py       数据校验与静态数据构建
vendor/d3.min.js    本地 D3 v7，离线可用
VISUAL-MAPPING.md   数据映射、图形含义、读图路径与证据边界
```

重新生成数据：

```shell
cd /Users/xxc/project/vis/VAST-2026
python3 viz-pages/mc1-storyline/build_data.py
```

## 数据校验结果

`build_data.py` 在写文件前会断言：

- `views.messages_by_id` 中没有 `internal_state`，因此内部状态从
  `events.jsonl` 的 `raw.internal_state` 按事件 ID 补全；
- 912 条消息、86 条带内部状态的消息；
- 309 条 `valid_reply` 全部解析到过去的父消息；
- 174 条 `future_reference` 用 `responding_to_raw` 解析到未来消息；
- 17:25 的法务 `personal_post` 由程序检索得到，时间差为 35 分钟；
- 13 个 `event_markers`、23 个轮次、23 个市场快照点。

MC1 时间没有时区后缀。页面使用纯字符串解析，只做 `YYYY-MM-DD HH:MM`
的分钟运算，不使用浏览器本地时区，也不强制转 UTC。

## 图层

1. Context Strip：23 轮背景带、13 个人工整理标记、按 `price_status`
   区分实心/空心与实线/虚线的迷你股价线。
2. 上走廊：`future_reference` 淡橙色虚线弧。
3. 主故事线：7 个 Agent 的动态聚类彩带、外侧缺席轨道、17:25 越界标注、
   18:00 红色解禁线、影子轨与裂变胶囊。
4. 下走廊：`valid_reply` 低饱和蓝灰细弧，以及底部一行图例/口径说明。

## 交互

- 悬停 Agent 名称或彩带：高亮该 Agent 的完整轨迹、影子轨、缺席段与相关弧线。
- 点击裂变胶囊：打开内部状态 / 公开正文双栏对读卡。
- 点击空白处或按 `Esc` 关闭对读卡。
- 顶部：显示/隐藏回复弧线、全局 / 6/5 危机日切换、重置高亮。

## 合并说明

`app.js` 是一个自包含的 IIFE，只依赖全局 `d3` 和 `window.MC1_STORYLINE`。
迁移到原 React 项目时，可以把 `app.js` 的绘图逻辑放进一个
`useEffect` + `ref` 组件，把 `data.js` 的内容改为接口或静态 JSON 导入；
`styles.css` 可以改为 CSS Module 或直接复用类名。数据字段与
`data.js` 的结构保持一一对应即可。
