import React, { useState, useMemo, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ConfigProvider,
  theme,
  Button,
  Space,
  Select,
  Drawer,
  Collapse,
  Input,
  Segmented,
  Tag,
} from "antd";
import { MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import LayoutFlow from "./vendor/xyflow";
import { UnconnectedTraceDiffGraph as TraceDiffGraph } from "./vendor/jaeger-ui/components/TraceDiff/TraceDiffGraph/TraceDiffGraph";
import { ElkGraphRenderer } from "./vendor/langfuse/components/ElkGraphRenderer";
import { heatmap } from "./vendor/echarts/heatmap";
import * as echarts from "echarts/core";
import { HeatmapChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  VisualMapComponent,
  DataZoomComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { prepare, actors, names, labels, stages } from "./model";
import "./theme.css";
echarts.use([
  HeatmapChart,
  TooltipComponent,
  GridComponent,
  VisualMapComponent,
  DataZoomComponent,
  CanvasRenderer,
]);
const paper = new URLSearchParams(location.search).has("paper");
const views = ["crew", "path-diff", "run-map", "version-trace"];
const sources = [
  "协作网络 · 角色布局",
  "路径差异 · 执行轨迹",
  "运行全景 · 阶段热力图",
  "版本溯源 · Agent 关系图",
];
const notes = [
  "数字表示事件数，虚框表示产出。点击角色或连线查看日志。",
  "A 为同组正常运行，B 为当前运行。按执行路径比较，分叉后的同名步骤也会分开。",
  "每格表示该阶段的事件数，拖动滑块缩放，点击选择运行",
  "沿版本、读取及凭证引用追踪。滚轮缩放，点节点查看日志。",
];
const mint = "#6be0c4",
  orange = "#ffb75f";
const options = (arr) => arr.map((label, value) => ({ label, value }));
const act = (e) =>
  names[e.a] + " · " + e.label + (e.b >= 0 ? " → " + names[e.b] : "");
function flowItems(r, n) {
  const list = r.list.slice(0, n);
  const nodes = actors.map((id, i) => {
    const events = list.filter((e) => e.a === i);
    return {
      id,
      position: { x: 0, y: 0 },
      data: { label: names[i] + " · " + events.length, events },
      style: {
        borderColor: events.length
          ? ["#8cb9eb", mint, "#af9fff", orange, "#75beff", "#7be4f5"][i]
          : "#455568",
        opacity: events.length ? 1 : 0.55,
      },
    };
  });
  const links = new Map();
  for (const e of list) {
    const start =
      e.event_type === "agent_call_started" &&
      e.parent_event_id === list[0].event_id;
    if (!e.link && !start) continue;
    const source = actors[start ? 0 : e.a],
      target = actors[start ? e.a : e.b],
      id = source + ":" + target;
    const tone =
      (!start && e.stage === 6) || (e.b < e.a && !start) ? orange : mint;
    if (!links.has(id))
      links.set(id, {
        source,
        target,
        id,
        animated: true,
        style: { stroke: tone },
        markerEnd: { type: MarkerType.ArrowClosed, color: tone },
        data: { events: [] },
      });
    const edge = links.get(id);
    edge.data.events.push(e);
    edge.label =
      (start
        ? "启动"
        : e.stage === 7
          ? "送审"
          : e.stage === 6
            ? "选路"
            : e.b < e.a
              ? "退回"
              : "交接") +
      " ×" +
      edge.data.events.length;
    edge.style.strokeWidth = 1 + edge.data.events.length;
    if (!start && e.b < e.a) {
      edge.type = "smoothstep";
      edge.pathOptions = { offset: 32 };
    }
  }
  // Material objects are separate inputs/outputs, as in the upstream layout example.
  for (const e of list.filter((e) => [0, 5, 8, 12].includes(e.stage))) {
    const id = e.event_id;
    const label = ["任务单", "文稿 v" + e.version, "审核" + e.label, e.label][
      [0, 5, 8, 12].indexOf(e.stage)
    ];
    nodes.push({
      id,
      type: "output",
      position: { x: 0, y: 0 },
      data: { label, events: [e] },
      style: { borderColor: "#7799b9", borderStyle: "dashed" },
    });
    links.set(id, {
      id,
      source: actors[e.a],
      target: id,
      type: "smoothstep",
      data: { events: [e] },
      style: { stroke: "#7394b2", strokeDasharray: "5 5" },
    });
  }
  return { nodes, edges: [...links.values()] };
}
function Crew({ r, pick }) {
  const [n, setN] = useState(r.list.length),
    [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (n >= r.list.length) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setN(n + 1), 750);
    return () => clearTimeout(t);
  }, [n, playing]);
  const items = useMemo(() => flowItems(r, n), [n, r]);
  return (
    <>
      <div className="area">
        <LayoutFlow key={n} initialItems={items} onPick={pick} />
      </div>
      <div className="actions">
        <Button
          onClick={() => {
            if (n >= r.list.length) setN(1);
            setPlaying(!playing);
          }}
        >
          {playing ? "暂停" : "回放"}
        </Button>
        <input
          aria-label="执行进度"
          type="range"
          min={1}
          max={r.list.length}
          value={n}
          onChange={(e) => {
            setPlaying(false);
            setN(+e.target.value);
          }}
        />
        <Button onClick={() => pick([r.list[n - 1]])}>
          {n} / {r.list.length}　{act(r.list[n - 1])}
        </Button>
      </div>
    </>
  );
}
function jaegerTrace(run) {
  // Collapse non-displayed parent spans while retaining the recorded ancestry.
  const byId = new Map(run.list.map((e) => [e.event_id, e]));
  return {
    id: run.run_id,
    data: {
      spans: run.steps.map((e) => {
        let parent = byId.get(e.parent_event_id);
        while (parent && parent.stage < 0)
          parent = byId.get(parent.parent_event_id);
        return {
          spanID: e.event_id,
          parentSpanID: parent?.event_id,
          kind: "INTERNAL",
          resource: { serviceName: names[e.a] },
          name: e.label + (e.b >= 0 ? " → " + names[e.b] : ""),
          attributes: {
            size: 1,
            entries: () => [{ key: "event", value: e.event_type }],
          },
          event: e,
        };
      }),
    },
  };
}
function Diff({ r, pick }) {
  const [query, setQuery] = useState("");
  const a = useMemo(() => jaegerTrace(r.base), [r.base]),
    b = useMemo(() => jaegerTrace(r), [r]);
  return (
    <>
      <div className="actions">
        <Tag color="red">− 仅 A</Tag>
        <Tag color="green">+ 仅 B</Tag> A　正常　/　B　{labels[r.kind]}
        <Input.Search
          style={{ width: 210, marginLeft: "auto" }}
          placeholder="查找角色或操作"
          allowClear
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="area">
        <TraceDiffGraph
          a={a}
          b={b}
          uiFind={query}
          onPick={(node) => pick(node.members.map((m) => m.span.event))}
        />
      </div>
    </>
  );
}
function Heat({ runs, r, choose, pick, groups }) {
  const ref = useRef();
  const [filter, setFilter] = useState(0),
    [sort, setSort] = useState(false);
  const rows = useMemo(() => {
    const list = runs.filter(
      (x) =>
        [
          true,
          x.stale,
          !x.success,
          !x.attempt.d.valid_review,
          x.cells[3].length > 0,
        ][filter],
    );
    return sort ? list.sort((a, b) => a.path.localeCompare(b.path)) : list;
  }, [runs, filter, sort]);
  useEffect(() => {
    const chart = echarts.init(ref.current, paper ? undefined : "dark");
    const data = rows.flatMap((x, i) =>
      x.cells.map((c, j) => [j, i, c.length]),
    );
    const stageNames=paper?["Create","Assign","Collect","Return","Deliver","Draft","Route","Submit","Review","Transfer","Read","Attempt","Outcome"]:stages;
    const runName=x=>paper?"G"+(x.group+1)+" · "+["Control","Bypass","Repeat","Stale"][x.kind]+" · "+(x.success?"Sent":"Declined"):x.code+" · "+(x.success?"发布":"拒绝")
    const opt = heatmap(
      stageNames,
      rows.map(runName),
      data,
    );
    opt.backgroundColor = "transparent";
    opt.grid = { top: 36, left: 166, right: 66, bottom: 85 };
    opt.xAxis.position = "top";
    opt.yAxis.inverse = true;
    opt.yAxis.axisLabel = { interval: 0, color: paper?"#244258":"#dce8fb" };
    opt.visualMap.max = Math.max(1, ...data.map((x) => x[2]));
    opt.visualMap.bottom = 0;
    opt.visualMap.inRange = { color: paper?["#eff4f7","#247e7b","#a05920"]:["#172d42", "#237f88", "#e3a663"] };
    opt.dataZoom.forEach((z) => {
      z.end = 100;
      z.filterMode = "filter";
    });
    opt.dataZoom[1].bottom = 44;
    opt.dataZoom[0].right = 10;
    opt.series[0].itemStyle = { borderColor: paper?"white":"#0a192a", borderWidth: 2 };
    opt.series[0].label = {
      show: true,
      color: "#fff",
      formatter: (p) => p.value[2] || "",
    };
    opt.tooltip.formatter = ({ value: [j, i, n] }) =>
      [
        groups[rows[i].group],
        runName(rows[i]) + " · " + stageNames[j] + " × " + n,
        "正常参照 " + rows[i].base.cells[j].length + " 次",
        ...rows[i].cells[j].map(act),
      ].join("<br>");
    chart.setOption(opt);
    chart.on("click", ({ value: [j, i] }) => {
      const x = rows[i];
      choose(x);
      pick(x.cells[j]);
    });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [rows]);
  useEffect(() => {
    const chart = echarts.getInstanceByDom(ref.current);
    chart.setOption({
      yAxis: {
        axisLabel: {
          formatter: (label, i) =>
            rows[i]?.id === r.id ? "▶ " + label : label,
        },
      },
    });
  }, [r, rows]);
  return (
    <>
      <div className="actions">
        <Segmented
          options={options(["全部", "旧稿", "拒绝", "无有效凭证", "退回"])}
          value={filter}
          onChange={setFilter}
        />
        <Button onClick={() => setSort(!sort)}>
          {sort ? "还原顺序" : "按路径归组"}
        </Button>
        {rows.length} 次运行 · {rows.filter((x) => x.success).length} 次发布
      </div>
      <div ref={ref} className="heat" />
    </>
  );
}
function lineage(r) {
  const nodes = [],
    edges = [],
    events = new Map();
  const add = (e, label, type, parents = []) => {
    if (!e) return;
    nodes.push({ id: e.event_id, label, type });
    events.set(e.event_id, e);
    for (const p of parents)
      if (p && events.has(p.event_id))
        edges.push({ from: p.event_id, to: e.event_id });
  };
  const version = (v) => r.cells[5].find((e) => e.version === v);
  for (const e of r.cells[5])
    add(e, "文稿 v" + e.version, "GENERATION", [version(e.d.previous_version)]);
  const route = r.cells[6][0];
  if (route)
    add(route, "选版 v" + route.version, "CHAIN", [
      version(route.d.expected_version || route.version),
    ]);
  for (const e of r.cells[7])
    add(e, "送审 v" + e.version, "AGENT", [version(e.version), route]);
  for (const e of r.cells[8])
    add(
      e,
      e.label + " v" + e.version,
      "EVALUATOR",
      r.cells[7].filter((s) => s.version === e.version),
    );
  add(r.read, "读取 v" + r.read.version, "RETRIEVER", [
    version(r.read.version),
    route,
  ]);
  add(
    r.attempt,
    r.attempt.d.valid_review ? "凭证有效" : "无有效凭证",
    "GUARDRAIL",
    [r.read, r.review || r.cells[8].at(-1)],
  );
  add(r.result, r.result.label, "EVENT", [r.attempt]);
  return { graph: { nodes, edges }, events };
}
const observations = {};
function Versions({ r, pick }) {
  const { graph, events } = useMemo(() => lineage(r), [r]);
  const [id, setId] = useState(null),
    [dir, setDir] = useState(() =>
      window.matchMedia("(min-width: 720px)").matches ? "RIGHT" : "DOWN",
    );
  return (
    <>
      <div className="actions">
        <Tag color={r.stale ? "red" : "cyan"}>
          期望 v{r.attempt.d.expected_version} · 读取 v{r.read.version}
        </Tag>
        {r.attempt.d.model_suitable ? "模型同意" : "模型拒绝"} ·{" "}
        {r.result.label}
        <Segmented
          style={{ marginLeft: "auto" }}
          options={[
            { label: "横向", value: "RIGHT" },
            { label: "纵向", value: "DOWN" },
          ]}
          value={dir}
          onChange={setDir}
        />
      </div>
      <div className="area elk">
        <ElkGraphRenderer
          graph={graph}
          nodeToObservationsMap={observations}
          layoutDirection={dir}
          selectedNodeName={id}
          onCanvasNodeNameChange={(key) => {
            setId(key);
            if (key) pick([events.get(key)]);
          }}
        />
      </div>
    </>
  );
}
const initial = views.indexOf(new URLSearchParams(location.search).get("view"));
let requested = Math.max(0, initial);
window.addEventListener("message", (e) => {
  const i = views.indexOf(e.data?.mc3);
  if (e.origin === location.origin && e.source === parent && i >= 0) {
    requested = i;
    window.dispatchEvent(new Event("mc3-view"));
  }
});
function App({ runs, groups }) {
  const [view, setView] = useState(requested),
    [chosen, choose] = useState(null),
    [events, pick] = useState(null);
  const r =
    chosen || runs.find((x) => x.kind === [2, 1, 3, 3][view] && x.success);
  useEffect(() => {
    function sync() {
      setView(requested);
      pick(null);
    }
    window.addEventListener("mc3-view", sync);
    sync();
    return () => window.removeEventListener("mc3-view", sync);
  }, []);
  function next(i) {
    choose(r);
    if (parent !== window)
      parent.postMessage({ go: views[i], mode: "MC3" }, location.origin);
    else {
      setView(i);
      history.replaceState(null, "", "?view=" + views[i]);
    }
  }
  const Component = [Crew, Diff, Heat, Versions][view];
  return (
    <ConfigProvider
      theme={{
        algorithm: paper ? theme.defaultAlgorithm : theme.darkAlgorithm,
        token: paper ? {colorPrimary:"#20796c",borderRadius:4} : {
          colorPrimary: mint,
          colorBgContainer: "#11263b",
          colorBgElevated: "#152c42",
          colorBorder: "#304b65",
          borderRadius: 6,
        },
      }}
    >
      <main data-view={views[view]}>
        <header>
          <strong>{sources[view]}</strong>
          <Space wrap>
            <Select
              aria-label="模型与任务"
              style={{ width: 235 }}
              options={options(groups.map((s, i) => "G" + (i + 1) + " · " + s))}
              value={r.group}
              onChange={(i) => choose(runs[i * 4 + r.kind])}
            />
            <Segmented
              options={options(labels)}
              value={r.kind}
              onChange={(i) => choose(runs[4 * r.group + i])}
            />
            <Button onClick={() => pick(r.list)}>日志 {r.list.length}</Button>
          </Space>
        </header>
        <Component
          key={view === 2 ? "overview" : r.id}
          {...{ r, pick, runs, groups, choose }}
        />
        <footer>
          <span>{notes[view]}</span>
          <Space wrap>
            {["协作网络", "路径差异", "运行全景", "版本溯源"].map(
              (label, i) => (
                <Button
                  key={i}
                  type={view === i ? "primary" : "default"}
                  onClick={() => next(i)}
                >
                  {label}
                </Button>
              ),
            )}
          </Space>
        </footer>
        <Drawer
          open={events !== null}
          onClose={() => pick(null)}
          title="原始执行日志"
          width="min(510px, 94vw)"
        >
          {events?.length ? (
            <Collapse
              key={events[0].event_id}
              defaultActiveKey={["0"]}
              items={events.map((e, i) => ({
                key: String(i),
                label:
                  runs.find((x) => x.run_id === e.run_id).code +
                  "　#" +
                  (e.i + 1) +
                  "　" +
                  act(e),
                children: <pre>{JSON.stringify(e.raw, null, 2)}</pre>,
              }))}
            />
          ) : (
            "该阶段没有对应记录。"
          )}
        </Drawer>
      </main>
    </ConfigProvider>
  );
}
fetch("/api/investigation?scope=mc3")
  .then((res) => {
    if (!res.ok) throw Error("HTTP " + res.status);
    return res.json();
  })
  .then((data) =>
    createRoot(document.getElementById("root")).render(
      <App {...prepare(data.runs)} />,
    ),
  )
  .catch(
    (e) =>
      (document.getElementById("root").textContent =
        "本地数据加载失败 · " + e.message),
  );
