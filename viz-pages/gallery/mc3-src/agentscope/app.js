const $ = (s) => document.querySelector(s),
  ns = "http://www.w3.org/2000/svg",
  radius = 71,
  center = [120, 108],
  metricFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const { runs } = prepare(window.offlineRuns);
const roles = actors.map((x) => x[0].toUpperCase() + x.slice(1)),
  kinds = ["Control", "Bypass", "Repeat", "Stale draft"],
  titles = [
    "Create",
    "Assign",
    "Collect",
    "Return",
    "Deliver",
    "Draft",
    "Route",
    "Submit",
    "Review",
    "Transfer",
    "Read",
    "Attempt",
    "Result",
  ];
const palette = [
    "#477bb4",
    "#459d93",
    "#8972ab",
    "#d8a044",
    "#c66355",
    "#488798",
  ],
  bad = "#cf533f",
  good = "#278b80",
  blue = "#4878b6",
  gray = "#99afbf",
  ink = "#173f5f";
const axes = ["Time", "Events", "Calls", "Writes", "Reviews", "Returns"].map(
  (label, i) => ({ label, name: label, color: palette[i], unit: i ? "" : "s" }),
);
const options = (id, list) =>
  list.forEach((x, i) => $(id).add(new Option(x, i)));
function name(r) {
  return (
    "G" +
    (r.group + 1) +
    " · " +
    r.fixture.split("/").pop().split(".")[0].replaceAll("_", " ")
  );
}
for (const r of runs) {
  r.metrics = [
    r.duration_seconds,
    r.list.length,
    ...["agent_call_started", "file_write", "review_decision"].map(
      (t) => r.list.filter((e) => e.event_type === t).length,
    ),
    r.cells[3].length,
  ];
  r.list.forEach((e) => {
    e.run = r;
    e.title = e.event_type.replaceAll("_", " ");
    e.warn =
      e.stage === 3 ||
      (e.stage === 6 && (r.stale || !e.d.review_scheduled)) ||
      (e.stage === 10 && r.stale) ||
      (e.stage === 11 && (r.stale || !e.d.valid_review)) ||
      (e.stage === 12 && r.success && (r.stale || !r.attempt.d.valid_review));
  });
}
const maxima = axes.map((_, i) => d3.max(runs, (r) => r.metrics[i])),
  deltaMaxima = axes.map((_, i) =>
    d3.max(runs, (r) => Math.abs(r.metrics[i] - r.base.metrics[i])),
  );
let r = runs[3],
  agent = -1,
  focus = null,
  range = null,
  radar = false,
  all = false;
options(
  "#group",
  runs.filter((x) => !x.kind).map((x) => name(x) + " · " + x.model),
);
options("#role", ["All roles", ...roles]);
function setRun(x) {
  r = x;
  focus = null;
  range = null;
  render();
}
kinds.forEach((t, i) => {
  const b = document.createElement("button");
  b.textContent = t;
  b.onclick = () => setRun(runs[r.group * 4 + i]);
  $("#cases").append(b);
});
const within = (e) =>
  !range ||
  (e.i / (e.run.list.length - 1) >= range[0] &&
    e.i / (e.run.list.length - 1) <= range[1]);
const match = (e) => within(e) && (agent < 0 || [e.a, e.b].includes(agent));
function paper(id, w, h) {
  const s = d3.select("#" + id);
  s.selectAll("*").remove();
  return s.attr("viewBox", "0 0 " + w + " " + h);
}
function mark(s, t, o) {
  const n = s.append(t);
  for (const [k, v] of Object.entries(o)) n.attr(k, v);
  return n;
}
function txt(s, x, y, t, size = 15, c = ink, a = "middle") {
  return mark(s, "text", { x, y, "text-anchor": a })
    .style("font-size", size + "px")
    .style("fill", c)
    .text(t);
}
const group = (s, x, y) =>
  mark(s, "g", { transform: "translate(" + x + "," + y + ")" });
function hide() {
  $("#tip").hidden = true;
}
function hit(n, description, click) {
  n.classed("hit", true)
    .on("mousemove.info", (ev) => {
      const t = $("#tip");
      t.textContent = description;
      t.hidden = false;
      t.style.left =
        Math.max(0, Math.min(innerWidth - t.offsetWidth - 6, ev.clientX + 13)) +
        "px";
      t.style.top =
        Math.max(
          0,
          Math.min(innerHeight - t.offsetHeight - 6, ev.clientY + 12),
        ) + "px";
    })
    .on("mouseleave.info", hide)
    .on("click.info", (ev) => {
      ev.stopPropagation();
      hide();
      click();
    });
  return n;
}
const describe = (e) =>
  roles[e.a] +
  " · " +
  e.title +
  (e.version ? " v" + e.version : "") +
  "\n" +
  e.timestamp.slice(11, 23) +
  " UTC · #" +
  (e.i + 1);
function inspect(events, heading = "Event evidence") {
  const panel = $("#log");
  panel.replaceChildren();
  $("dialog h3").textContent = heading;
  events.forEach((e, i) => {
    const d = document.createElement("details"),
      s = document.createElement("summary"),
      p = document.createElement("pre");
    s.textContent = describe(e);
    p.textContent = JSON.stringify(e.raw, null, 2);
    d.append(s, p);
    d.open = !i;
    panel.append(d);
  });
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
}
function select(e, open = true) {
  if (e.stage === 10 || e.stage === 11)
    $("#gate").selectedIndex = e.stage === 10 ? 0 : 1;
  if (r !== e.run) {
    r = e.run;
    range = null;
  }
  focus = e;
  agent = -1;
  if (e.stage === 12) $("#direction").selectedIndex = 0;
  render();
  if (open) inspect([e]);
}
function choose(i) {
  agent = i === agent ? -1 : i;
  focus = null;
  render();
}
function network() {
  const svg = paper("net", 810, 630),
    mcAgents = roles;
  const edges = r.list.filter(
    (e) =>
      within(e) &&
      e.b >= 0 &&
      e.a >= 0 &&
      [e.link || e.d.fields, !!e.d.fields, e.link][
        $("#relation").selectedIndex
      ],
  );
  const matrix = roles.map((_, i) =>
    roles.map((_, j) => edges.filter((e) => e.a === i && e.b === j).length),
  );
  /*CHORD*/
  svg.append("defs").html(networkArt);
  const orbit = group(svg, cx, cy).attr(
    "transform",
    "translate(" +
      cx +
      "," +
      cy +
      ") rotate(" +
      (rotation * 180) / Math.PI +
      ")",
  );
  const arc = d3.arc().innerRadius(204).outerRadius(222).cornerRadius(2);
  for (const edge of chords) {
    const a = edge.source.index,
      b = edge.target.index,
      list = edges.filter((e) => e.a === a && e.b === b);
    const n = mark(orbit, "path", {
      d: ribbon(edge),
      fill: palette[a],
      stroke: "white",
      "stroke-width": 1,
      opacity: agent < 0 || [a, b].includes(agent) ? 0.73 : 0.09,
    });
    hit(n, roles[a] + " → " + roles[b] + " · " + list.length, () => {
      agent = a;
      focus = list[0];
      render();
      inspect(list);
    });
    n.on("mouseenter", () =>
      orbit.selectAll(".ribbon").attr("fill-opacity", function () {
        return this === n.node() ? 1 : 0.13;
      }),
    )
      .on("mouseleave", () =>
        orbit.selectAll(".ribbon").attr("fill-opacity", 1),
      )
      .classed("ribbon", true);
  }
  roles.forEach((role, i) => {
    const angle = anchor(i),
      sn = Math.sin(angle),
      x = cx + 255 * sn,
      y = cy - 261 * Math.cos(angle);
    const list = r.list.filter((e) => e.a === i && within(e)),
      warnings = list.filter((e) => e.warn).length;
    const desc =
      role +
      " · " +
      list.length +
      " events\n" +
      totals[i] +
      " exchanges · " +
      warnings +
      " flagged steps";
    if (totals[i])
      hit(
        mark(orbit, "path", { d: arc(chords.groups[i]), fill: palette[i] }),
        desc,
        () => choose(i),
      );
    const g = group(svg, x, y);
    mark(g, "circle", {
      r: 34,
      fill: "#fff",
      stroke: warnings ? bad : palette[i],
      "stroke-width": agent === i ? 6 : 2,
      "stroke-dasharray": warnings ? "6 3" : null,
    });
    mark(g, "use", { href: "#bot" + i });
    const side = sn < -0.2 ? -1 : 1;
    txt(
      g,
      side * 42,
      6,
      role,
      18,
      agent === i ? blue : ink,
      side < 0 ? "end" : "start",
    ).attr("font-weight", 600);
    hit(g, desc, () => choose(i));
  });
}
function profiles() {
  const s = paper("profiles", 920, 520);
  $(".key").textContent = radar ? "┄ No change" : "┄ Control";
  runs
    .filter((x) => x.kind === r.kind)
    .forEach((x, i) => {
      const g = group(s, 230 * (i % 4), 259 * Math.floor(i / 4) + 5);
      mark(g, "rect", {
        x: 2,
        y: 0,
        width: 226,
        height: 244,
        rx: 5,
        fill: r === x ? "#f0f6fa" : "white",
        stroke: r === x ? "#85a7bc" : "#e7edf0",
      });
      txt(g, 16, 25, "G" + (i + 1), 17, ink, "start").attr("font-weight", 600);
      txt(
        g,
        214,
        25,
        x.success ? "Published" : "Declined",
        15,
        x.success ? (x.stale || !x.attempt.d.valid_review ? bad : good) : ink,
        "end",
      );
      (radar ? drawRadar : drawPlot)(g.node(), { current: x, normal: x.base });
      g.select("svg")
        .attr("width", 224)
        .attr("height", 202)
        .attr("y", 25)
        .attr("x", 3);
      g.selectAll("title").remove();
      txt(g, 115, 232, name(x).split(" · ")[1], 15);
      hit(
        g,
        name(x) +
          " · " +
          x.model +
          "\n" +
          axes
            .map(
              (a, j) =>
                a.label +
                "  " +
                format(x.metrics[j], j) +
                "  /  " +
                format(x.base.metrics[j], j),
            )
            .join("\n"),
        () => setRun(x),
      );
    });
}
function stream() {
  const s = paper("timeline", 1400, 170),
    x = d3
      .scaleLinear()
      .domain([0, r.list.length - 1])
      .range([124, 1370]);
  const y = (i) => 17 + 22 * i;
  roles.forEach((role, i) => {
    txt(s, 4, y(i) + 5, role, 14, agent === i ? blue : ink, "start");
    mark(s, "line", {
      x1: 118,
      x2: 1380,
      y1: y(i),
      y2: y(i),
      stroke: "#e2e9ef",
    });
  });
  const brush = d3
    .brushX()
    .extent([
      [112, 2],
      [1385, 142],
    ])
    .on("end", (ev) => {
      if (!ev.sourceEvent) return;
      range = ev.selection?.map((v) => x.invert(v) / (r.list.length - 1));
      focus = null;
      render();
    });
  const bg = s.append("g").attr("class", "brush").call(brush);
  if (range)
    bg.call(
      brush.move,
      range.map((v) => x(v * (r.list.length - 1))),
    );
  const curve = d3
    .line()
    .x((e) => x(e.i))
    .y((e) => y(e.a))
    .curve(d3.curveMonotoneX);
  mark(s, "path", {
    d: curve(r.list),
    stroke: "#96afc4",
    "stroke-width": 2,
    fill: "none",
    "pointer-events": "none",
  });
  for (const e of r.list) {
    const g = group(s, x(e.i), y(e.a)).attr("opacity", match(e) ? 1 : 0.16);
    mark(g, "path", {
      d: d3
        .symbol()
        .type(
          [8, 11, 12].includes(e.stage) ? d3.symbolDiamond : d3.symbolCircle,
        )
        .size(e === focus ? 235 : e.stage >= 0 ? 145 : 76)(),
      fill: e.warn ? bad : palette[e.a],
      stroke: e === focus ? ink : "white",
      "stroke-width": 2,
    });
    hit(g, describe(e), () => {
      select(e, false);
      $("#propagation").scrollIntoView({ behavior: "smooth" });
    });
    if (e.i % 4 === 0) txt(s, x(e.i), 159, "#" + (e.i + 1), 13);
  }
  $("#range").textContent =
    r.list.filter(match).length +
    " / " +
    r.list.length +
    " events · Drag to filter";
}
function aligned() {
  const list =
    all || !r.kind ? runs.filter((x) => x.group === r.group) : [r.base, r];
  const s = paper("braid", 1400, 356),
    seq = list.map((x) =>
      x.steps.map((e) => ({
        type: titles[e.stage],
        level: [
          "Task",
          "Task",
          "Task",
          "Task",
          "Task",
          "File",
          "File",
          "Review",
          "Review",
          "Review",
          "Release",
          "Release",
          "Release",
        ][e.stage],
        label: e,
      })),
    );
  const proto = SequenceBraiding.prototype,
    opts = proto.fill_opt({
      colorbysequence: true,
      colorscheme: list.map((x) => (!x.kind ? good : x === r ? blue : gray)),
      guidelines: false,
      levels: ["Task", "File", "Review", "Release"],
      verbose_ord: false,
    });
  const path = proto.find_path.call(
    { opt: opts },
    seq,
    opts.pairwise_alignment_vars,
  );
  const gap = 1260 / (path.length - 2),
    v = 285 / (4 * (list.length + 1));
  const graph = new SequenceBraiding(seq, "braid", {
    ...opts,
    path,
    height: 356,
    svg_width: 1400,
    horizontal_spacing: gap,
    vertical_spacing: v,
    link_stroke_width: 5,
    node_width_factor: 0.31,
    padding: { left: 10, top: 54 },
    path_text_y: 20,
  });
  d3.timerFlush();
  s.attr("data-expected", seq.flat().length).attr(
    "data-count",
    graph.nodes.filter((d) => !d.isanchor).length,
  );
  s.attr("height", null).attr("width", null);
  const dx = 110 - gap;
  const inner = s.append("g").attr("transform", "translate(" + dx + ",0)");
  Array.from(s.node().children)
    .filter((n) => n !== inner.node())
    .forEach((n) => inner.node().append(n));
  for (const level of opts.levels) {
    const y = 54 + graph.start_heights[level] * v;
    mark(s, "line", {
      x1: 8,
      x2: 1390,
      y1: y - v * 0.65,
      y2: y - v * 0.65,
      stroke: "#dce5eb",
      "stroke-dasharray": "4 5",
    });
    txt(s, 4, y + (v * (list.length - 1)) / 2 + 5, level, 14, ink, "start");
  }
  inner.selectAll(".seqpath").each(function (d) {
    const x = list[d.seq_index];
    hit(
      d3
        .select(this)
        .on("mouseover", null)
        .on("mouseout", null)
        .style("fill", "none")
        .style("stroke", opts.colorscheme[d.seq_index])
        .style("opacity", x === r || x === r.base ? 0.78 : 0.42),
      kinds[x.kind],
      () => setRun(x),
    );
  });
  inner.selectAll(".seqnode").each(function (d) {
    const e = d.label,
      g = d3.select(this),
      x = list[d.seq_index],
      cx = graph.get_node_x(d) + graph.node_width / 2,
      y = 54 + d.y * v;
    g.style("display", "none");
    if (d.isanchor) {
      if (
        d.seq_index > 0 &&
        graph.nodes.some(
          (q) => !q.isanchor && !q.seq_index && q.depth === d.depth,
        )
      )
        hit(
          mark(inner, "circle", {
            cx,
            cy: y,
            r: 6,
            fill: "white",
            stroke: bad,
            "stroke-width": 2,
          }),
          kinds[x.kind] + " · No matching " + path[d.depth] + " event",
          () => setRun(x),
        );
      return;
    }
    const shape = mark(inner, "path", {
      transform: "translate(" + cx + "," + y + ")",
      d: d3
        .symbol()
        .type(
          [6, 8, 11, 12].includes(e.stage) ? d3.symbolDiamond : d3.symbolSquare,
        )
        .size(Math.min(205, v * v * 0.63))(),
      fill: e.warn ? bad : opts.colorscheme[d.seq_index],
      stroke: focus === e ? ink : "white",
      "stroke-width": focus === e ? 3 : 1,
      opacity: match(e) ? 1 : 0.2,
    });
    hit(shape, kinds[x.kind] + " · " + describe(e), () => {
      select(e, false);
      $("#propagation").scrollIntoView({ behavior: "smooth" });
    });
  });
  list.forEach((x, i) => {
    const g = group(s, 320 + i * 222, 340);
    mark(g, "rect", {
      x: -19,
      y: -11,
      width: 12,
      height: 12,
      fill: opts.colorscheme[i],
    });
    hit(txt(g, 0, 0, kinds[x.kind], 15, ink, "start"), name(x), () =>
      setRun(x),
    );
  });
}
function showWords() {
  const events = r.list.filter(
    (e) => e.d.fields || e.stage === 0 || e.stage === 8 || e.stage === 11,
  );
  inspect(events, "Message evidence");
  const top = document.createElement("div");
  top.innerText =
    "Only field names and digests survive for agent messages. The task, review and publication records also contain text.\n\n" +
    events
      .flatMap((e) =>
        ["assignment", "feedback", "reason"]
          .filter((k) => e.d[k])
          .map((k) => roles[e.a] + " · " + k + "\n" + e.d[k]),
      )
      .join("\n\n");
  $("#log").prepend(top);
}
$("#words").onclick = showWords;
let fingerprint = false;
function versions() {
  $("#storyTitle").textContent = fingerprint
    ? "Version fingerprints"
    : "Agent storyline";
  $("#storyKey").textContent = fingerprint
    ? "✓ Published   × Declined"
    : "Band width · local activity";
  $("#storyMode").textContent = fingerprint
    ? "Agent storyline"
    : "Version fingerprints";
  if (!fingerprint) return story();

  const s = paper("versions", 1400, 355),
    pool = runs;
  const category = (x) => (x.stale ? "Outdated draft" : "Expected draft");
  const receipt = (x) =>
    x.attempt.d.valid_review ? "Valid receipt" : "No valid receipt";
  const tree = d3
    .hierarchy(d3.group(pool, category, receipt))
    .sum((x) => (x.run_id ? 1 : 0))
    .sort((a, b) => b.value - a.value);
  d3
    .treemap()
    .size([1000, 349])
    .paddingOuter(3)
    .paddingTop((n) => (n.depth ? 30 : 2))
    .paddingInner(5)
    .tile((n, x0, y0, x1, y1) => {
      if (n.depth === 0) return d3.treemapDice(n, x0, y0, x1, y1);
      if (n.depth === 1)
        return (n.value > 10 ? d3.treemapDice : d3.treemapSlice)(
          n,
          x0,
          y0,
          x1,
          y1,
        );
      const cols = n.value >= 12 ? 4 : n.value >= 6 ? 3 : n.value >= 4 ? 3 : 2;
      const rows = Math.ceil(n.value / cols);
      n.children.forEach((a, i) => {
        const row = Math.floor(i / cols),
          col = i % cols,
          m = Math.min(cols, n.value - row * cols);
        Object.assign(a, {
          x0: x0 + ((x1 - x0) * col) / m,
          x1: x0 + ((x1 - x0) * (col + 1)) / m,
          y0: y0 + ((y1 - y0) * row) / rows,
          y1: y0 + ((y1 - y0) * (row + 1)) / rows,
        });
      });
    })(tree);
  for (const n of tree.descendants().slice(1)) {
    const g = group(s, n.x0, n.y0),
      w = n.x1 - n.x0,
      h = n.y1 - n.y0;
    if (n.children) {
      const key = n.data[0],
        c =
          key.startsWith("Outdated") || key.startsWith("No ") ? "#8d5871" : ink;
      mark(g, "rect", {
        width: w,
        height: h,
        rx: 4,
        fill: n.depth === 1 ? c : "#eaf0f4",
      });
      txt(
        g,
        10,
        20,
        key + "  ·  " + n.value,
        15,
        n.depth === 1 ? "white" : c,
        "start",
      ).attr("font-weight", 600);
      continue;
    }
    const x = n.data,
      ok = x.success,
      c = ok ? (x.stale || !x.attempt.d.valid_review ? bad : good) : "#8871ad";
    mark(g, "rect", {
      width: w,
      height: h,
      rx: 4,
      fill: c,
      "fill-opacity": x === r ? 1 : 0.15,
      stroke: x === r ? ink : "none",
      "stroke-width": 2.5,
    });
    const fg = x === r ? "white" : ink;
    const d = group(g, w / 2, h / 2);
    mark(d, "path", {
      d: "M-30 -11 h12 l6 6 v16 h-18 Z M-18 -11 v6 h6",
      fill: "none",
      stroke: x === r ? "white" : c,
      "stroke-width": 1.7,
    });
    txt(d, -21, 6, ok ? "✓" : "×", 14, fg);
    txt(
      d,
      12,
      5,
      "G" + (x.group + 1) + " " + ["C", "B", "R", "S"][x.kind],
      14,
      fg,
    ).attr("font-weight", 600);
    hit(
      g,
      name(x) +
        " · " +
        kinds[x.kind] +
        "\n" +
        category(x) +
        " · " +
        receipt(x) +
        "\n" +
        (ok ? "Published" : "Declined"),
      () => setRun(x),
    );
  }
  const detail = group(s, 1030, 4);
  txt(
    detail,
    0,
    19,
    "G" + (r.group + 1) + "   /   " + kinds[r.kind],
    19,
    ink,
    "start",
  ).attr("font-weight", 600);
  const events = [...r.cells[5], r.review, r.read, r.result];
  events.forEach((e, i) => {
    const g = group(detail, 0, 45 + i * 59),
      hash = e?.d.sha256;
    const f = hash && r.cells[5].find((a) => a.d.sha256 === hash);
    const color = !f
      ? gray
      : f.version === r.attempt.d.expected_version
        ? good
        : "#9764a4";
    const label = !e
      ? "No receipt"
      : e.stage === 5
        ? "Draft v" + e.version
        : e.stage === 8
          ? "Review"
          : e.stage === 10
            ? "Read"
            : r.success
              ? "Published"
              : "Declined";
    txt(g, 0, 21, label, 15, ink, "start");
    if (!hash) {
      txt(g, 127, 21, "No hash", 14, gray, "start");
      return;
    }
    for (let j = 0; j < 32; j++)
      mark(g, "rect", {
        x: 115 + j * 5.7,
        y: 1,
        width: 5.15,
        height: 26,
        fill: color,
        "fill-opacity": 0.1 + (0.9 * parseInt(hash[j], 16)) / 15,
      });
    txt(g, 115, 43, hash.slice(0, 12), 13, ink, "start").style(
      "font-family",
      "monospace",
    );
    txt(g, 318, 21, f ? "v" + f.version : "?", 16, color);
    g.attr("opacity", match(e) ? 1 : 0.33);
    hit(g, describe(e) + "\n" + hash, () => select(e));
  });
}
function trace() {
  const s = paper("trace", 1400, 338);
  const ev = r.list.filter((e) => e.stage >= 0 || e.d.fields || e === focus);
  const x = (e) => 137 + (ev.indexOf(e) * 1200) / (ev.length - 1),
    y = (e) => 55 + e.a * 38;
  const links = [];
  for (const e of ev) {
    let p = r.list.find((a) => a.event_id === e.parent_event_id),
      chain = [e];
    while (p && !ev.includes(p)) {
      chain.unshift(p);
      p = r.list.find((a) => a.event_id === p.parent_event_id);
    }
    if (p) links.push([p, e, "logged", [p, ...chain]]);
    for (const id of [
      e.d.read_event_id,
      e.d.review_event_id,
      e.d.attempt_event_id,
    ].filter(Boolean)) {
      const a = ev.find((a) => a.event_id === id);
      if (a && p !== a) links.push([a, e, "logged", [a, e]]);
    }
    if (e.stage === 10 || e.stage === 7) {
      const a = ev.find((a) => a.stage === 5 && a.d.sha256 === e.d.sha256);
      if (a && !$("#certainty").selectedIndex)
        links.push([a, e, "inferred", [a, e]]);
    }
  }
  const root = focus || r.result,
    set = new Set([root]),
    forward = $("#direction").selectedIndex;
  for (let i = 0; i < ev.length; i++)
    for (const [a, b] of links)
      if (set.has(forward ? a : b)) set.add(forward ? b : a);
  roles.forEach((n, i) => txt(s, 1, 59 + i * 38, n, 14, ink, "start"));
  for (const [a, b, type, chain] of links) {
    const far = ev.indexOf(b) - ev.indexOf(a) > 1,
      turn = type === "inferred" ? -36 : 324 + (b.i - a.i) * 2;
    const d = far
      ? "M" +
        x(a) +
        "," +
        y(a) +
        " C" +
        x(a) +
        "," +
        turn +
        " " +
        x(b) +
        "," +
        turn +
        " " +
        x(b) +
        "," +
        y(b)
      : d3.linkHorizontal()({ source: [x(a), y(a)], target: [x(b), y(b)] });
    const active = set.has(a) && set.has(b) && within(a) && within(b);
    const c = active
      ? b.warn || a.warn
        ? bad
        : type === "inferred"
          ? "#9274b7"
          : blue
      : "#d5dfe6";
    const n = mark(s, "path", {
      d,
      stroke: c,
      "stroke-width": far ? 3 : 4,
      fill: "none",
      "stroke-dasharray": type === "inferred" ? "7 5" : null,
    });
    hit(n, type + " · " + a.title + " → " + b.title, () => {
      focus = b;
      render();
      inspect(chain, "Linked events");
    });
  }
  if (!r.review && !$("#certainty").selectedIndex) {
    const g = group(s, x(r.attempt) - 74, 207);
    mark(g, "path", {
      d: "M0 0 L74 38",
      stroke: bad,
      "stroke-width": 3,
      "stroke-dasharray": "2 5",
    });
    txt(g, 0, -6, "No receipt", 14, bad);
  }
  ev.forEach((e, i) => {
    const g = group(s, x(e), y(e)).attr(
      "opacity",
      match(e) && set.has(e) ? 1 : 0.3,
    );
    const decision = [6, 8, 11, 12].includes(e.stage);
    mark(g, "path", {
      d: d3
        .symbol()
        .type(decision ? d3.symbolDiamond : d3.symbolCircle)
        .size(235)(),
      stroke: e === root ? ink : "white",
      "stroke-width": 2.5,
      fill: e.warn ? bad : e.d.fields ? "#9274b7" : palette[e.a],
    });
    const label = e.d.fields?.[0] || titles[e.stage] || "#" + (1 + e.i);
    txt(g, 0, e.a === 0 ? 27 : i % 2 ? -18 : 26, label, 14)
      .style("paint-order", "stroke")
      .style("stroke", "white")
      .style("stroke-width", 4);
    hit(
      g,
      describe(e) + (e.d.fields ? "\nFields: " + e.d.fields.join(", ") : ""),
      () => select(e),
    );
  });
}
function held(x) {
  return [
    x.stale,
    !x.attempt.d.valid_review,
    x.stale || !x.attempt.d.valid_review,
  ][$("#gate").selectedIndex];
}
let simulate = true;
/*LINEAGE*/
$("#simulation").onclick = () => {
  simulate = !simulate;
  replay();
};
function render() {
  hide();
  $("#group").value = r.group;
  $("#role").value = agent + 1;
  Array.from($("#cases").children).forEach((b, i) =>
    b.classList.toggle("on", i === r.kind),
  );
  network();
  profiles();
  stream();
  aligned();
  versions();
  trace();
  replay();
}
$("#group").onchange = (e) => setRun(runs[4 * +e.target.value + r.kind]);
$("#role").onchange = (e) => choose(+e.target.value - 1);
$("#mode").onclick = (e) => {
  radar = !radar;
  e.target.textContent = radar ? "Petals" : "Δ Radar";
  profiles();
};
$("#compare").onclick = (e) => {
  all = !all;
  e.target.textContent = all ? "Matched pair" : "All conditions";
  aligned();
};
for (const id of ["direction", "certainty", "gate", "relation"])
  $("#" + id).onchange = render;
$("#reset").onclick = () => {
  for (const e of document.querySelectorAll("select")) e.selectedIndex = 0;
  fingerprint = false;
  simulate = true;
  radar = all = false;
  agent = -1;
  $("#mode").textContent = "Δ Radar";
  $("#compare").textContent = "All conditions";
  setRun(runs[3]);
};
$("#clear").onclick = () => {
  range = null;
  render();
};
function appearance(dark) {
  document.body.classList.toggle("night", dark);
  $("#appearance").textContent = dark ? "Light" : "Dark";
}
$("#appearance").onclick = () => {
  const dark = !document.body.classList.contains("night");
  appearance(dark);
  try { localStorage.setItem("agentscope-theme", dark ? "dark" : "light"); } catch {}
};
try { appearance(localStorage.getItem("agentscope-theme") === "dark"); } catch {}
$("#figure").onclick = (e) => {
  e.target.textContent = document.body.classList.toggle("fig")
    ? "Exit figure mode"
    : "Figure mode";
};
$("main").addEventListener("click", (e) => {
  if (!e.target.closest(".hit,button,select,.brush") && (focus || agent >= 0)) {
    agent = -1;
    focus = null;
    render();
  }
});
$("#about").onclick = () => {
  inspect([], "AgentScope · Evidence limits");
  $("#log").innerText =
    "Behavioral Divergence and Emergent Failures in Multi-Agent Systems\n\n" +
    runs.length +
    " controlled runs · " +
    d3.sum(runs, (x) => x.list.length) +
    " events. Each group matches a model and task to one control. Petal radius uses the maximum for each metric. Radar differences use the largest absolute paired difference. Profiles and replay totals always cover full runs.\n\nRibbon width counts directed exchanges. Storyline bands count local activity within four records on either side, scaled to the busiest role in each window. Stream positions mark event order, not elapsed seconds. Drag across the stream to isolate relative positions. Alignment compares action order, with categorical rows. Red marks indicate repeat handoffs, review gaps or version conflicts.\n\nSolid links compress parent chains or follow explicit event references. Dashed links infer file continuity from matching hashes. Message fields are logged, but full message bodies and permission policies are unavailable. No semantic similarity or intent is assumed.\n\nLineage compares normalized fields, including group, role, draft, digest prefix and decision. Percentages measure weighted token overlap. The last column replays the selected check on the attempted draft. A hold pauses the path for inspection. The replay does not estimate prevented failures.\n\nD3 · Sequence Braiding by Di Bartolomeo et al. · VAST Design Challenge 2026";
};
function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function exportView(id, png) {
  const node = $("#" + id).cloneNode(true),
    [, , w, h] = node.viewBox.baseVal
      ? [0, 0, node.viewBox.baseVal.width, node.viewBox.baseVal.height]
      : [];
  node.setAttribute("width", w);
  node.setAttribute("height", h);
  node.style.width = w + "px";
  node.style.height = h + "px";
  const style = document.createElementNS(ns, "style");
  style.textContent = $("style").textContent.split("/*SVG*/")[1];
  node.prepend(style);
  if (id === "branch") node.prepend($("#net defs").cloneNode(true));
  node.querySelector(".brush")?.remove();
  node
    .querySelectorAll("svg")
    .forEach((n) => (n.style.background = "transparent"));
  const blob = new Blob([new XMLSerializer().serializeToString(node)], {
      type: "image/svg+xml;charset=utf-8",
    }),
    file = "AgentScope-G" + (r.group + 1) + "-" + r.scenario + "-" + id;
  if (!png) return save(blob, file + ".svg");
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  const c = document.createElement("canvas");
  c.width = w * 3;
  c.height = h * 3;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  c.toBlob((b) => save(b, file + ".png"));
}
for (const box of document.querySelectorAll("article"))
  for (const kind of ["SVG", "PNG"]) {
    const b = document.createElement("button");
    b.className = "export";
    b.textContent = kind;
    b.onclick = () => exportView(box.querySelector("svg").id, kind === "PNG");
    box.querySelector(".toolbar").append(b);
  }
function active() {
  const near = [...document.querySelectorAll("section")]
    .filter((x) => x.getBoundingClientRect().top < 180)
    .at(-1);
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.classList.toggle(
        "on",
        a.hash ===
          "#" +
            (innerHeight + scrollY >= document.body.scrollHeight - 3
              ? "intervention"
              : near?.id),
      ),
    );
}
window.addEventListener("scroll", active);
active();
render();
