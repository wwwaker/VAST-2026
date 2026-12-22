# 信息传播溯源 · MC2 #373902

使用仓库现有 React、TypeScript、D3 和 FastAPI。页面以两个文件 ID 拆开发布引用、文件历史和任务排队。实线只画由源字段核对的关系。打开「计算所得」可以在证据列表读相对发布时间。开启「推断」会说明当前案例没有推断边。

## 启动

先按[合集说明](../README.md)准备已有数据、主应用构建和运行环境。仓库根目录执行：

```sh
node viz-pages/gallery/provenance/build.mjs
python -m uvicorn --app-dir viz-pages/gallery server:app --host 127.0.0.1 --port 8094
```

预览 http://127.0.0.1:8094/?chart=provenance 或 http://127.0.0.1:8094/provenance/ 。构建只写入 `build/provenance/`。接口 `GET /api/gallery/provenance` 使用现有 SQLite 的事件、原始记录和明确关系。增加其他锚点之前应独立复核各自的对象和关联口径。

## 验证

```sh
npm --prefix frontend run typecheck
node viz-pages/gallery/provenance/check.mjs
```

浏览器测试使用项目已安装的 puppeteer-core，并默认使用本机 Chrome。可设 `CHROME_PATH`、`VAST_PREVIEW_URL`。结果与 1440×960 截图写入 `build/provenance-review/`。
