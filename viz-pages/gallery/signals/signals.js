const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const stage = $("#stage"),
  tip = $("#tip"),
  panel = $("aside");
const view = new URLSearchParams(location.search).get("view");
const num = (n) => n.toLocaleString("zh-CN"),
  time = (h) => String(h).padStart(2, "0") + ":00";
let svg,
  reset = () => {},
  request = 0;
function point(e) {
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM().inverse(),
  );
}
function hide() {
  tip.hidden = true;
}
function hint(e, msg) {
  tip.textContent = msg;
  tip.hidden = false;
  tip.style.left =
    Math.max(5, Math.min(innerWidth - tip.offsetWidth - 6, e.clientX + 14)) +
    "px";
  tip.style.top =
    Math.max(
      5,
      e.clientY + tip.offsetHeight + 24 > innerHeight
        ? e.clientY - tip.offsetHeight - 10
        : e.clientY + 14,
    ) + "px";
}
function detail(title, text) {
  hide();
  panel.hidden = false;
  $("h3").textContent = title;
  $("article").textContent = text;
}
function clear() {
  hide();
  panel.hidden = true;
  reset();
}
$("#close").onclick = clear;
document.onkeydown = (e) => {
  if (e.key === "Escape") clear();
};
function bind(el, label, action) {
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", label);
  el.setAttribute("tabindex", "0");
  el.onclick = action;
  el.onkeydown = (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      action(e);
    }
  };
}
function tools(x, y) {
  const row = document.createElement("div");
  row.className = "tools";
  row.style.left = x / 15 + "%";
  row.style.top = (y / svg.viewBox.baseVal.height) * 100 + "%";
  stage.append(row);
  return row;
}
function plumes({ names, values }) {
  const labels = ["文件操作", "任务派发", "其他操作"];
  const agents = all("[data-agent]"),
    feathers = all("[data-feather]");
  function select(i) {
    all("[data-panel]").forEach(
      (p) => (p.style.display = +p.dataset.panel === i ? "" : "none"),
    );
    agents.forEach((a) => a.classList.toggle("active", +a.dataset.agent === i));
    feathers.forEach(
      (a) => (a.style.opacity = +a.dataset.feather === i ? 1 : 0.76),
    );
  }
  agents.forEach((a) =>
    bind(a, names[a.dataset.agent], () => select(+a.dataset.agent)),
  );
  feathers.forEach((f) => {
    const { feather: i, period: p, metric: k } = f.dataset;
    const n = values[p][i][k],
      sum = values[p].reduce((s, r) => s + r[k], 0);
    f.onpointermove = (e) =>
      hint(
        e,
        names[i] +
          " · " +
          labels[k] +
          "\n" +
          num(n) +
          " 条 · 组内 " +
          ((100 * n) / sum).toFixed(2) +
          "%",
      );
    f.onclick = () => select(+i);
  });
  reset = () => select(3);
  reset();
}
function river({ messages }) {
  const dots = all("[data-msg]"),
    filters = all("[data-role],[data-phase],[data-crisis]");
  let selected;
  const publicPost = (m) => m[4] === "public_post";
  const summary = (rows) =>
    rows.filter(publicPost).length +
    " / " +
    rows.length +
    " 条 · " +
    ((100 * rows.filter(publicPost).length) / rows.length).toFixed(1) +
    "%";
  const title = Array.from(svg.querySelectorAll("text")).find((n) =>
    n.textContent.includes("912"),
  );
  const original = title?.textContent;
  function paint(el) {
    filters.forEach((g) => g.classList.toggle("active", g === el));
    const rows = [];
    dots.forEach((dot) => {
      const m = messages[dot.dataset.msg],
        [ts, role] = m,
        d = el?.dataset;
      const match =
        !d ||
        d.role === role ||
        d.phase === dot.dataset.stage ||
        (d.crisis && ts.startsWith("2046-06-05"));
      if (match) rows.push(m);
      dot.style.opacity = match ? "1" : ".055";
      dot.style.pointerEvents = match ? "" : "none";
    });
    if (title) title.textContent = el ? "公开 " + summary(rows) : original;
  }
  function choose(el) {
    selected = selected === el ? null : el;
    paint(selected);
  }
  filters.forEach((el) => {
    bind(el, el.textContent, () => choose(el));
    const actor = el.dataset.role;
    if (!actor) return;
    const a = messages.filter((m) => m[1] === actor);
    const before = a.filter((m) => m[0] < "2046-06-05"),
      day = a.filter(
        (m) => m[0] >= "2046-06-05" && m[0] <= "2046-06-05T17:25:00",
      );
    const label =
      actor +
      " · 公开发言占比\n危机前　" +
      summary(before) +
      "\n6/5 至 17:25　" +
      summary(day) +
      "\n亮圈为公开发言，点击锁定";
    el.onpointerenter = () => paint(el);
    el.onpointermove = (e) => hint(e, label);
    el.onpointerleave = () => {
      hide();
      paint(selected);
    };
  });
  dots.forEach((dot) => {
    const [ts, role, body, id, action] = messages[dot.dataset.msg];
    if (action === "public_post") dot.classList.add("public-bead");
    dot.onpointermove = (e) =>
      hint(
        e,
        (action === "public_post" ? "公开 · " : "内部 · ") +
          role +
          "  " +
          ts.replace("T", " ") +
          "\n" +
          String(body).slice(0, 115),
      );
    dot.onclick = () =>
      detail(
        role,
        ts.replace("T", " ") + " · " + action + "\n" + id + "\n\n" + body,
      );
  });
  reset = () => choose(null);
}
function terrain({ hours }) {
  const row = tools(36, 102),
    surface = $("[data-surface]"),
    mesh = $("[data-mesh]"),
    slices = all("[data-slice]");
  let mode = 0,
    index = 7;
  const flat = document.createElementNS(svg.namespaceURI, "g");
  svg.append(flat);
  function select(i) {
    index = i;
    const [a, b] = hours[i],
      d = a - b;
    const values = [
      time(i + 2),
      num(a) + " / " + num(b),
      (d > 0 ? "+" : "") + num(d),
    ];
    all("[data-reading]")
      .slice(0, 3)
      .forEach((el, k) => (el.textContent = values[k]));
    $("[data-needle]").setAttribute(
      "transform",
      "translate(" + (i - 7) * 94 + " 0)",
    );
    slices.forEach(
      (el, k) => (el.style.display = mode === 0 && k === i ? "" : "none"),
    );
    if (mode)
      ($("#cursor").setAttribute("x1", 222 + 71 * i),
        $("#cursor").setAttribute("x2", 222 + 71 * i));
  }
  function setMode(m) {
    mode = m;
    all(".tools button").forEach((b, i) =>
      b.classList.toggle("on", i === mode),
    );
    surface.style.display = m ? "none" : "";
    flat.replaceChildren();
    if (m) {
      const d = hours.map(([a, b]) => a - b);
      const h = (i) => 610 - Math.abs(d[i]) * 0.122;
      let content =
        m === 1
          ? '<rect x="222" y="270" width="1065" height="315" rx="7" fill="url(#heat)"/>'
          : '<path d="M222 610 ' +
            d.map((_, i) => "L" + (222 + 71 * i) + " " + h(i)).join(" ") +
            ' L1287 610Z" fill="url(#heat)" opacity=".65"/>';
      d.forEach((n, i) => {
        const x = 222 + 71 * i,
          y = m === 1 ? 425 : h(i);
        content +=
          '<g fill="#d2e7f2" text-anchor="middle" font-size="14"><text x="' +
          x +
          '" y="648">' +
          time(i + 2) +
          '</text><text x="' +
          x +
          '" y="' +
          (y - 14) +
          '">' +
          (n > 0 ? "+" : "") +
          n +
          '</text></g><circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="4" fill="' +
          (n < 0 ? "#ffa193" : "#79efdc") +
          '"/>';
      });
      flat.innerHTML =
        content +
        '<line id="cursor" y1="213" y2="620" stroke="#ffc071" stroke-width="2"/>';
    }
    select(index);
  }
  ["立体", "俯视", "侧视"].forEach((t, i) => {
    const b = document.createElement("button");
    b.textContent = t;
    b.onclick = () => setMode(i);
    row.append(b);
  });
  const toggle = document.createElement("button");
  toggle.textContent = "网格";
  toggle.onclick = () => {
    setMode(0);
    mesh.style.display = mesh.style.display ? "" : "none";
  };
  row.append(toggle);
  svg.onpointermove = svg.onclick = (e) => {
    const { x, y } = point(e);
    const bottom = y >= 832 && y <= 980;
    if (!bottom && (y < 181 || y > 680 || x < 140 || x > 1380)) {
      hide();
      return;
    }
    const i = Math.min(
      15,
      Math.max(0, Math.round(bottom ? (x - 44) / 94 : (x - 222) / 71)),
    );
    select(i);
    hint(
      e,
      time(i + 2) +
        " UTC  ·  文件 " +
        num(hours[i][0]) +
        " / 任务 " +
        num(hours[i][1]),
    );
  };
  reset = () => {
    mesh.style.display = "";
    index = 7;
    setMode(0);
  };
  reset();
}
function rings() {
  const nodes = all("[data-node]"),
    edges = all("[data-sender]");
  let locked = null;
  function match(el, edge) {
    const { sender, recipient } = edge.dataset;
    return (
      el === edge ||
      el.dataset.node === (el.dataset.side === "0" ? sender : recipient)
    );
  }
  function show(el) {
    const selected = edges.filter((edge) => !el || match(el, edge));
    for (const edge of edges) {
      edge.classList.toggle("dim", !selected.includes(edge));
      edge.classList.toggle("active", !!el && selected.includes(edge));
    }
    nodes.forEach((n) =>
      n.classList.toggle(
        "dim",
        !!el && n !== el && !selected.some((edge) => match(n, edge)),
      ),
    );
    return selected;
  }
  for (const el of [...nodes, ...edges]) {
    const d = el.dataset,
      label = d.node
        ? (d.side === "0" ? "Agent · " : "接收人 · ") + d.node
        : d.sender + " → " + d.recipient;
    const list = edges
      .filter((edge) => match(el, edge))
      .sort((a, b) => b.dataset.total - a.dataset.total);
    const sum = list.reduce((s, e) => s + Number(e.dataset.total), 0);
    const text = "图中任务 " + num(sum) + " 次";
    el.onpointerenter = () => {
      if (!locked) show(el);
    };
    el.onpointermove = (e) => hint(e, label + "\n" + text);
    el.onpointerleave = () => {
      hide();
      if (!locked) show(null);
    };
    const pin = () => {
      if (locked === el) {
        clear();
        return;
      }
      locked = el;
      show(el);
      detail(
        label,
        text +
          "\n\n" +
          list
            .map(
              ({ dataset: r }) =>
                r.sender + " → " + r.recipient + "  ·  " + num(+r.total),
            )
            .join("\n"),
      );
    };
    if (d.node) bind(el, label, pin);
    else el.onclick = pin;
  }
  reset = () => {
    locked = null;
    show(null);
  };
}
function rain({ samples }, metric) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", "操作类型");
  [
    "日志总量",
    "文件操作",
    "通信与协作",
    "任务派发",
    "签到与门禁",
    "发帖与回执",
  ].forEach((label, i) =>
    select.add(new Option(label, i === 0 ? "all" : String(i - 1))),
  );
  select.value = metric;
  select.onchange = () => load(select.value);
  tools(12, 3).append(select);
  const guide = document.createElementNS(svg.namespaceURI, "line");
  guide.setAttribute("stroke", "#ffcd86");
  guide.setAttribute("y1", 100);
  guide.setAttribute("y2", 742);
  guide.style.pointerEvents = "none";
  svg.append(guide);
  svg.onpointermove = (e) => {
    const { x, y } = point(e),
      d = e.target.dataset;
    if (x < 80 || x > 1450 || y < 90 || y > 744) {
      hide();
      guide.style.display = "none";
      return;
    }
    guide.style.display = "";
    guide.setAttribute("x1", x);
    guide.setAttribute("x2", x);
    if (d.sample !== undefined) {
      const [n, date, h] = samples[d.period][d.sample];
      hint(e, date + " " + time(h) + " UTC\n" + num(n) + " 条");
      return;
    }
    const n = Math.floor(2 ** (((x - 80) * 14) / 1370) - 1);
    const percent = (rows) =>
      ((100 * rows.filter((r) => r[0] <= n).length) / rows.length).toFixed(1) +
      "%";
    hint(
      e,
      "每小时 ≤ " +
        num(n) +
        " 条\n峰值期  " +
        percent(samples[0]) +
        "\n常规期  " +
        percent(samples[1]),
    );
  };
  reset = () => {
    guide.style.display = "none";
  };
  reset();
}
async function load(metric = "all") {
  const ticket = ++request;
  try {
    const r = await fetch(
      "/api/gallery/signals/" + (view === "rain" ? "rain-" + metric : view),
    );
    if (!r.ok) throw new Error("无法加载视图 " + r.status);
    const data = await r.json();
    if (ticket !== request) return;
    stage.innerHTML = data.svg;
    svg = $("svg");
    const h = svg.viewBox.baseVal.height;
    stage.style.width = "min(100vw," + 150000 / h + "dvh)";
    svg.onpointerleave = hide;
    ({ plumes, river, terrain, rings, rain })[view](data, metric);
  } catch (err) {
    stage.textContent = err.message;
    console.error(err);
  }
}
load();
