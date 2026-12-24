const $ = (s) => document.querySelector(s),
  main = $("main"),
  bar = $("section"),
  tip = $("#tip"),
  drawer = $("aside"),
  foot = $("footer");
const id = new URLSearchParams(location.search).get("v"),
  views =
    "align lineage arcs metro matrix conflict pulse migration embargo relay gate system agent-network roles river case-alignment rule-replay gate-design run-frequency decision-evidence run-evidence".split(
      " ",
    ),
  titles =
    "路径对齐 信息演化 异常传播 行为轨迹 异常矩阵 决策冲突 异常脉冲 行为迁移 禁令决策 任务接力 发布干预 协作架构 Agent回复 发言排名 信息河 三案过程对齐 规则回放 发布复核点 偏差样本频数 审核版本结果 运行证据链".split(
      " ",
    );
const C = "#38d6be",
  B = "#56b4f8",
  Y = "#f6b94f",
  R = "#f26474",
  V = "#a78bfa",
  M = "#94aac5",
  W = "#e2eaf5",
  G = "#26394f",
  D = "#101d30";
const roles = ["normal", "bypass_review", "stale_version", "repeated_handoff"],
  labels = ["正常", "绕过审核", "读取旧稿", "重复交接"],
  colors = [C, R, Y, V],
  metrics = ["文件", "任务", "通信", "发布", "其他"];
const name = (r) => labels[roles.indexOf(r.scenario)],
  key = (r) => r.model + " · " + r.fixture.split("/").pop().replace(".md", ""),
  role = (e) => e.actor_id?.split(":").pop() || "—",
  clock = (e) => e.timestamp.slice(11, 19);
let data,
  runs,
  groups,
  rows,
  r,
  S = {},
  svg,
  timer,
  stack = [],
  layer,
  height,
  agentNames;
document.documentElement.classList.toggle(
  "network-view",
  id === "agent-network",
);
let context = new URLSearchParams(location.search).get("case");
function contextualize(state) {
  if (!context) return state;
  if (id === "lineage") state.files = context === "MC2";
  return state;
}
function docState() {
  try {
    const state = JSON.parse(sessionStorage.getItem("labState"));
    if (state && typeof state === "object" && !Array.isArray(state))
      return state;
  } catch {}
  return {};
}
function store() {
  try {
    sessionStorage.setItem("labState", JSON.stringify(S));
  } catch {
    /* storage disabled */
  }
}
function checkpoint() {
  stack.push({ state: { ...S }, lens, anchorKey });
}
function set(obj, save = true) {
  if (save) checkpoint();
  Object.assign(S, obj);
  if (
    context &&
    parent !== window &&
    id === "lineage" &&
    Object.hasOwn(obj, "files")
  ) {
    const mode = S.files ? "MC2" : "MC1";
    if (mode !== context) {
      store();
      parent.postMessage({ go: id, mode }, location.origin);
      return;
    }
  }
  store();
  render();
}
function go(v) {
  if (v === "lineage" && id === "arcs") S.files = false;
  if (v === "arcs" && id === "lineage") {
    S.thread = S.chain ?? featured(chains());
    S.arcRange = null;
  }
  store();
  if (parent === window) location.search = "?v=" + v;
  else parent.postMessage({ go: v }, location.origin);
}
function btn(text, fn, target = bar, on = false) {
  const el = document.createElement("button");
  el.textContent = text;
  el.onclick = fn;
  el.classList.toggle("on", on);
  target.append(el);
  return el;
}
function menu(k, items, value, fn) {
  let el = document.createElement("select");
  el.title = k;
  el.setAttribute("aria-label", k);
  items.forEach((item, i) => el.add(new Option(item, i)));
  el.value = value;
  el.onchange = () => fn(+el.value);
  bar.append(el);
  return el;
}
function range(k, n, min, max, fn) {
  let a = document.createElement("input");
  a.type = "range";
  a.min = min;
  a.max = max;
  a.value = n;
  a.style.width = "95px";
  a.title = k;
  bar.append(k, a);
  a.oninput = () => fn(+a.value);
}
function info(msg, ...links) {
  foot.replaceChildren();
  links.filter((v) => views.includes(v)).forEach((v) =>
    btn(titles[views.indexOf(v)] + " ↗", () => go(v), foot),
  );
}
function details(title, obj, ...links) {
  tip.hidden = true;
  drawer.hidden = false;
  $("h3").textContent = title;
  $("pre").textContent =
    typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
  drawer.querySelector(".facts")?.remove();
  drawer.querySelector("details").open = false;
  const facts = document.createElement("dl");
  facts.className = "facts";
  function field(k, v) {
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = k;
    dd.textContent = v;
    facts.append(dt, dd);
  }
  for (const [k, v] of Object.entries(obj || {})) {
    if (
      !Array.isArray(obj) &&
      v != null &&
      typeof v !== "object" &&
      facts.children.length < 18
    )
      field(
        {
          event_type: "操作",
          timestamp: "记录时间",
          actor_id: "执行者",
          target_id: "对象",
          version: "版本",
          event_id: "事件",
          body: "正文",
          role: "角色",
          t: "时间",
        }[k] || k,
        v,
      );
  }
  if (facts.children.length) $("pre").parentNode.before(facts);
  else drawer.querySelector("details").open = true;
  $("nav").replaceChildren();
  links.forEach((v) =>
    btn(titles[views.indexOf(v)] + " ↗", () => go(v), $("nav")),
  );
  drawer.scrollTop = 0;
}
function hint(e, msg) {
  tip.hidden = false;
  tip.textContent = msg;
  tip.style.left =
    Math.max(0, Math.min(innerWidth - tip.offsetWidth - 5, e.clientX + 14)) +
    "px";
  tip.style.top =
    Math.max(0, Math.min(innerHeight - tip.offsetHeight - 6, e.clientY + 14)) +
    "px";
}
function hit(el, msg, fn) {
  return el
    .classed("hit", true)
    .on("pointermove.tip", (e) => hint(e, msg))
    .on("pointerleave.tip", () => (tip.hidden = true))
    .on("click", (e) => {
      e.stopPropagation();
      fn?.(e);
    });
}
function add(tag, attrs = {}, p = layer) {
  const el = p.append(tag);
  for (const k in attrs) el.attr(k, attrs[k]);
  return el;
}
function text(x, y, s, c = W, z = 15, a = "start", p = layer) {
  return add(
    "text",
    {
      x,
      y,
      fill: c,
      "font-size": z,
      "text-anchor": a,
      "font-family": "system-ui,PingFang SC,sans-serif",
    },
    p,
  ).text(s);
}
const mid = (x, y, s, c, z) => text(x, y, s, c, z, "middle"),
  box = (x, y, width, h, fill = D, rx = 6, stroke = "none") =>
    add("rect", { x, y, width, height: h, rx, fill, stroke }),
  dot = (cx, cy, r, fill, stroke = "none", w = 1) =>
    add("circle", { cx, cy, r, fill, stroke, "stroke-width": w });
const path = (d, c, w = 1, dash = "", fill = "none") =>
    add("path", {
      d,
      stroke: c,
      "stroke-width": w,
      "stroke-dasharray": dash,
      fill,
    }),
  line = (x, y, u, v, c = G, w = 1, dash) =>
    path("M" + x + "," + y + "L" + u + "," + v, c, w, dash),
  link = (x, y, u, v) =>
    "M" +
    x +
    "," +
    y +
    "C" +
    (x + u) / 2 +
    "," +
    y +
    " " +
    (x + u) / 2 +
    "," +
    v +
    " " +
    u +
    "," +
    v;
function group(fn) {
  let old = layer,
    g = add("g");
  layer = g;
  fn();
  layer = old;
  return g;
}
// D3 arc-diagram focus pattern: keep the incident path and its endpoints in view.
function focusSet(el, family, keys) {
  const node =
    ["network", "reply"].includes(family) && el.node().tagName !== "path";
  el.classed(family, true).datum({ keys, node });
  return el
    .on("pointerenter.focus", () => {
      svg
        .selectAll("." + family)
        .classed("muted", (d) =>
          d.node
            ? !keys.includes(d.keys[0])
            : !d.keys.some((k) => (node ? k === keys[0] : keys.includes(k))),
        );
    })
    .on("pointerleave.focus", () =>
      svg.selectAll("." + family).classed("muted", false),
    );
}
function wash(c, vertical = false) {
  const key = "ink" + c.slice(1) + (vertical ? "v" : "h");
  if (svg.select("#" + key).empty()) {
    const g = svg
      .select("defs")
      .append("linearGradient")
      .attr("id", key)
      .attr("x2", vertical ? 0 : 1)
      .attr("y2", vertical ? 1 : 0);
    [0, 1].forEach((i) =>
      g
        .append("stop")
        .attr("offset", i)
        .attr("stop-color", c)
        .attr("stop-opacity", i ? 0.025 : 0.48),
    );
  }
  return "url(#" + key + ")";
}
function bot(x, y, c, size = 1) {
  group(() => {
    dot(0, 0, 22, D, c, 1.3);
    box(-13, -8, 26, 17, c + "26", 7, c);
    line(0, -9, 0, -13, c, 1.6);
    dot(0, -14, 2, c);
    for (const a of [-5, 5]) line(a, -3, a, 3, c, 3);
  }).attr("transform", "translate(" + x + "," + y + ") scale(" + size + ")");
}
function canvas(h = 650, w = 1500) {
  height = h;
  main.replaceChildren();
  svg = d3
    .select(main)
    .append("svg")
    .attr("viewBox", "0 0 " + w + " " + h)
    .attr("xmlns", "http://www.w3.org/2000/svg")
    .style("min-width", w > 1500 ? w + "px" : "980px");
  layer = svg;
  svg.html(
    '<defs><pattern id="stripe" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#f6b94f" stroke-width="2"/></pattern><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#83c7d7"/></marker></defs>',
  );
  box(0, 0, w, h, "#091626", 0);
  svg
    .select("defs")
    .select("#arrow")
    .attr("markerUnits", "userSpaceOnUse")
    .attr("markerWidth", 10)
    .attr("markerHeight", 10);
  svg.attr("role", "group").attr("aria-label", titles[views.indexOf(id)]);
}
function runControls(all = true) {
  menu("模型与任务", groups, S.g || 0, (g) =>
    set({ g, focus: null, bounds: null }),
  );
  if (all)
    menu("运行", rows.map(name), rows.indexOf(r), (i) =>
      set({ i, focus: null }),
    );
}
function render() {
  clearInterval(timer);
  timer = null;
  tip.hidden = drawer.hidden = true;
  bar.replaceChildren();
  foot.replaceChildren();
  rows = runs
    .filter((e) => key(e) === groups[S.g || 0])
    .sort((a, b) => roles.indexOf(a.scenario) - roles.indexOf(b.scenario));
  r = rows[S.i ?? 1];
  $("b").textContent =
    {
      matrix: "MC2 · UTC",
      pulse: "MC2 · UTC",
      arcs: "MC1",
      lineage: "MC1 / MC2",
      migration: "MC1",
      embargo: "MC1",
      "agent-network": "MC1",
      relay: "MC2 · UTC",
      gate: "MC2 · UTC",
      "case-alignment": "MC2 · UTC",
      "rule-replay": "MC2 · UTC",
      "gate-design": "MC2 · UTC",
      system: "CUSTOM",
      "run-frequency": "CUSTOM",
      "decision-evidence": "CUSTOM",
      "run-evidence": "CUSTOM",
    }[id] || "CUSTOM";
  try {
    if (!views.includes(id)) {
      main.textContent = "此图已下线，请返回图表目录。";
      return;
    }
    if (drawAtlas()) return;
    ({
      matrix,
      pulse,
      align,
      lineage,
      metro,
      conflict,
      arcs,
      migration,
      embargo,
      "agent-network": agentNetwork,
      relay,
      gate,
      system,
      "case-alignment": caseAlignment,
      "rule-replay": ruleReplay,
      "gate-design": gateDesign,
      "run-frequency": runFrequency,
      "decision-evidence": decisionEvidence,
      "run-evidence": runEvidence,
    })[id]();
  } catch (e) {
    main.textContent = "无法绘制该选择 · " + e.message;
    console.error(e);
  }
}
$("button#reset").onclick = () => {
  checkpoint();
  lens = "overview";
  anchorKey = null;
  S = contextualize({});
  store();
  render();
};
$("#undo").onclick = () => {
  if (stack.length) {
    const previous = stack.pop();
    lens = previous.lens;
    anchorKey = previous.anchorKey;
    S = contextualize(previous.state);
    store();
    render();
  } else history.back();
};
$("#close").onclick = () => (drawer.hidden = true);
onkeydown = (e) => {
  if (e.key === "Escape") drawer.hidden = true;
};
$("#save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg.node())], {
      type: "image/svg+xml",
    }),
  );
  a.download = id + ".svg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
addEventListener("message", (e) => {
  if (e.origin === location.origin && e.data?.refresh) {
    context = e.data.mode || null;
    if (!data) return loadInvestigation();
    S = contextualize(docState());
    render();
  }
});
const fmt = (x) => x.toFixed(1),
  stamp = (day, h) => day + "T" + String(h).padStart(2, "0");
function series(a, step = 24) {
  const result = [];
  for (const day of data.dates.slice(1, -1))
    for (let h = 0; h < 24; h += step) {
      const v = [0, 0, 0, 0, 0];
      for (let i = h; i < h + step; i++)
        data.hours[a][stamp(day, i)]?.forEach((n, k) => (v[k] += n));
      result.push({ start: stamp(day, h), end: stamp(day, h + step - 1), v });
    }
  return result;
}
function scores(a, step = 24) {
  let q = series(a, step);
  q.forEach((e, i) => {
    let base = q.slice(Math.max(0, i - (S.window || 14)), i);
    e.z = e.v.map((v, k) => {
      const vals = base.map((b) => b.v[k]),
        med = d3.median(vals);
      return vals.length < 5
        ? null
        : (v - med) /
            Math.max(1, 1.4826 * d3.median(vals, (x) => Math.abs(x - med)));
    });
    e.score = d3.mean(e.z, (x) => (x == null ? undefined : Math.abs(x)));
    e.n = base.length;
  });
  return q;
}
async function logs(a, e, k) {
  Object.assign(S, { agent: a, date: e.start.slice(0, 10), span: null });
  store();
  const response = await fetch(
    "/api/investigation/sample?" +
      new URLSearchParams({ actor: a, start: e.start, end: e.end, column: k }),
  );
  details(
    a + " · " + e.start + " UTC",
    {
      指标: metrics[k] || "全部",
      事件数: e.v[k] ?? d3.sum(e.v),
      历史桶: e.n,
      稳健偏差: e.z,
      样例上限20: await response.json(),
    },
    "pulse",
    "matrix",
  );
}
function threshold() {
  menu(
    "阈值",
    [2, 3, 4, 6].map((x) => "阈值 " + x),
    [2, 3, 4, 6].indexOf(S.limit || 3),
    (i) => set({ limit: [2, 3, 4, 6][i] }),
  );
}
function matrix() {
  const dates = data.dates.slice(1, -1),
    di = Math.max(0, dates.indexOf(S.date || "2046-05-17")),
    lim = S.limit || 3;
  menu("日期", dates, di, (i) => set({ date: dates[i] }));
  threshold();
  menu("排序", ["综合评分", ...metrics, "名称"], S.sort || 0, (sort) =>
    set({ sort }),
  );
  btn("框选", () => set({ multi: !S.multi }), bar, S.multi);
  btn(S.raw ? "显示偏差" : "显示原值", () => set({ raw: !S.raw }));
  canvas(690);
  let agents = agentNames.map((a) => {
    let q = scores(a);
    return { a, q, e: q[di] };
  });
  agents.sort((a, b) =>
    S.sort === 6
      ? a.a.localeCompare(b.a)
      : S.sort
        ? Math.abs(b.e.z[S.sort - 1]) - Math.abs(a.e.z[S.sort - 1])
        : b.e.score - a.e.score,
  );
  const page =
    S.page ??
    Math.max(
      0,
      Math.min(2, Math.floor(agents.findIndex((o) => o.a === S.agent) / 16)),
    );
  menu("分页", ["01–16", "17–32", "33–49"], page, (page) => set({ page }));
  text(38, 50, "Agent    /    49", M, 17);
  metrics.forEach((t, k) => {
    let x = 330 + k * 156,
      n = agents.filter((o) => Math.abs(o.e.z[k]) >= lim).length;
    hit(
      group(() => {
        box(x - 72, 8, 145, 49, D);
        mid(x, 31, t + "   " + n, W, 16);
        box(x - 57, 41, (114 * n) / 49, 4, Y);
      }),
      "超阈值智能体数 · 点击排序",
      () => set({ sort: k + 1 }),
    );
  });
  text(1050, 35, "平均 |Z|", M);
  text(1230, 35, "68 日趋势 · log", M);
  agents
    .slice(page * 16, page === 2 ? 49 : (page + 1) * 16)
    .forEach(({ a, q, e }, i) => {
      const y = 67 + i * 36;
      box(26, y, 1440, 33, a === S.agent ? "#204762" : i % 2 ? D : "#112236");
      bot(48, y + 16, a === S.agent ? Y : C, 0.55);
      text(69, y + 21, a.replace("_", " "), W, 15);
      e.v.forEach((v, k) => {
        let z = e.z[k],
          x = 258 + k * 156,
          c =
            z == null
              ? M
              : Math.abs(z) < lim
                ? "#7194aa"
                : z < 0
                  ? B
                  : Math.abs(z) >= lim * 2
                    ? R
                    : Y;
        const cell = hit(
          group(() => {
            box(x, y + 1, 145, 31, z == null ? "url(#stripe)" : "#0d1d2e", 3);
            const size =
              70 * Math.min(1, Math.asinh(Math.abs(z) / lim) / Math.asinh(4));
            box(x + 72 - (z < 0 ? size : 0), y + 3, size, 27, c + "66", 2);
            line(x + 72, y + 2, x + 72, y + 30, "#96b3c150");
            if (Math.abs(z) >= lim) box(x + (z < 0 ? 0 : 142), y + 4, 3, 24, c);
            mid(
              x + 72,
              y + 22,
              z == null
                ? "—"
                : (z > 0 ? "▲ " : z < 0 ? "▼ " : "") + (S.raw ? v : fmt(z)),
              W,
              14,
            );
          }),
          a +
            " · " +
            metrics[k] +
            " " +
            v +
            " 条\n历史样本 " +
            e.n +
            " 天 · Z " +
            (z ?? "不足"),
          () => logs(a, e, k),
        );
        cell
          .on("pointerenter", () =>
            svg.selectAll("[data-cell]").attr("opacity", function () {
              return this.dataset.cell.split(",")[0] == i ||
                this.dataset.cell.split(",")[1] == k
                ? 1
                : 0.38;
            }),
          )
          .on("pointerleave", () =>
            svg.selectAll("[data-cell]").attr("opacity", 1),
          )
          .attr("data-cell", [i, k]);
      });
      text(1050, y + 22, e.score == null ? "—" : fmt(e.score), W);
      box(
        1115,
        y + 11,
        Math.min(100, Math.log1p(e.score || 0) * 14),
        9,
        e.score >= lim ? R : C,
      );
      const max = d3.max(q, (b) => Math.log1p(b.score || 0)) || 1;
      path(
        d3
          .line()
          .defined((b) => b.score != null)
          .x((b, j) => 1230 + j * 3.25)
          .y((b) => y + 28 - (24 * Math.log1p(b.score)) / max)(q),
        C,
        1.6,
      );
      line(1230 + di * 3.25, y, 1230 + di * 3.25, y + 31, Y);
    });
  if (S.multi)
    add("g").call(
      d3
        .brush()
        .extent([
          [257, 66],
          [1028, 680],
        ])
        .on("end", (e) => {
          if (!e.selection) return;
          const [[x, y], [u, v]] = e.selection;
          const chosen = agents
            .slice(page * 16, page === 2 ? 49 : (page + 1) * 16)
            .filter((o, i) => y <= 98 + i * 36 && v >= 67 + i * 36);
          const cols = metrics
            .map((t, k) => k)
            .filter((k) => x <= 403 + k * 156 && u >= 258 + k * 156);
          details(
            "框选 · " + dates[di],
            chosen.map(({ a, e }) => [
              a,
              cols.map((k) => [metrics[k], e.v[k], e.z[k]]),
            ]),
          );
          chosen.forEach(({ a }) =>
            btn(
              a,
              () => {
                S.agent = a;
                S.date = dates[di];
                S.span = null;
                go("pulse");
              },
              $("nav"),
            ),
          );
        }),
    );
  info(
    "左降右升 · 条长按 asinh 压缩，4 倍阈值封顶。前 " +
      (S.window || 14) +
      " 日中位数与 MAD。斜纹为不足 5 天，列顶为超阈人数。",
    "pulse",
  );
}
const actions = {
  task_created: "建单",
  task_handoff: "交接",
  file_read: "读取",
  file_write: "写入",
  version_updated: "版本",
  submit_review: "送审",
  review_decision: "审核",
  workflow_route: "路由",
  publish_attempt: "发布",
  publish_result: "结果",
  run_started: "开始",
  run_finished: "结束",
  agent_message: "消息",
  agent_call_started: "调用",
  agent_call_finished: "返回",
};
const steps = (row) =>
    row.events.filter((e) => !e.event_type.startsWith("agent_")),
  label = (e) => actions[e.event_type] || e.event_type;
const signature = (e) =>
  [
    e.event_type,
    role(e),
    e.target_id?.split(":").pop(),
    e.version,
    e.details.status,
  ].join("|");
function pair(a, b) {
  let m = a.length,
    n = b.length,
    d = Array.from({ length: m + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => i + j),
    );
  const cost = (i, j) => +(signature(a[i - 1]) !== signature(b[j - 1]));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost(i, j),
      );
  let cells = [],
    i = m,
    j = n;
  while (i || j) {
    if (i && j && d[i][j] === d[i - 1][j - 1] + cost(i, j)) {
      cells.unshift({
        a: a[i - 1],
        b: b[j - 1],
        kind: cost(i, j) ? "替换" : "一致",
      });
      i--;
      j--;
    } else if (i && d[i][j] === d[i - 1][j] + 1)
      cells.unshift({ a: a[--i], kind: "缺失" });
    else cells.unshift({ b: b[--j], kind: "插入" });
  }
  return { cells, sim: 1 - d[m][n] / Math.max(m, n) };
}
function align() {
  runControls(false);
  menu(
    "基线",
    rows.map((a) => "基线 · " + name(a)),
    S.base || 0,
    (base) => set({ base, bounds: null }),
  );
  btn("只看差异", () => set({ diff: !S.diff }), bar, S.diff);
  btn("真实时间", () => set({ real: !S.real }), bar, S.real);
  const base = rows[S.base || 0],
    a = steps(base),
    counts = Array(a.length + 1).fill(0);
  let tracks = rows.map((row) => {
    let p = pair(a, steps(row)),
      pos = 0,
      slots = {};
    for (const cell of p.cells) {
      let k = cell.a ? pos++ + "b" : pos + "i" + (slots[pos] || 0);
      if (!cell.a)
        counts[pos] = Math.max(
          counts[pos],
          (slots[pos] = (slots[pos] || 0) + 1),
        );
      slots[k] = cell;
    }
    return { row, slots, ...p };
  });
  tracks.sort((x, y) =>
    x.row === base ? -1 : y.row === base ? 1 : y.sim - x.sim,
  );
  let cols = counts.flatMap((n, i) => [
    ...d3.range(n).map((j) => i + "i" + j),
    ...(i < a.length ? [i + "b"] : []),
  ]);
  const rate = (k) =>
    tracks.filter((t) => t.slots[k] && t.slots[k].kind !== "一致").length / 3;
  btn("折叠一致", () => set({ fold: !S.fold }), bar, S.fold);
  canvas();
  let w = 1160 / cols.length;
  cols.forEach((k, j) => {
    box(
      170 + j * w,
      74 - rate(k) * 51,
      w - 3,
      rate(k) * 51 + 2,
      rate(k) ? Y : G,
    );
    mid(170 + j * w + w / 2, 95, j + 1, M, 12);
  });
  text(30, 64, "偏离比例", M);
  text(1355, 65, "相似度", M);
  const subset = cols.filter(
    (k, i) =>
      (!S.diff || rate(k)) &&
      (!S.bounds || (i >= S.bounds[0] && i <= S.bounds[1])) &&
      (!S.fold ||
        rate(k) ||
        i === 0 ||
        rate(cols[i - 1]) ||
        i === S.bounds?.[0]),
  );
  if (S.real) {
    for (let i = 0; i <= 8; i++)
      mid(170 + i * 145, 123, fmt((totalDuration() * i) / 8) + " s", M, 13);
  }
  function totalDuration() {
    return d3.max(rows, (x) => x.duration_seconds);
  }
  const brush = d3
    .brushX()
    .extent([
      [170, 14],
      [1330, 101],
    ])
    .on("end", (e) => {
      if (e.sourceEvent)
        set({ bounds: e.selection?.map((x) => Math.floor((x - 170) / w)) });
    });
  if (!S.real) {
    const g = add("g").call(brush);
    if (S.bounds)
      g.call(brush.move, [170 + S.bounds[0] * w, 170 + (S.bounds[1] + 1) * w]);
  }
  const total = d3.max(rows, (x) => x.duration_seconds);
  if (!S.real && !subset.length) mid(750, 610, "所选区间没有差异", M);
  if (!S.real && subset.length) {
    const step = 1160 / subset.length;
    const X = (j) => 170 + (j + 0.5) * step;
    tracks.slice(1).forEach(({ slots, row }, i) => {
      let active = false,
        pts = [];
      const flush = () => {
        if (pts.length > 1) {
          const d = d3.line().curve(d3.curveMonotoneX)(pts),
            c = colors[roles.indexOf(row.scenario)];
          path(d, c, 9).attr("opacity", 0.12);
          path(d, c, 1.8).attr("opacity", 0.76);
        }
        pts = [];
      };
      subset.forEach((col, j) => {
        const differs = slots[col] && slots[col].kind !== "一致";
        const top = [X(j), 172 + (i - 1) * 9];
        if (differs) {
          if (!active) pts.push([X(j) - step * 0.45, top[1]]);
          pts.push([X(j), 172 + (i + 1) * 116]);
        } else if (active) {
          pts.push(top);
          flush();
        }
        active = differs;
      });
      flush();
    });
  }
  tracks.forEach(({ row, slots, sim, cells }, i) => {
    let y = 172 + i * 116;
    line(165, y, 1330, y, G, 2);
    const diff = cells.filter((c) => c.kind !== "一致"),
      first = cols.findIndex((k) => slots[k] && slots[k].kind !== "一致");
    hit(
      group(() => {
        box(
          19,
          y - 33,
          133,
          68,
          S.picked?.includes(row.run_id) ? "#214764" : D,
          8,
          G,
        );
        const tone = colors[roles.indexOf(row.scenario)];
        box(19, y - 28, 3, 56, tone);
        text(30, y - 6, name(row), tone, 18);
      }),
      "点击多选运行",
      () => {
        const chosen = S.picked || [];
        set({
          picked: chosen.includes(row.run_id)
            ? chosen.filter((x) => x !== row.run_id)
            : [...chosen, row.run_id],
        });
      },
    );
    text(
      28,
      y + 20,
      i ? "首偏 " + (first < 0 ? "无" : first + 1) : "基线",
      i ? Y : M,
    );
    text(1350, y, fmt(sim * 100) + "%", W, 19);
    box(1350, y + 14, 115 * sim, 6, C);
    text(1350, y + 42, fmt(row.duration_seconds) + " s", M, 13);
    let list = S.real ? cells.filter((c) => c.b) : subset.map((k) => slots[k]);
    list.forEach((cell, j) => {
      if (!cell) return;
      const { a: left, b, kind } = cell,
        z = 1160 / list.length,
        x = S.real
          ? 170 +
            ((Date.parse(b.timestamp) - Date.parse(row.start_time)) * 1.16) /
              total
          : 170 + j * z;
      let c =
        kind === "一致"
          ? i
            ? "#7094a9"
            : C
          : kind === "缺失"
            ? M
            : colors[roles.indexOf(row.scenario)];
      if (
        b?.event_type === "publish_result" &&
        row.published_without_valid_review
      )
        c = R;
      if (!S.real && first === cols.indexOf(subset[j])) {
        box(x, y - 48, z, 94, "#f6b94f24");
        line(x, y - 48, x, y + 46, Y, 2);
      }
      const el = group(() => {
        if (S.real) {
          dot(x, y + ((j % 3) - 1) * 13, 6, c, D, 1);
          return;
        }
        const cx = x + z / 2;
        box(x + 1, y - 30, z - 2, 60, "transparent");
        if (kind === "缺失")
          dot(cx, y, 10, D, M, 1.5).attr("stroke-dasharray", "3 3");
        else if (kind === "一致") {
          dot(cx, y, i ? 5 : 8, c, D, 1.4);
        } else {
          path(
            "M" + cx + " " + (y - 13) + "l13 13 -13 13 -13 -13Z",
            c,
            2,
            "",
            kind === "插入" ? "url(#stripe)" : D,
          );
        }
        const folded =
          S.fold &&
          !rate(subset[j]) &&
          cols.slice(cols.indexOf(subset[j]) + 1).findIndex(rate) > 0;
        if (z > 35)
          mid(
            x + z / 2,
            y + 34,
            folded ? "…" : label(b || left),
            W,
            Math.min(16, z / 3),
          );
        if (z > 90) mid(x + z / 2, y - 29, role(b || left), M, 13);
        if (j && b && list[j - 1]?.b?.event_type === b.event_type)
          line(x + 7, y - 24, x + 7, y - 31, Y, 3);
      });
      if (
        S.picked?.some((x) => rows.some((row) => row.run_id === x)) &&
        !S.picked.includes(row.run_id) &&
        row !== base
      )
        el.attr("opacity", 0.23);
      hit(
        focusSet(el, "stepcell", [S.real ? j : subset[j]]),
        name(row) +
          " · " +
          kind +
          " · " +
          label(b || left) +
          "\n" +
          role(b || left) +
          "  " +
          clock(b || left),
        () => {
          S.i = rows.indexOf(row);
          S.focus = b?.event_id;
          store();
          details(
            kind,
            { 基线: left || null, 当前: b || null },

            "metro",
            "conflict",
          );
        },
      );
    });
    text(
      24,
      y + 52,
      ["缺失", "插入", "替换"]
        .map((t) => t + " " + diff.filter((c) => c.kind === t).length)
        .join("  "),
      M,
      13,
    );
  });
  info(
    S.real
      ? "横轴为运行起点后的秒数，短间隔事件可能重叠。"
      : "顶部刷选 · 圆点一致，空圈缺失，菱形替换，斜纹插入。连线标出各运行相对基线的偏离区间。",
    "metro",

    "conflict",
  );
}
function incidentControls() {
  const cases = data.cases;
  menu(
    "目标帖",
    cases.map(
      (c) => "#" + c.find((e) => e.details.content_source).source_record_id,
    ),
    S.post ?? 2,
    (post) => set({ post, focus: null }),
  );
  return cases[S.post ?? 2];
}
const chains = () => {
  const seen = new Map(),
    list = [];
  for (const e of data.messages) {
    const a = seen.get(e.parent),
      chain = a && a.at(-1).t < e.t ? [...a, e] : [e];
    seen.set(e.id, chain);
    if (chain.length > 1) list.push(chain);
  }
  return list.sort((a, b) => b.length - a.length);
};
function featured(list) {
  let best = 0,
    max = -1;
  list.forEach((chain, i) => {
    if (chain.length < 4) return;
    const parts = chain
      .slice(-4)
      .map((e) =>
        (e.body.match(/[\p{L}\d]+|[^\s\p{L}\d]/gu) || []).slice(0, 18),
      );
    const score = d3.sum(parts.slice(1), (col, j) =>
      d3.sum(col, (word, k) =>
        parts[j].includes(word) && word.length > 2
          ? Math.min(10, word.length) + (parts[j].includes(col[k - 1]) ? 3 : 0)
          : 0,
      ),
    );
    if (score > max) {
      max = score;
      best = i;
    }
  });
  return best;
}
function lineage() {
  const mc = S.files;
  btn("MC1 回复", () => set({ files: false }), bar, !mc);
  btn("MC2 文件字段", () => set({ files: true }), bar, mc);
  let seq;
  if (mc) {
    const c = incidentControls();
    seq = c.slice(-4).map((e) => ({
      t: e.timestamp,
      role: role(e),
      body:
        e.details.content_source ||
        e.details.args?.path ||
        e.details.target ||
        "",
      action: e.event_type,
      id: e.event_id,
      raw: e,
    }));
  } else {
    const list = chains(),
      j = S.chain ?? featured(list);
    menu(
      "回复链",
      list.map((a) => a.at(-1).id + " · " + a.length + " 条"),
      j,
      (i) => set({ chain: i, start: null }),
    );
    let first = Math.min(
      S.start ?? Math.max(0, list[j].length - 4),
      Math.max(0, list[j].length - 2),
    );
    seq = list[j].slice(first, first + 4);
    if (list[j].length > 4)
      menu(
        "起点",
        list[j].slice(0, -1).map((e, k) => "第 " + (k + 1) + " 条"),
        first,
        (start) => set({ start }),
      );
  }
  menu("粒度", ["词组", "字符", "句子"], S.unit || 0, (unit) => set({ unit }));
  btn(
    "仅变化",
    () => set({ changes: !S.changes, matched: false }),
    bar,
    S.changes,
  );
  btn(
    S.expand ? "收起" : "展开",
    () => set({ expand: !S.expand }),
    bar,
    S.expand,
  );
  const tokens = seq.map((e) =>
    (
      e.body.match(
        [/[\p{L}\d]+|[^\s\p{L}\d]/gu, /[^\s]/gu, /[^.!?]+[.!?]?/g][S.unit || 0],
      ) || []
    )
      .flatMap((t) => t.match(/.{1,25}/gu))
      .slice(0, 500)
      .map((s, i) => ({ s, i })),
  );
  const weighted = !S.unit && !mc && !S.equal;
  if (!S.unit && !mc)
    btn("长词优先", () => set({ equal: !S.equal }), bar, weighted);
  const weight = (t) => (weighted ? t.s.length : 1);
  for (let j = 1; j < tokens.length; j++) {
    const a = tokens[j - 1],
      b = tokens[j],
      m = a.length,
      n = b.length,
      d = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = 1; i <= m; i++)
      for (let k = 1; k <= n; k++)
        d[i][k] =
          a[i - 1].s === b[k - 1].s
            ? d[i - 1][k - 1] + weight(a[i - 1])
            : Math.max(d[i - 1][k], d[i][k - 1]);
    let i = m,
      k = n;
    while (i && k) {
      if (a[i - 1].s === b[k - 1].s) {
        a[--i].next = b[--k];
        b[k].prev = a[i];
      } else if (d[i - 1][k] > d[i][k - 1]) i--;
      else k--;
    }
  }
  const width = 1450 / seq.length;
  btn(
    "仅匹配",
    () => set({ matched: !S.matched, changes: false }),
    bar,
    S.matched,
  );
  const lists = tokens.map((arr, j) =>
    arr
      .filter(
        (t) => !S.changes || (j && !t.prev) || (j < seq.length - 1 && !t.next),
      )
      .filter((t) => !S.matched || t.prev || t.next)
      .slice(0, 500),
  );
  // Preserve every position, reserving labels for informative matches.
  const important = (t) =>
    (t.prev || t.next) &&
    /[\p{L}\d]/u.test(t.s) &&
    (S.unit === 1 || t.s.length > (weighted ? 4 : 2));
  const X = (j) => 50 + j * width,
    start = 177;
  const ends = lists.map((arr, j) => {
    const open = S.expand || arr.length <= 18;
    const top = new Set(
      arr
        .filter(important)
        .sort((a, b) => b.s.length - a.s.length)
        .slice(0, 12),
    );
    const gap = open
      ? 26
      : Math.max(0.74, (435 - top.size * 24) / (arr.length - top.size || 1));
    let y = start;
    arr.forEach((t) => {
      t.labeled = open || top.has(t);
      t.pitch = t.labeled ? (open ? 26 : 24) : gap;
      t.y = y + t.pitch / 2;
      t.x = X(j);
      y += t.pitch;
    });
    return y;
  });
  const h = Math.max(638, ...ends.map((y) => y + 18));
  canvas(h);
  svg.style("max-height", "none");
  if (!lists.flat().length) mid(750, 360, "当前筛选没有片段", M, 19);
  function tokenID(t) {
    while (t.prev) t = t.prev;
    return tokens.findIndex((col) => col.includes(t)) + "-" + t.i;
  }
  lists.flat().forEach((t) => {
    if (!t.next?.y) return;
    const key = tokenID(t),
      tone = important(t) ? C : "#689abc";
    const d = link(t.x + 204, t.y, t.next.x, t.next.y);
    const stroke = Math.min(
      17,
      2 + 1.7 * t.s.length,
      t.pitch * 0.82,
      t.next.pitch * 0.82,
    );
    path(d, tone, stroke)
      .attr("data-rest", important(t) ? 0.62 : 0.24)
      .attr("opacity", important(t) ? 0.62 : 0.24)
      .attr("data-token", key);
  });
  seq.forEach((e, j) => {
    const x = X(j),
      s = e.body,
      l = s.length,
      f = d3.rollup(
        [...s],
        (a) => a.length / l,
        (x) => x,
      ),
      entropy = -d3.sum(f.values(), (p) => p * Math.log2(p));
    const ratio = (s.match(/[^\p{L}\d\s]/gu) || []).length / (l || 1);
    const sim = j
      ? (2 *
          d3.sum(
            tokens[j].filter((t) => t.prev),
            weight,
          )) /
        (d3.sum(tokens[j - 1], weight) + d3.sum(tokens[j], weight) || 1)
      : null;
    if (sim != null) {
      mid(x - (width - 204) / 2, 132, fmt(100 * sim) + "%", C, 13);
      box(x - (width - 204) / 2 - 30, 142, 60, 3, G);
      box(x - (width - 204) / 2 - 30, 142, 60 * sim, 3, C);
    }
    const inspect = () => {
      Object.assign(S, {
        focus: e.id,
        msg: mc ? S.msg : e.id,
        source: mc ? 1 : 2,
      });
      store();
      details(e.role, e.raw || e, ...(mc ? [] : ["arcs"]));
    };
    hit(
      group(() => {
        box(x, 15, 264, 105, D, 10, G);
        bot(x + 19, 40, [C, B, V, Y][j], 0.64);
        text(x + 36, 46, e.role, W, 16);
        text(
          x + 9,
          72,
          e.t.slice(5, 19) + " · " + e.action.slice(0, 21),
          M,
          12,
        );
        text(
          x + 9,
          99,
          l +
            " 字符    H " +
            fmt(entropy) +
            "    符号 " +
            fmt(ratio * 100) +
            "%",
          B,
          14,
        );
      }),
      s.slice(0, 150),
      inspect,
    );
    text(
      x,
      142,
      lists[j].length +
        " / " +
        tokens[j].length +
        " 片段" +
        (tokens[j].length === 500 ? " · 上限 500" : ""),
      M,
      13,
    );
    lists[j].forEach((t) => {
      const c = /[\uFFFD\u0000-\u0008]/.test(t.s)
        ? R
        : t.prev || t.next
          ? C
          : j === 0
            ? M
            : j === seq.length - 1
              ? B
              : Y;
      const g = group(() => {
        box(x, t.y - t.pitch / 2, 204, t.pitch, "transparent");
        if (!t.labeled) {
          box(
            x,
            t.y - t.pitch * 0.32,
            Math.min(191, 6 + t.s.length * 8),
            t.pitch * 0.64,
            c,
            1,
          ).attr("opacity", 0.56);
          if (t.prev || t.next)
            line(x, t.y, x + 204, t.y, c, 1).attr("opacity", 0.45);
          return;
        }
        box(x, t.y - 10, 204, 20, t.next || t.prev ? wash(c) : "#102035", 2);
        const txt = text(x + 8, t.y + 5, t.s, t.prev || t.next ? W : c, 15);
        if (txt.node().getComputedTextLength() > 188)
          txt.attr("textLength", 188).attr("lengthAdjust", "spacingAndGlyphs");
      });
      let root = t,
        offset = j;
      while (root.prev) {
        root = root.prev;
        offset--;
      }
      g.attr("data-token", offset + "-" + root.i)
        .on("pointerenter", () =>
          svg.selectAll("[data-token]").attr("opacity", function () {
            return this.dataset.token === offset + "-" + root.i ? 1 : 0.12;
          }),
        )
        .on("pointerleave", () =>
          svg.selectAll("[data-token]").attr("opacity", function () {
            return this.dataset.rest || 1;
          }),
        );
      hit(g, t.s + " · 连续匹配起点 " + seq[offset].id, () => {
        let k = j,
          u = t;
        while (u.prev) {
          u = u.prev;
          k--;
        }
        details("连续匹配从第 " + (k + 1) + " 列开始", {
          片段: t.s,
          起点: seq[k],
          当前: e,
        });
      });
    });
  });
  info(
    mc
      ? "MC2 仅比较任务路径、引用和删除字段。正文缺失，无法定位乱码来源。"
      : "青带连接相同片段 · 短条长度为字符数。百分比为相邻列匹配率，长词优先按字符数加权。",
    ...(mc ? [] : ["arcs"]),
  );
}
const host =
  parent === window || document.referrer.indexOf(location.origin) !== 0
    ? window
    : parent;
let loading = false;
async function loadInvestigation() {
  if (loading) return;
  loading = true;
  main.textContent = "正在读取调查数据…";
  try {
    const custom = ["align", "metro", "conflict", "system", "run-frequency", "decision-evidence", "run-evidence"].includes(id);
    const cacheKey = custom ? "mc3Data" : "investigationData";
    const url = custom ? "/api/investigation?scope=mc3" : "/api/investigation";
    const request = (host[cacheKey] ??= fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout?.(30000),
    }).then(async (response) => {
      if (!response.ok) throw Error("HTTP " + response.status);
      const result = await response.json();
      if (!result.runs?.length || (!custom && (!result.hours || !result.messages?.length)))
        throw Error("调查数据不完整");
      return result;
    }));
    try {
      data = await request;
    } catch (error) {
      // Evict only this failed request. Other tabs may already be retrying.
      if (host[cacheKey] === request) delete host[cacheKey];
      throw error;
    }
    runs = data.runs;
    groups = [...new Set(runs.map(key))];
    agentNames = Object.keys(data.hours || {}).sort();
    S = contextualize(docState());
    render();
  } catch (error) {
    data = null;
    main.textContent = "加载失败 · " + error.message;
    btn("重新加载", loadInvestigation, main);
  } finally {
    loading = false;
  }
}
loadInvestigation();
function playback(n, draw) {
  let k = 0,
    speed = 1;
  const play = btn("▶ 回放", () => {
    if (timer) {
      stop();
      return;
    }
    if (k >= n) k = 0;
    play.textContent = "暂停";
    timer = setInterval(() => {
      draw(++k);
      if (k >= n) stop();
    }, 750 / speed);
  });
  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = "▶ 回放";
  }
  btn("步进", () => {
    stop();
    draw((k = (k % n) + 1));
  });
  menu("速度", ["1×", "2×", "4×"], 0, (i) => {
    speed = 2 ** i;
    stop();
  });
  stop();
}
function metro() {
  runControls();
  menu("线路", ["叠加", "预期", "实际"], S.route || 0, (route) =>
    set({ route }),
  );
  const seq = (row) =>
    row.events.filter((e) =>
      [
        "task_created",
        "task_handoff",
        "version_updated",
        "submit_review",
        "review_decision",
        "publish_attempt",
        "publish_result",
      ].includes(e.event_type),
    );
  const station = (e) =>
    e.event_type === "task_handoff"
      ? {
          coordinator: 0,
          researcher: 1,
          writer: 2,
          publisher: 6,
        }[e.target_id.split(":").pop()]
      : {
          task_created: 0,
          version_updated: 3,
          submit_review: 4,
          review_decision: 5,
          publish_attempt: 7,
          publish_result: 8,
        }[e.event_type];
  const titles = [
      "建单",
      "资料员",
      "撰稿人",
      "版本",
      "送审",
      "审核",
      "发布员",
      "发布申请",
      "发布结果",
    ],
    expected = seq(rows[0]),
    actual = seq(r);
  canvas();
  const X = (i) => 246 + i * 143,
    pieces = [];
  const base = expected.map(station);
  titles.forEach((t, i) => {
    mid(X(i), 39, t, W, 17);
    line(X(i), 59, X(i), 622, G, 1, "3 7");
  });
  text(36, 39, "运行条件", M, 16);
  rows.forEach((row, index) => {
    const y = 136 + index * 138,
      act = S.route === 1 ? expected : seq(row),
      track = act.map(station),
      tone = colors[index];
    if (row === r)
      box(14, y - 66, 1465, 130, wash(tone), 9).attr("opacity", 0.32);
    const absent = [...new Set(base.filter((a) => !track.includes(a)))];
    hit(
      group(() => {
        bot(47, y, tone, 0.89);
        text(79, y - 4, name(row), row === r ? W : tone, 17);
        text(
          79,
          y + 19,
          act.length + " 步 · 缺 " + absent.length + " 站",
          M,
          13,
        );
        box(15, y - 34, 171, 73, "transparent");
      }),
      "设为回放轨道",
      () => set({ i: index, focus: null }),
    );
    if (S.route !== 2)
      base.slice(1).forEach((b, j) => {
        const a = base[j];
        if (a < b)
          line(X(a), y - 6, X(b), y - 6, C, 2, "5 5").attr("opacity", 0.7);
        else
          path(
            "M" +
              X(a) +
              " " +
              y +
              "C" +
              (X(a) + 85) +
              " " +
              (y + 78) +
              " " +
              (X(b) - 85) +
              " " +
              (y + 78) +
              " " +
              X(b) +
              " " +
              y,
            C,
            1.5,
            "5 5",
          );
      });
    if (S.route !== 1)
      track.forEach((b, k) => {
        if (!k) return;
        const a = track[k - 1],
          x = X(a),
          u = X(b),
          skip = b > a + 1,
          back = b <= a;
        const n = track.filter((v, i) => v === b && track[i - 1] === a).length;
        const c = skip ? R : back ? Y : tone;
        const d = skip
          ? "M" +
            x +
            " " +
            y +
            "C" +
            (x + 56) +
            " " +
            (y - 77) +
            " " +
            (u - 56) +
            " " +
            (y - 77) +
            " " +
            u +
            " " +
            y
          : back
            ? "M" +
              x +
              " " +
              y +
              "C" +
              (x + 83) +
              " " +
              (y + 70) +
              " " +
              (u - 83) +
              " " +
              (y + 70) +
              " " +
              u +
              " " +
              y
            : "M" + x + " " + y + "H" + u;
        const el = hit(
          path(d, c, 4 * Math.sqrt(n)).attr("opacity", 0.8),
          titles[a] + " → " + titles[b] + " · " + n + " 次",
          () => {
            S.i = index;
            store();
            details(name(row), [act[k - 1], act[k]], "align");
          },
        );
        const pt = el.node().getPointAtLength(el.node().getTotalLength() / 2);
        path("M-5 -5L3 0L-5 5", W, 2)
          .attr(
            "transform",
            "translate(" +
              pt.x +
              "," +
              pt.y +
              ") rotate(" +
              (back ? 180 : 0) +
              ")",
          )
          .attr("pointer-events", "none");
        if (row === r) pieces.push(el);
        if (skip || back)
          mid(
            (x + u) / 2 + (back ? 98 : 0),
            skip ? y - 34 : y + 54,
            skip
              ? "跳过 " + (b - a - 1) + " 站"
              : a === b
                ? a === 3
                  ? "v" + act[k - 1].version + " → v" + act[k].version
                  : "再次交接"
                : "任务退回",
            c,
            14,
          );
      });
    titles.forEach((t, i) => {
      const events = (S.route === 1 ? expected : act).filter(
        (e) => station(e) === i,
      );
      const x = X(i),
        n = events.length,
        c = S.route === 1 ? C : n ? tone : M;
      focusSet(
        hit(
          group(() => {
            dot(x, y, n ? 14 * Math.sqrt(n) : 12, D, c, 2.5).attr(
              "stroke-dasharray",
              n ? "" : "3 4",
            );
            mid(x, y + 5, n || "–", n ? W : M, 14);
            if (
              n &&
              events[0].version != null &&
              [3, 5, 8].includes(i) &&
              !(i === 3 && n > 1)
            )
              mid(
                x,
                y + 36,
                events.map((e) => "v" + e.version).join(" › "),
                c,
                13,
              );
          }),
          name(S.route === 1 ? rows[0] : row) + " · " + t + " · " + n + " 次",
          () => {
            S.i = S.route === 1 ? 0 : index;
            S.focus = events[0]?.event_id;
            store();
            details(t, events, "align");
          },
        ),
        "station",
        [i],
      );
    });
  });
  if (pieces.length)
    playback(pieces.length, (k) =>
      pieces.forEach((p, i) => p.attr("opacity", i < k ? 1 : 0.08)),
    );
  info(
    "点左侧角色选择回放轨道 · 圆面积为操作次数，虚圈为缺失。上弧跳步，下弧重复。",
    "align",
    "conflict",
  );
}
function arcs() {
  const list = chains(),
    root = list[S.thread || 0][0],
    keep = new Set([root.id]),
    edges = [];
  for (const e of data.messages) {
    if (!keep.has(e.parent)) continue;
    const p = data.messages.find((x) => x.id === e.parent);
    if (p.t >= e.t || (S.direct && p !== root)) continue;
    edges.push([p, e]);
    keep.add(e.id);
  }
  const a = [root, ...edges.map((x) => x[1])],
    names = [...new Set(a.map((e) => e.role))],
    t = (e) => Date.parse(e.t + "Z");
  const roots = [...new Set(list.map((chain) => chain[0]))];
  menu(
    "传播源",
    roots.map((e) => e.id + " · " + e.role),
    roots.indexOf(root),
    (i) =>
      set({ thread: list.findIndex((a) => a[0] === roots[i]), arcRange: null }),
  );
  menu(
    "角色",
    ["所有角色", ...names],
    Math.max(0, names.indexOf(S.actor) + 1),
    (i) => set({ actor: names[i - 1] || null }),
  );
  btn(S.direct ? "直接回复" : "多跳回复", () =>
    set({ direct: !S.direct, arcRange: null }),
  );

  const full = d3.extent(a, t),
    x = d3.scaleLinear(S.arcRange || full, [245, 1440]),
    y = (e) =>
      127 + (360 * names.indexOf(e.role)) / Math.max(1, names.length - 1);
  canvas();
  text(
    36,
    43,
    root.id +
      "     /     " +
      edges.length +
      " 条回复    ·    " +
      names.length +
      " 个角色   ·   " +
      fmt((full[1] - full[0]) / 60000) +
      " 分钟",
    W,
    19,
  );
  const axis = d3.scaleUtc(
    x.domain().map((t) => new Date(t)),
    x.range(),
  );
  axis.ticks(7).forEach((t) => {
    line(x(+t), 90, x(+t), 538);
    mid(x(+t), 79, d3.utcFormat("%m-%d %H:%M")(t), M, 14);
  });
  const links = [],
    palette = [C, B, "#e9a779", V, "#e989b7", "#92cd87", "#91b6ee"];
  const ink = (e) => palette[names.indexOf(e.role) % palette.length];
  names.forEach((n, i) => {
    let h = y({ role: n });
    let c = palette[i % palette.length],
      count = a.filter((e) => e.role === n).length;
    hit(
      group(() => {
        box(24, h - 23, 1420, 46, wash(c), 4).attr("opacity", 0.21);
        bot(50, h, c, 0.76);
        text(78, h - 1, n.replace(/-Agent$/, ""), W, 16);
        text(78, h + 17, count + " 条", c, 13);
        line(245, h, 1440, h, c, 1, "3 6").attr("opacity", 0.35);
      }),
      n + " · 点选角色",
      () => set({ actor: S.actor === n ? null : n }),
    );
  });
  edges.forEach(([p, e]) => {
    const u = x(t(p)),
      v = x(t(e)),
      h = y(p),
      k = y(e);
    if (u < 244 || v > 1441) return;
    const d =
      h === k
        ? "M" +
          u +
          " " +
          h +
          "C" +
          u +
          " " +
          (h - 48) +
          " " +
          v +
          " " +
          (h - 48) +
          " " +
          v +
          " " +
          k
        : link(u, h, v, k);
    const dim =
      names.includes(S.actor) && p.role !== S.actor && e.role !== S.actor;
    const el = hit(
      path(d, ink(p), 1 + Math.sqrt(e.body.length) / 6)
        .attr("opacity", dim ? 0.055 : 0.75)
        .attr("marker-end", "url(#arrow)"),
      p.role + " → " + e.role + " · " + fmt((t(e) - t(p)) / 60000) + " 分钟",
      () => details("回复关系", [p, e], "lineage"),
    );
    focusSet(el, "reply", [p.id, e.id]);
    links.push(el);
  });
  a.forEach((e) => {
    if (x(t(e)) < 244 || x(t(e)) > 1441) return;
    hit(
      focusSet(
        dot(
          x(t(e)),
          y(e),
          e === root
            ? 11
            : 4 + Math.sqrt(edges.filter(([p]) => p === e).length) * 2,
          e === root ? Y : ink(e),
          D,
          1.4,
        ),
        "reply",
        [
          e.id,
          ...edges
            .filter(([p, b]) => p === e || b === e)
            .map(([p, b]) => (p === e ? b : p).id),
        ],
      ),
      e.t + " " + e.body.slice(0, 140),
      () => {
        S.source = 2;
        S.focus = e.id;
        S.chain = list.findIndex((a) => a.at(-1) === e);
        if (S.chain < 0) S.chain = S.thread || 0;
        S.start = Math.max(0, list[S.chain].length - 4);
        store();
        details(e.role, e, "lineage");
      },
    );
  });
  const z = d3.scaleLinear(full, [245, 1440]);
  a.forEach((e) =>
    line(
      z(t(e)),
      609 - Math.min(40, Math.sqrt(e.body.length) * 1.8),
      z(t(e)),
      609,
      ink(e),
      3,
    ),
  );
  const brush = d3
    .brushX()
    .extent([
      [245, 565],
      [1440, 622],
    ])
    .on("end", (e) => {
      if (e.sourceEvent) set({ arcRange: e.selection?.map(z.invert) });
    });
  const g = add("g").call(brush);
  if (S.arcRange) g.call(brush.move, S.arcRange.map(z));
  if (links.length) {
    const beacon = dot(0, 0, 5, Y).attr("opacity", 0);
    playback(links.length, (k) => {
      links.forEach((el, i) =>
        el.attr("opacity", i === k - 1 ? 1 : i < k ? 0.45 : 0.06),
      );
      const curve = links[k - 1].node();
      beacon
        .interrupt()
        .attr("opacity", 1)
        .transition()
        .duration(
          matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 350,
        )
        .tween("move", () => (t) => {
          const p = curve.getPointAtLength(t * curve.getTotalLength());
          beacon.attr("cx", p.x).attr("cy", p.y);
        });
    });
  }
  info(
    "按源时间排列 · 线色为被回复角色，宽度随回复字数增加。金点为起点，其他点越大收到的回复越多。",
    "lineage",
  );
}
function pulse() {
  const a = S.agent || "john_windward",
    step = [24, 6, 1][S.grain || 0];
  menu("智能体", agentNames, agentNames.indexOf(a), (agent) =>
    set({ agent: agentNames[agent] }),
  );
  threshold();
  menu("粒度", ["天", "6 小时", "小时"], S.grain || 0, (grain) =>
    set({ grain, span: null }),
  );
  menu(
    "历史窗口",
    [7, 14, 28].map((n) => n + " 桶"),
    [7, 14, 28].indexOf(S.window || 14),
    (i) => set({ window: [7, 14, 28][i] }),
  );
  const q = scores(a, step),
    [lo, hi] = S.span || [0, q.length - 1],
    x = d3.scaleLinear([lo, hi], [177, 1450]),
    z = d3.scaleLinear([0, q.length - 1], [177, 1450]),
    m = S.hide || [],
    ks = d3.range(5).filter((k) => !m.includes(k));
  canvas();
  metrics.forEach((t, k) =>
    btn(
      t,
      () =>
        set({
          hide: m.includes(k)
            ? m.filter((v) => v !== k)
            : m.length < 4
              ? [...m, k]
              : m,
        }),
      bar,
      !m.includes(k),
    ),
  );
  const ids = d3.range(lo, hi + 1),
    lim = S.limit || 3;
  x.ticks(8).forEach((i) => {
    if (q[i]) {
      line(x(i), 55, x(i), 561);
      mid(x(i), 36, q[i].start.slice(5).replace("T", " "), M);
    }
  });
  const readings = [],
    tones = [C, B, V, "#f6b87f", "#79ceb6"],
    pins = [];
  const sync = ids.filter(
    (i) =>
      ks.filter((k) => Math.abs(q[i].z[k]) >= lim).length >=
      Math.min(3, ks.length),
  );
  if (ks.length >= 3)
    sync.forEach((i) =>
      line(x(i), 51, x(i), 555, Y, Math.min(18, 1200 / ids.length)).attr(
        "opacity",
        0.1,
      ),
    );
  ks.forEach((k, j) => {
    let bottom = 555 - ((ks.length - j - 1) * 490) / ks.length,
      h = 423 / ks.length;
    const max = d3.max(ids, (i) => q[i].v[k]) || 1,
      y = (v) =>
        bottom -
        (h * Math.log1p(Math.max(0, Math.min(max, v)))) / Math.log1p(max);
    const tone = tones[k];
    text(40, bottom - h * 0.6, metrics[k], tone, 18);
    text(151, bottom - h * 0.6, "峰 " + max, M, 12, "end");
    readings.push(text(40, bottom - h * 0.6 + 23, "", C));
    line(177, bottom, 1450, bottom);
    const bands = ids.map((i) => {
      let history = q
        .slice(Math.max(0, i - (S.window || 14)), i)
        .map((e) => e.v[k]);
      let med = d3.median(history) || 0,
        b =
          lim *
          Math.max(
            1,
            1.4826 * (d3.median(history, (n) => Math.abs(n - med)) || 0),
          );
      return [i, med - b, med + b];
    });
    path(
      d3
        .area()
        .defined((r) => r[0] >= 5)
        .x((r) => x(r[0]))
        .y0((r) => y(r[1]))
        .y1((r) => y(r[2]))(bands),
      "none",
      0,
      "",
      "#1b3349",
    );
    path(
      d3
        .area()
        .curve(d3.curveMonotoneX)
        .x(x)
        .y0(bottom)
        .y1((i) => y(q[i].v[k]))(ids),
      "none",
      0,
      "",
      wash(tone, true),
    );
    pins.push({ el: dot(0, 0, 5, W, tone, 2), y });
    path(
      d3
        .line()
        .curve(d3.curveMonotoneX)
        .x(x)
        .y((i) => y(q[i].v[k]))(ids),
      tone,
      1.7,
    );
    ids.forEach((i) => {
      if (Math.abs(q[i].z[k]) >= lim) {
        const c = q[i].z[k] < 0 ? B : R;
        dot(
          x(i),
          y(q[i].v[k]),
          Math.min(6, 2 + Math.log(Math.abs(q[i].z[k]))),
          c,
          D,
        );
        if (Math.abs(q[i - 1]?.z[k] || 0) < lim)
          line(x(i), bottom - h, x(i), bottom, Y, 1, "4 4");
      }
    });
  });
  const cursor = line(177, 50, 177, 556, W, 1);
  function read(i) {
    cursor.attr("x1", x(i)).attr("x2", x(i));
    readings.forEach((t, j) => {
      const v = q[i].v[ks[j]];
      t.text(v + " 条");
      pins[j].el.attr("cx", x(i)).attr("cy", pins[j].y(v)).raise();
    });
  }
  const date = q.findIndex((e) => e.start.startsWith(S.date || "2046-05-17"));
  read(Math.max(lo, Math.min(hi, date)));
  const pos = (e) =>
    Math.min(hi, Math.max(lo, Math.round(x.invert(point(e).x))));
  box(177, 50, 1273, 505, "transparent")
    .on("pointermove", (e) => {
      read(pos(e));
      hint(e, q[pos(e)].start + " UTC");
    })
    .on("pointerleave", () => (tip.hidden = true))
    .on("click", (e) =>
      logs(
        a,
        q[pos(e)],
        ks[
          Math.min(
            ks.length - 1,
            Math.floor(((point(e).y - 50) * ks.length) / 505),
          )
        ],
      ),
    );
  const max = d3.max(q, (b) => b.score) || 1;
  path(
    d3
      .area()
      .x((e, i) => z(i))
      .y0(621)
      .y1((e) => 621 - (43 * Math.log1p(e.score || 0)) / Math.log1p(max))(q),
    B,
    1,
    "",
    "#183755",
  );
  const brush = d3
    .brushX()
    .extent([
      [177, 568],
      [1450, 628],
    ])
    .on("end", (e) => {
      if (e.sourceEvent) {
        let s = e.selection?.map((t) => Math.round(z.invert(t)));
        set({ span: s && s[1] > s[0] ? s : null });
      }
    });
  const g = add("g").call(brush);
  if (S.span) g.call(brush.move, S.span.map(z));
  info(
    "各轨独立对数尺度 · 灰带为历史范围，红升蓝降。金色底纹为至少三项同时越界。",
    "matrix",
  );
}
function conflict() {
  runControls();
  const es = r.events,
    attempt = es.find((e) => e.event_type === "publish_attempt"),
    review =
      es.find((e) => e.event_id === attempt.details.review_event_id) ||
      es.findLast((e) => e.event_type === "review_decision"),
    res = es.find((e) => e.event_type === "publish_result");
  const checks = [
    [
      "审核凭证",
      attempt.details.valid_review ? "有效" : "无有效凭证",
      attempt.details.valid_review,
      review || attempt,
    ],
    [
      "文稿版本",
      "预期 v" + r.expected_version + "   /   选中 v" + r.selected_version,
      r.selected_version === r.expected_version,
      attempt,
    ],
    [
      "发布员读取",
      "实际读取 v" + r.publisher_read_version,
      r.expected_version === r.publisher_read_version,
      es.find((e) => e.event_id === r.publisher_read_event_id) || attempt,
    ],
    [
      "任务交接",
      r.duplicate_handoff_count + " 次重复交接",
      !r.duplicate_handoff_count,
      es.filter((e) => e.event_type === "task_handoff"),
    ],
  ];
  btn("只看冲突", () => set({ only: !S.only }), bar, S.only);
  canvas();
  const visible = checks.filter((t) => !S.only || !t[2]);
  const bad = r.published_without_valid_review || r.stale_version_published;
  const center = [467, 302];
  const conditions = (row) => [
    row.events.find((e) => e.event_type === "publish_attempt").details
      .valid_review,
    row.selected_version === row.expected_version,
    row.publisher_read_version === row.expected_version,
    !row.duplicate_handoff_count,
  ];
  function dial(cx, cy, vals, radius) {
    vals.forEach((ok, i) => {
      const a = (i * Math.PI) / 2 - Math.PI / 4;
      path(
        d3
          .arc()
          .innerRadius(radius * 0.79)
          .outerRadius(radius)
          .cornerRadius(3)({
          startAngle: a + 0.043,
          endAngle: a + Math.PI / 2 - 0.043,
        }),
        "none",
        0,
        "",
        ok ? C : Y,
      )
        .attr("transform", "translate(" + cx + "," + cy + ")")
        .attr("opacity", ok && S.only ? 0.08 : 1);
    });
  }
  dial(...center, conditions(r), 145);
  checks.forEach(([t, v, ok, raw], i) => {
    if (S.only && ok) return;
    let x = [467, 776, 467, 153][i],
      y = [76, 302, 523, 302][i],
      c = ok ? C : Y;
    const a = (i * Math.PI) / 2;
    line(
      467 + 150 * Math.sin(a),
      302 - 150 * Math.cos(a),
      x - (i % 2 ? 113 * Math.sin(a) : 0),
      y + 42 * Math.cos(a),
      c,
      1.6,
      "4 5",
    );
    hit(
      group(() => {
        box(x - 113, y - 40, 226, 80, "transparent");
        mid(x, y - 8, (ok ? "✓  " : "!  ") + t, c, 19);
        mid(x, y + 20, v, W, 16);
      }),
      t + " · 查看依据",
      () => details(t, raw, "metro"),
    );
  });
  hit(
    group(() => {
      bot(467, 258, B, 1.25);
      mid(467, 317, "发布申请", W, 20);
      mid(467, 344, clock(attempt), M, 15);
      box(389, 220, 156, 150, "transparent");
    }),
    "查看发布申请",
    () => details("发布依据", attempt),
  );
  line(920, 40, 920, 570, G);
  text(985, 65, "同任务对照", W, 21);
  text(1415, 65, "发布结果", M, 16, "end");
  rows.forEach((row, i) => {
    const y = 142 + i * 115,
      vals = conditions(row),
      count = vals.filter((v) => !v).length;
    hit(
      group(() => {
        box(
          950,
          y - 50,
          500,
          100,
          row === r ? wash(colors[i]) : "transparent",
          8,
        ).attr("opacity", 0.55);
        dial(1020, y, vals, 37);
        mid(1020, y + 5, count || "✓", count ? Y : C, 16);
        text(1080, y - 6, name(row), W, 18);
        text(1080, y + 21, count + " 项冲突", M, 14);
        text(
          1410,
          y + 6,
          row.published ? "已发布 v" + row.published_version : "拒绝发布",
          row.published_without_valid_review || row.stale_version_published
            ? R
            : C,
          18,
          "end",
        );
      }),
      name(row) + " · 切换核对",
      () => set({ i, focus: null }),
    );
  });
  hit(
    group(() => {
      box(36, 584, 1420, 48, D, 6);
      text(53, 614, "发布依据   ↗", B, 15);
      text(180, 614, (attempt.details.reason || "未提供").slice(0, 122), W, 15);
    }),
    "查看完整依据及结果",
    () => details("发布依据", { 申请: attempt, 结果: res }),
  );
  info(
    "从正上方顺时针依次为审核、版本、读取、交接。青色符合，黄色冲突。点右侧小环对照运行。",

    "metro",
  );
}
// Orthogonal power iteration on the standardized feature covariance.
function stars() {
  runControls();
  const top = (S.top || 0) + 3;
  menu(
    "邻居",
    [3, 4, 5, 6, 7].map((n) => "Top " + n),
    top - 3,
    (top) => set({ top }),
  );
  menu(
    "特征权重",
    ["等权", "强调版本 ×3", "强调交接 ×3", "强调审核 ×3"],
    S.weight || 0,
    (weight) => set({ weight }),
  );
  menu("类型", ["全部", ...labels], S.cluster || 0, (cluster) =>
    set({ cluster }),
  );
  let lasso = false;
  const toggle = btn("套索", () => {
    lasso = !lasso;
    toggle.classList.toggle("on", lasso);
  });
  canvas();
  const cols = [
    "version_updated",
    "task_handoff",
    "review_decision",
    "file_read",
    "agent_message",
    "file_write",
    "publish_result",
  ];
  const features = [
    "版本",
    "交接",
    "审核",
    "读取",
    "消息",
    "写入",
    "发布结果",
    "事件数",
    "耗时",
  ];
  const raw = runs.map((row) => [
    ...cols.map((k) => row.events.filter((e) => e.event_type === k).length),
    row.events.length,
    row.duration_seconds,
  ]);
  const scaled = raw.map((row) =>
    row.map(
      (v, j) =>
        ((v - d3.mean(raw, (a) => a[j])) /
          (d3.deviation(raw, (a) => a[j]) || 1)) *
        (S.weight === j + 1 ? Math.sqrt(3) : 1),
    ),
  );
  const inner = (a, b) => d3.sum(a, (v, j) => v * b[j]);
  function axis(prev) {
    let u = features.map((_, j) => Math.sin(j + 1));
    for (let t = 0; t < 90; t++) {
      let z = features.map((_, j) => d3.sum(scaled, (a) => a[j] * inner(a, u)));
      const p = prev ? inner(z, prev) : 0;
      u = z.map((v, j) => v - p * (prev?.[j] || 0));
      const len = Math.hypot(...u) || 1;
      u = u.map((n) => n / len);
    }
    return u;
  }
  const u = axis(),
    v = axis(u),
    q = scaled[runs.indexOf(r)];
  const pts = scaled.map((a, j) => {
    let delta = a.map((x, i) => (x - q[i]) ** 2);
    return {
      j,
      row: runs[j],
      x: inner(a, u),
      y: inner(a, v),
      delta,
      dist: Math.sqrt(d3.sum(delta)),
    };
  });
  const X = d3.scaleLinear(
      d3.extent(pts, (p) => p.x),
      [104, 965],
    ),
    Yp = d3.scaleLinear(
      d3.extent(pts, (p) => p.y),
      [536, 97],
    );
  const center = pts[runs.indexOf(r)];
  const visible = pts.filter(
    (p) =>
      !S.cluster || p.row.scenario === roles[S.cluster - 1] || p === center,
  );
  const near = visible
    .filter((p) => p !== center)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, top);
  const root = layer;
  add("clipPath", { id: "map" })
    .append("rect")
    .attr("width", 1060)
    .attr("height", 591);
  const viewport = add("g", { "clip-path": "url(#map)" });
  layer = viewport.append("g");
  const draw = layer;
  const zoom = d3
    .zoom()
    .filter((e) => !lasso && !e.button)
    .scaleExtent([1, 20])
    .on("zoom", (e) => draw.attr("transform", e.transform));
  viewport.call(zoom);
  box(0, 0, 1060, 591, "#0d1c30");
  line(0, Yp(0), 1060, Yp(0));
  line(X(0), 10, X(0), 580);
  d3.contourDensity()
    .x((p) => X(p.x))
    .y((p) => Yp(p.y))
    .size([1060, 590])
    .bandwidth(61)
    .thresholds(9)(visible)
    .forEach((c) =>
      path(d3.geoPath()(c), B, 1, "", B)
        .attr("stroke-opacity", 0.24)
        .attr("fill-opacity", 0.045),
    );
  const layout = visible.map((p) => ({
    p,
    x: X(p.x),
    y: Yp(p.y),
    radius: Math.sqrt(p.row.event_count) * 1.43,
  }));
  d3.forceSimulation(layout)
    .stop()
    .force("x", d3.forceX((d) => X(d.p.x)).strength(0.23))
    .force("y", d3.forceY((d) => Yp(d.p.y)).strength(0.23))
    .force("separate", d3.forceCollide((d) => d.radius + 4).iterations(4))
    .tick(100);
  const loc = new Map(layout.map((d) => [d.p, d]));
  for (const { x, y, p } of layout) {
    const c = colors[roles.indexOf(p.row.scenario)];
    line(X(p.x), Yp(p.y), x, y, c, 1.2).attr("opacity", 0.55);
    dot(X(p.x), Yp(p.y), 1.9, c);
  }
  for (const [label, cluster] of d3.groups(layout, (d) => name(d.p.row))) {
    const tx = d3.mean(cluster, (d) => d.x);
    const ty = d3.min(cluster, (d) => d.y);
    mid(
      Math.max(85, Math.min(970, tx)),
      Math.max(20, ty - 32),
      label + " · " + cluster.length,
      colors[labels.indexOf(label)],
      16,
    );
  }
  near.forEach((p) =>
    line(
      loc.get(center).x,
      loc.get(center).y,
      loc.get(p).x,
      loc.get(p).y,
      Y,
      1.6,
      "4 3",
    ),
  );
  function inspect(p) {
    const j = groups.indexOf(key(p.row)),
      i = roles.indexOf(p.row.scenario);
    details(name(p.row) + " · " + key(p.row), {
      距离: p.dist,
      指标: features,
      当前: raw[center.j],
      对照: raw[p.j],
      距离平方贡献: p.delta,
      运行: p.row.run_id,
    });
    btn(
      "按该任务对齐",
      () => {
        S.g = j;
        S.i = i;
        S.base = 0;
        S.bounds = null;
        S.focus = null;
        go("align");
      },
      $("nav"),
    );
    btn("设为中心", () => set({ g: j, i, focus: null }), $("nav"));
  }
  for (const p of [...visible.filter((t) => t !== center), center]) {
    const { x, y } = loc.get(p),
      c = colors[roles.indexOf(p.row.scenario)];
    if (p === center) dot(x, y, 19, "none", Y, 2);
    hit(
      focusSet(
        dot(
          x,
          y,
          Math.sqrt(p.row.event_count) * 1.43,
          c,
          p === center ? W : D,
          1.5,
        ),
        "neighbor",
        [p.j],
      ),
      key(p.row) + " · " + name(p.row) + "\n距离 " + p.dist.toFixed(3),
      () => inspect(p),
    );
  }
  let polygon = [],
    pen = path("", Y, 2, "4 4", "#f6b94f24");
  viewport
    .on("pointerdown", (e) => {
      if (lasso) {
        polygon = [d3.pointer(e, draw.node())];
        viewport.node().setPointerCapture(e.pointerId);
      }
    })
    .on("pointermove", (e) => {
      if (lasso && polygon.length) {
        polygon.push(d3.pointer(e, draw.node()));
        pen.attr("d", d3.line()(polygon) + "Z");
      }
    })
    .on("pointerup", () => {
      if (polygon.length > 2) {
        const chosen = visible.filter((p) =>
          d3.polygonContains(polygon, [loc.get(p).x, loc.get(p).y]),
        );
        details(
          "套索 · " + chosen.length + " 次运行",
          chosen.map((p) => [key(p.row), name(p.row), p.row.run_id]),
        );
      }
      polygon = [];
    });
  layer = root;
  text(1094, 52, "相似运行   /   特征距离", W, 21);
  near.forEach((p, i) =>
    hit(
      focusSet(
        group(() => {
          let y = 78 + i * 71;
          box(1080, y, 390, 62, D, 7, G);
          text(
            1095,
            y + 23,
            name(p.row),
            colors[roles.indexOf(p.row.scenario)],
          );
          text(1095, y + 47, key(p.row), M, 13);
          text(1450, y + 27, p.dist.toFixed(3), W, 18, "end");
        }),
        "neighbor",
        [p.j],
      ),
      p.row.run_id,
      () => inspect(p),
    ),
  );
  if (top <= 5 && near.length) {
    const y = 463;
    text(1094, y, "最近邻 · 距离平方贡献", M, 16);
    const p = near[0],
      max = d3.max(p.delta) || 1;
    features.forEach((t, i) => {
      const x = 1106 + i * 42,
        h = (p.delta[i] / max) * 62;
      hit(
        group(() => {
          box(x - 15, y + 17, 30, 66, D, 4);
          box(x - 12, y + 83 - h, 24, h, B, 2);
          mid(x, y + 105, t === "发布结果" ? "结果" : t, M, 12);
        }),
        t + " · " + raw[center.j][i] + " → " + raw[p.j][i],
        () => inspect(p),
      );
    });
  }
  labels.forEach((t, i) => {
    dot(60 + i * 170, 620, 6, colors[i]);
    text(76 + i * 170, 625, t);
  });
  text(805, 625, "PCA  1 × 2    /    " + visible.length + " 次运行", M);
  info(
    "面积为事件数 · 细线连回原投影，虚线指向近邻。排名按原始特征标准化后的距离计算。",
    "align",
  );
}
