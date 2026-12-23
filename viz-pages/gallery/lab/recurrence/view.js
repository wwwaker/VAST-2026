import { flag, replay, features, stages } from "./analysis.mjs";
const paper = new URLSearchParams(location.search).has("paper");
const $ = (s) => document.querySelector(s),
  el = (tag, txt) =>
    Object.assign(document.createElement(tag), { textContent: txt });
const stamp = (e) =>
  new Date(e.when * 1000).toISOString().slice(0, 19).replace("T", " ");
const day = (r) => stamp(r.post).slice(0, 10);
const actor = (e) => e.parties[0]?.split(":").pop() || "未知";
const title = (e) => stamp(e).slice(5) + "  #" + e.id + "  " + e.short_name;
const pct = (a, b) => (b ? +((100 * a) / b).toFixed(1) + "%" : "—");
let all,
  rows,
  selection,
  after = false,
  detail = false,
  page = 0,
  visible = [],
  selectedGroup = null;
const size = 6;
function tip(e, str) {
  const t = $("#tip");
  t.hidden = false;
  t.textContent = str;
  t.style.left =
    Math.max(0, Math.min(innerWidth - t.offsetWidth - 8, e.clientX + 13)) +
    "px";
  t.style.top =
    Math.max(0, Math.min(innerHeight - t.offsetHeight - 8, e.clientY + 14)) +
    "px";
}
function hide() {
  $("#tip").hidden = true;
}
function drawer(name, list, copy = "") {
  hide();
  $("h2").textContent = name;
  const box = $("#records");
  box.replaceChildren();
  for (const text of copy.split("\n").filter(Boolean))
    box.append(el("p", text));
  list.forEach((e, i) => {
    const node = el("details", "");
    node.append(el("summary", title(e)), el("pre", JSON.stringify(e, null, 2)));
    node.open = !i;
    box.append(node);
  });
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
}
$("#close").onclick = () => $("dialog").close();
function highlight(group) {
  document
    .querySelectorAll(
      "#braid .seqpath,#braid .seqnode,#time .mark,nav button[data-id]",
    )
    .forEach((n) => {
      n.style.opacity =
        !group || group.some((r) => r.id === Number(n.dataset.id))
          ? n.dataset.opacity || 1
          : 0.12;
    });
}
function choose(list, group = null) {
  selection = list;
  selectedGroup = group;
  page = 0;
  draw();
}
function add(r) {
  if (!selection.includes(r)) choose([r, ...selection]);
  else {
    page = Math.floor(selection.indexOf(r) / size);
    braid();
    highlight([r]);
  }
}
function history() {
  const svg = d3.select("#time");
  svg.selectAll("*").remove();
  const w = $("#time").clientWidth;
  if (
    !w ||
    !$("#start").value ||
    !$("#end").value ||
    $("#start").value > $("#end").value
  )
    return;
  const x = d3
    .scaleUtc()
    .domain([
      new Date($("#start").value),
      new Date(+new Date($("#end").value) + 86400000),
    ])
    .range([24, w - 24]);
  svg
    .append("g")
    .attr("transform", "translate(0,41)")
    .call(
      d3
        .axisBottom(x)
        .tickValues(
          d3.utcDay.range(
            ...x.domain(),
            Math.max(
              1,
              Math.ceil(
                (((x.domain()[1] - x.domain()[0]) / 86400000) * 62) / w,
              ),
            ),
          ),
        )
        .tickFormat(d3.utcFormat("%m/%d"))
        .tickSize(4),
    )
    .selectAll("path,line")
    .attr("stroke", "#45647f");
  let last = -Infinity,
    lane = 0;
  for (const r of rows) {
    const pos = x(r.post.when * 1000);
    if (r.suspect) {
      lane = pos - last < 110 ? 1 - lane : 0;
      last = pos;
    }
    const mark = svg
      .append("g")
      .attr("class", "mark")
      .attr("data-id", r.id)
      .attr(
        "transform",
        "translate(" + pos + "," + (r.suspect ? 8 + lane * 15 : 34) + ")",
      );
    mark
      .append("path")
      .attr(
        "d",
        d3
          .symbol()
          .type(r.suspect ? d3.symbolDiamond : d3.symbolCircle)
          .size(r.suspect ? 92 : 22),
      )
      .attr("fill", r.color);
    if (r.suspect)
      mark
        .append("text")
        .text(r.name)
        .attr("x", pos > w - 125 ? -10 : 10)
        .attr("text-anchor", pos > w - 125 ? "end" : "start")
        .attr("y", 1)
        .style("fill", r.color)
        .style("font-weight", 700);
    mark
      .on("click", () => add(r))
      .on("mousemove", () => {
        highlight([r]);
        tip(d3.event, title(r.post) + "\n" + r.name);
      })
      .on("mouseleave", () => {
        hide();
        highlight();
      });
  }
  $("#count").textContent = " / " + rows.length;
}
function braid() {
  const nav = $("nav"),
    box = $("#scroll"),
    svg = $("#braid");
  visible = selection.slice(page * size, (page + 1) * size);
  nav.replaceChildren();
  svg.replaceChildren();
  box.scrollLeft = 0;
  box.scrollTop = 0;
  if (selection.length > size) {
    const next = el(
      "button",
      page + 1 + " / " + Math.ceil(selection.length / size) + " ›",
    );
    next.onclick = () => {
      page = (page + 1) % Math.ceil(selection.length / size);
      braid();
    };
    nav.append(next);
  }
  for (const r of visible) {
    const b = el("button", r.name);
    b.dataset.id = r.id;
    b.style.setProperty("--case", r.color);
    const x = el("i", "×");
    b.append(x);
    b.title = r.dispatch + " 次派发 · 点击查证据，× 移出比较";
    b.onclick = (e) =>
      e.target === x
        ? choose(selection.filter((a) => a !== r))
        : drawer(r.name, r.events);
    b.onmouseenter = () => highlight([r]);
    b.onmouseleave = () => highlight();
    nav.append(b);
  }
  if (!box.clientWidth) return;
  if (!visible.length) {
    nav.append(el("span", "暂无案例"));
    return;
  }
  const seq = visible.map((r) => stages(r, detail)),
    n = visible.length;
  const levels = ["文件", "任务", "发布", "清理"].filter((l) =>
    seq.some((a) => a.some((d) => d.level === l)),
  );
  const max = Math.max(...seq.map((a) => a.length));
  const space = Math.max(
    detail ? 83 : 63,
    (box.clientWidth - 43) / (max + 0.65),
  );
  const h = Math.max(box.clientHeight - 2, levels.length * (n + 1) * 13 + 56);
  const v = Math.min(34, (h - 56) / (levels.length * (n + 1)));
  const g = new SequenceBraiding(seq, "braid", {
    levels,
    colorbysequence: true,
    colorscheme: visible.map((r) => r.color),
    height: h,
    svg_width: box.clientWidth,
    horizontal_spacing: space,
    vertical_spacing: v,
    padding: { top: 42, left: 13 },
    path_text_y: 16,
    node_width_factor: detail
      ? Math.min(0.74, 64 / space)
      : Math.min(0.48, 32 / space),
    link_stroke_width: Math.min(v * 0.36, 7),
    link_opacity: 0.86,
    fontSize: "12px",
    catmullromvalue: 0.7,
    verbose_ord: false,
    max_iterations: detail ? 4 : 16,
  });
  d3.timerFlush();
  const width = Math.max(box.clientWidth, (g.path.length - 1.2) * space);
  svg.setAttribute("width", width);
  const S = d3.select(svg);
  S.selectAll(".level-guideline").attr("stroke", "#2a455e");
  const real = g.nodes.filter((a) => !a.isanchor);
  const at = (depth) => real.filter((a) => a.depth === depth);
  const filter = $("#filter").selectedIndex;
  const shared = (d) => at(d).length === n;
  const gate = real.find((d) => d.type === "发帖");
  const boundary = gate && g.get_node_x(gate) + g.node_width / 2;
  const held = visible.some((r) => flag(r.post)) && after;
  if (held && gate) {
    S.insert("rect", ":first-child")
      .attr("x", boundary - space * 0.44)
      .attr("y", 0)
      .attr("width", space * 0.88)
      .attr("height", h)
      .attr("fill", "#ff875e20");
    S.append("line")
      .attr("x1", boundary)
      .attr("x2", boundary)
      .attr("y1", 23)
      .attr("y2", h)
      .attr("stroke", "#ff875e")
      .attr("stroke-dasharray", "4 3");
  }
  function showColumn(depth) {
    const group = at(depth);
    highlight(group.map((a) => visible[a.seq_index]));
    drawer(
      g.path[depth] + " · " + group.length + " 案",
      group.flatMap((a) => a.label),
      group
        .map((a) => visible[a.seq_index].name + "　" + a.label.length + " 条")
        .join("\n"),
    );
  }
  S.selectAll(".path_top_text").each(function (_, i) {
    const d = i + 1;
    if (held && d === gate.depth) {
      this.textContent = visible.every((r) => flag(r.post))
        ? "待复核"
        : "发布复核";
      this.style.fill = "#ffac87";
    }
    if (filter && shared(d) !== (filter === 1)) this.style.opacity = 0.18;
    this.onclick = () => showColumn(d);
  });
  S.selectAll(".seqpath").each(function (d) {
    const r = visible[d.seq_index],
      path = d3.select(this);
    this.dataset.id = r.id;
    this.dataset.opacity = 0.83;
    path
      .on("mouseover", null)
      .on("mouseout", null)
      .style("stroke", r.color)
      .style("fill", "none")
      .style("opacity", 0.83);
    if (after && flag(r.post) && gate) {
      const ghost = this.cloneNode(true);
      ghost.removeAttribute("id");
      ghost.classList.remove("seqpath");
      ghost.style.cssText =
        "stroke:" +
        r.color +
        ";stroke-dasharray:4 5;opacity:.24;fill:none;stroke-width:3px;pointer-events:none";
      this.before(ghost);
      this.style.clipPath = "inset(0 " + (width - boundary) + "px 0 0)";
    }
    this.onmousemove = (e) => {
      highlight([r]);
      tip(
        e,
        r.name + " · " + r.events.length + " 条相关记录\n" + title(r.post),
      );
    };
    this.onmouseleave = () => {
      hide();
      highlight();
    };
    this.onclick = () => {
      highlight([r]);
      this.onmouseleave = hide;
    };
  });
  S.selectAll(".seqnode").each(function (d) {
    if (d.isanchor) {
      this.style.display = "none";
      return;
    }
    const r = visible[d.seq_index],
      ev = d.label[0],
      isHeld = after && flag(r.post);
    const muted =
      (filter && shared(d.depth) !== (filter === 1)) ||
      (isHeld && d.depth > gate.depth);
    this.dataset.id = r.id;
    this.dataset.opacity = muted ? 0.15 : 1;
    this.style.opacity = this.dataset.opacity;
    if (isHeld && d.type === "发帖") this.setAttribute("fill", "#ff875e");
    this.parentElement.append(this);
    this.onmousemove = (e) =>
      tip(
        e,
        r.name +
          " · " +
          d.type +
          " × " +
          d.label.length +
          "\n" +
          title(ev) +
          "\n" +
          actor(ev) +
          "  " +
          (ev.details.target || ev.details.args?.path || ""),
      );
    this.onmouseleave = hide;
    this.onclick = () => {
      if (shared(d.depth) && n > 1) showColumn(d.depth);
      else drawer(r.name + " · " + d.type, d.label);
    };
    if (detail || d.label.length > 1)
      S.append("text")
        .attr("x", g.get_node_x(d) + g.node_width / 2)
        .attr("y", 42 + d.y * v + 3.5)
        .attr("text-anchor", "middle")
        .attr("font-size", 10)
        .attr("fill", paper ? "#ffffff" : "#07121f")
        .attr("pointer-events", "none")
        .attr("opacity", this.dataset.opacity)
        .text(detail ? "#" + ev.id : d.label.length);
  });
}
function matrix() {
  const box = $("#matrix"),
    u = UpSetJS;
  const stat = (list) => {
    const hits = list.filter((r) => r.suspect).length;
    $("#numbers").textContent = "◆ " + hits + "　 ● " + (list.length - hits);
  };
  stat(selectedGroup?.elems || rows);
  if (!rows.length || !box.clientWidth) {
    box.style.visibility = "hidden";
    return;
  }
  box.style.visibility = "visible";
  const sets = u.extractSets(rows);
  const combinations = u.generateCombinations(sets, {
    type: "distinctIntersection",
    min: 1,
  });
  const score = (c) =>
    c.elems.filter((r) => ($("#sort").selectedIndex ? !r.suspect : r.suspect))
      .length;
  combinations.sort((a, b) => score(b) - score(a));
  function render(selection) {
    u.render(box, {
      sets,
      combinations,
      width: box.clientWidth,
      height: box.clientHeight,
      theme: paper ? "light" : "dark",
      backgroundColor: paper ? "#fff" : "#0b1b2c",
      alternatingBackgroundColor: paper ? "#eff5fa" : "#10263a",
      strokeColor: "#7998b1",
      valueTextColor: paper ? "#243e57" : "#e8f1f9",
      hoverHintColor: paper ? "#d6e7f3" : "#23435c",
      color: paper ? "#4174ac" : "#80bffa",
      textColor: paper ? "#304c63" : "#d7e6f5",
      selectionColor: "#ffc070",
      notMemberColor: paper ? "#dce6ee" : "#304d65",
      widthRatios: [0.26, 0.29],
      heightRatios: [0.32],
      selection,
      setName: "特征样本数",
      combinationName: "交集数",
      exportButtons: false,
      fontSizes: { setLabel: "12px", chartLabel: "11px", axisTick: "10px" },
      onHover: (s) => {
        stat(s?.elems || selectedGroup?.elems || rows);
        highlight(s?.elems);
        render(s || selectedGroup);
      },
      onClick: (s) =>
        choose(s ? [...s.elems] : rows.filter((r) => r.suspect), s),
    });
  }
  render(selectedGroup);
}
function replayPanel() {
  const m = replay(rows, after);
  const metrics = [
    ["异常覆盖", m.hits, m.a, "#ff906c"],
    ["对照误报", m.fp, m.normal, "#65dec5"],
    ["送审量", m.load, m.n, "#80bffa"],
  ];
  $("#stats").replaceChildren(
    ...metrics.map(([name, value, total, color], i) => {
      const col = el("div", ""),
        head = el("div", ""),
        bar = el("div", ""),
        fill = el("div", "");
      head.className = "metric";
      head.append(
        el("b", name),
        el("span", value + " / " + total),
        el("strong", pct(value, total)),
      );
      bar.className = "bar";
      fill.style.width = total ? (100 * value) / total + "%" : "0";
      fill.style.background = color;
      bar.append(fill);
      const subset = rows.filter((r) =>
        i === 0 ? r.suspect : i === 1 ? !r.suspect : true,
      );
      col.title =
        i === 0 ? "漏选 " + m.miss + " 条 · 点击查看记录" : "点击查看记录";
      col.onclick = () =>
        drawer(
          name,
          subset.map((r) => r.post),
          after
            ? "发帖主体是 Agent 且引用文件时转为待复核。待审不等于阻止。"
            : "原始记录，无额外复核。",
        );
      col.append(head, bar);
      return col;
    }),
  );
  $("#before").classList.toggle("active", !after);
  $("#after").classList.toggle("active", after);
}
function draw() {
  hide();
  history();
  braid();
  matrix();
  replayPanel();
}
function range() {
  rows = all.rows.filter(
    (r) =>
      day(r) >= $("#start").value &&
      day(r) <= $("#end").value &&
      [true, r.suspect, !r.suspect][$("#scope").selectedIndex],
  );
  $("#add").replaceChildren(
    new Option("＋ 添加案例", ""),
    ...rows.map(
      (r) =>
        new Option(
          day(r).slice(5) + " " + r.name + (r.suspect ? " #" + r.id : ""),
          r.id,
        ),
    ),
  );
  const a = rows.filter((r) => r.suspect);
  choose(a.length ? a : rows.slice(0, 3));
}
function reset() {
  $("#start").value = day(all.rows[0]);
  $("#end").value = day(all.rows.at(-1));
  for (const s of ["scope", "sort", "filter"]) $("#" + s).selectedIndex = 0;
  after = detail = false;
  $("#detail").textContent = "展开重复";
  range();
}
$("#method").onclick = () =>
  drawer(
    "判定依据 · " + all.total.toLocaleString() + " 条系统事件",
    [],
    [
      "每条 saidit_post 为一个样本。时间以 UTC 计，时间范围只筛发帖日。人名下的记录不能证明真人操作。",
      "历史异常（代理标签）要求同一主体在发布前 1 秒有检查，发布后 2 秒内删除同名前缀的说明和文本。其他记录作对照。没有内容真值，无法据此确认乱码或总体误报率。",
      "回放仅查发布时 parties[0] 是否以 Agent/ 开头，且 content_source 为非空文件引用。删除、检查、案例名均不进入规则。合法的 Agent 文件帖也会送审，非文件异常可能漏选。",
      "同文请求按此前同一人、论坛及正文完全匹配。文件创建、说明读取和任务派发按同名路径关联。读文档仅代表创建前一秒同主体的候选读取。",
      "跨角色派发要求已知且不同的发出与目标 Agent。重复直派指同一说明多次派给发帖主体。末次直派为发帖前 2 秒的匹配任务。并行任务仅按时间展示，不能推出逐级因果。",
      "矩阵按已观测特征的精确组合分组。空白表示未观测。覆盖率以历史异常数为分母，对照误报率以对照数为分母。无分母显示横线。",
    ].join("\n"),
  );
$("#evidence").onclick = () =>
  drawer(
    "可见案例 · UTC",
    visible.flatMap((r) => r.events),
    "按案例、时间顺序。派发记录保留原始 parties 和 target_agent。",
  );
$("#detail").onclick = () => {
  detail = !detail;
  $("#detail").textContent = detail ? "折叠重复" : "展开重复";
  braid();
};
$("#before").onclick = () => {
  after = false;
  draw();
};
$("#after").onclick = () => {
  after = true;
  draw();
};
$("#filter").onchange = braid;
$("#sort").onchange = matrix;
$("#reset").onclick = reset;
for (const s of ["scope", "start", "end"]) $("#" + s).onchange = range;
$("#add").onchange = (e) => {
  const r = rows.find((r) => r.id === Number(e.target.value));
  if (r) add(r);
  e.target.value = "";
};
all = await (await fetch("data.json")).json();
let i = 0;
for (const r of all.rows) {
  r.id = r.post.id;
  r.name = r.post.details.content_source?.replace(/\.txt$/, "") || "#" + r.id;
  r.color = paper ? (r.suspect ? ["#4878b6", "#8863a7", "#bf6b21"][i++ % 3] : "#248d81") : r.suspect ? ["#80bffa", "#c4a1ff", "#ffc070"][i++ % 3] : "#65dec5";
  r.sets = features(r);
}
reset();
let timer;
const resize = new ResizeObserver(() => {
  clearTimeout(timer);
  if ($("#scroll").clientWidth) timer = setTimeout(draw, 75);
});
resize.observe($("#matrix"));
resize.observe($("#scroll"));
