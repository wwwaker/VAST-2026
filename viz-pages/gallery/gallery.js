const routes = {
  migration: "/lab/?v=migration",
  embargo: "/lab/?v=embargo",
  relay: "/lab/?v=relay",
  gate: "/lab/?v=gate",
  system: "/lab/?v=system",

  pulse: "/lab/?v=pulse",
  conflict: "/lab/?v=conflict",
  matrix: "/lab/?v=matrix",
  metro: "/lab/?v=metro",
  arcs: "/lab/?v=arcs",
  lineage: "/lab/?v=lineage",
  align: "/lab/?v=align",
  plumes: "/signals/?view=plumes",
  river: "/signals/?view=river",
  terrain: "/signals/?view=terrain",
  rings: "/signals/?view=rings",
  rain: "/signals/?view=rain",

  storyline: "/embedded/storyline",
  alluvial: "/embedded/alluvial",
  roles: "/embedded/exhibit?view=roles",
  chord: "/embedded/exhibit?view=chord",
  "agent-network": "/lab/?v=agent-network",
  heatmap: "/embedded/exhibit?mc2=reference",
  petals: "/comparison/?view=petals",
  radar: "/comparison/?view=radar",
};
const links = [...document.querySelectorAll("nav [data-chart]")];
const stage = document.querySelector("#stage");
const external = document.querySelector("#standalone");
const frames = new Map();

const $ = (s) => document.querySelector(s);
const catalog = $("#overview"),
  report = $("#report");
const byNumber = new Map(
  links.map((a) => [Number(a.querySelector("span").textContent), a]),
);
const number = (k) =>
  Number(
    links.find((a) => a.dataset.chart === k)?.querySelector("span").textContent,
  );
const chartKey = (n) => byNumber.get(n).dataset.chart;
const chartLabel = (n) => byNumber.get(n).innerHTML;
const matches = (q, k) => q[3].some(([n]) => n === number(k));
let current, question, chart;
function address(k, c, q) {
  return "?chart=" + k + "&case=" + c.code + "&q=" + c.questions.indexOf(q);
}
function move(url) {
  for (const d of [catalog, report]) if (d.open) d.close();
  if (location.search !== url) history.pushState(null, "", url);
  show();
}
function tabs(el, items) {
  el.innerHTML = items
    .map(
      ([label, url, on]) =>
        '<a href="' +
        url +
        '" ' +
        (on ? 'aria-current="page"' : "") +
        ">" +
        label +
        "</a>",
    )
    .join("");
  el.querySelector("[aria-current]")?.scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });
}
function updateReport() {
  $("#report b").textContent = current.code + " · " + current.title;
  $("#report article").innerHTML = current.questions
    .map(([short, name, result, rows], i) => {
      const q = current.questions[i];
      return (
        '<section id="answer' +
        i +
        '"><h2>' +
        name +
        "</h2><p>" +
        result +
        "</p>" +
        rows
          .map(
            ([n, goal, mapping]) =>
              '<a href="' +
              address(chartKey(n), current, q) +
              '" class="' +
              (chart === chartKey(n) && q === question ? "chosen" : "") +
              '"><strong>' +
              chartLabel(n) +
              "</strong><div><b>" +
              goal +
              "</b><div>" +
              mapping +
              "</div></div></a>",
          )
          .join("") +
        "</section>"
      );
    })
    .join("");
}
function show() {
  const params = new URLSearchParams(location.search);
  let k = params.get("chart");
  if (k === "delta") k = "radar";
  const active = investigations.find((c) => c.code === params.get("case"));
  chart = Object.hasOwn(routes, k)
    ? k
    : chartKey((active || investigations[0]).questions[0][3][0][0]);
  const supports = (c) => c?.questions.some((q) => matches(q, chart));
  current = supports(active) ? active : investigations.find(supports);
  const wanted = current.questions[Number(params.get("q"))];
  question =
    wanted && matches(wanted, chart)
      ? wanted
      : current.questions.find((q) => matches(q, chart));
  const first = (c, q) => address(chartKey(q[3][0][0]), c, q);
  tabs(
    $("#cases"),
    investigations.map((c) => [
      "<span>" + c.code + "</span>" + c.title,
      first(c, c.questions[0]),
      c === current,
    ]),
  );
  tabs(
    $("#questions"),
    current.questions.map((q, i) => [
      "<span>0" + (i + 1) + "</span>" + q[0],
      first(current, q),
      q === question,
    ]),
  );
  tabs(
    $("#choices"),
    question[3].map(([n]) => [
      chartLabel(n),
      address(chartKey(n), current, question),
      chartKey(n) === chart,
    ]),
  );
  links.forEach((a) => a.classList.toggle("chosen", a.dataset.chart === chart));
  document.title =
    current.title + " · " + byNumber.get(number(chart)).lastChild.textContent;
  const mode = chart === "lineage" ? current.code : "";
  const url =
    routes[chart] +
    (routes[chart].includes("?") ? "&" : "?") +
    "rev=gallery25" +
    (mode ? "&case=" + mode : "");
  external.href = url;
  const key = chart;
  const revisit = frames.has(key);
  if (!revisit) {
    const f = document.createElement("iframe");
    f.addEventListener("load", () => {
      f.dataset.loaded = "1";
      if (f.dataset.mode && f.dataset.mode !== mode)
        f.contentWindow.postMessage(
          { refresh: true, mode: f.dataset.mode },
          location.origin,
        );
    });
    f.src = url;
    if (chart === "alluvial")
      f.addEventListener("load", () => {
        f.contentWindow.onDrillDownToMarey = (id) => {
          if (["373902", "27290", "98591"].includes(String(id)))
            window.open("/evidence/marey/?post=" + id, "_blank", "noopener");
        };
      });
    frames.set(key, f);
    stage.append(f);
  }
  for (const [id, f] of frames) f.hidden = id !== key;
  frames.get(key).title = document.title;
  frames.get(key).dataset.mode = mode;
  if (
    revisit &&
    routes[chart].startsWith("/lab/") &&
    frames.get(key).dataset.loaded
  ) {
    const f = frames.get(key);
    if (!f.contentDocument?.querySelector("main")) f.src = url;
    else f.contentWindow.postMessage({ refresh: true, mode }, location.origin);
  }
}
window.addEventListener("message", (e) => {
  const k = e.data?.go;
  if (
    e.origin !== location.origin ||
    !Object.hasOwn(routes, k) ||
    e.source !== stage.querySelector("iframe:not([hidden])")?.contentWindow
  )
    return;
  const target = investigations.find((c) => c.code === e.data.mode) || current;
  const q =
    target === current && matches(question, k)
      ? question
      : target.questions.find((q) => matches(q, k));
  move(q ? address(k, target, q) : "?chart=" + k);
});
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="?chart="]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  move(a.search);
});
$("#all").onclick = () => catalog.showModal();
$("#analysis").onclick = () => {
  updateReport();
  report.showModal();
  report.scrollTop =
    $("#answer" + current.questions.indexOf(question)).offsetTop -
    report.querySelector("header").offsetHeight;
};
for (const d of [catalog, report]) {
  d.querySelector("button").onclick = () => d.close();
  d.onclick = (e) => {
    if (e.target === d) d.close();
  };
}
$("#focus-chart").onclick = () => {
  const focus = document.body.classList.toggle("reading");
  $("#focus-chart").textContent = focus ? "返回图集" : "专注读图";
};
window.addEventListener("popstate", () => {
  report.close();
  catalog.close();
  show();
});
show();
