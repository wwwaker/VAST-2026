const paperMode = document.documentElement.lang === "en";
const routes = {
  "agent-heatmap": "/mc1.html?answer=agent-heatmap",
  "agent-replies": "/mc1.html?answer=agent-replies",
  recurrence: "/lab/recurrence/",
  "file-origin": "/lab/mc2q2/?view=file-origin",
  "post-sequence": "/lab/mc2q2/?view=post-sequence",
  "post-flow": "/lab/mc2q2/?view=post-flow",
  "case-alignment": "/lab/?v=case-alignment",
  "rule-replay": "/lab/?v=rule-replay",
  "gate-design": "/lab/?v=gate-design",
  "run-frequency": "/lab/?v=run-frequency",
  "decision-evidence": "/lab/?v=decision-evidence",
  "run-evidence": "/lab/?v=run-evidence",

  "crew": "/lab/mc3/?view=crew",
  "path-diff": "/lab/mc3/?view=path-diff",
  "run-map": "/lab/mc3/?view=run-map",
  "version-trace": "/lab/mc3/?view=version-trace",

  "decision-flow": "/mc1.html?answer=decision-flow",
  "public-signals": "/mc1.html?answer=public-signals",
  "silence": "/mc1.html?answer=silence",
  "intern-signals": "/mc1.html?answer=intern-signals",
  "oversight": "/mc1.html?answer=oversight",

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
const primaryEvidence = document.querySelector("#primary-evidence");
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
// Lucide-style 24px stroke icons (MIT, lucide.dev)
const ICON_PATHS = {
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  bot: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8V4H8"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
  flask: '<path d="M10 2v7.5L4.2 19a2 2 0 0 0 1.7 3h12.2a2 2 0 0 0 1.7-3L14 9.5V2"/><path d="M8.5 2h7M7 16h10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="m10.8 7.2-4.6 9.6M13.2 7.2l4.6 9.6M7.5 19h9"/>',
  git: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="9" r="3"/><path d="M6 9v6M18 12c0 3-3 4-9 5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  radar: '<path d="M19.07 4.93A10 10 0 1 0 22 12"/><path d="M16.24 7.76A6 6 0 1 0 18 12"/><circle cx="12" cy="12" r="2"/><path d="m13.4 10.6 6-6"/>',
};
const icon = (name, size = 16) =>
  '<svg class="ico" width="' + size + '" height="' + size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (ICON_PATHS[name] || ICON_PATHS.chart) + "</svg>";
const CASE_ICON = { MC1: "megaphone", MC2: "bot", MC3: "flask" };
const QUESTION_ICON = {
  MC1: ["clock", "route", "activity", "network", "shield"],
  MC2: ["activity", "route", "file", "shield", "network"],
  MC3: ["network", "git", "layers", "shield", "activity"],
};
const CHART_ICON = {
  "agent-heatmap": "grid", "agent-replies": "network",
  "file-origin": "file", "post-sequence": "clock", "post-flow": "layers",
  storyline: "route", alluvial: "layers", roles: "chart", chord: "network",
  "agent-network": "network", heatmap: "grid", petals: "flask", radar: "radar",
  plumes: "activity", river: "activity", terrain: "layers", rings: "radar",
  rain: "chart", align: "git", lineage: "file", arcs: "git", metro: "route",
  matrix: "grid", conflict: "shield", pulse: "activity", migration: "route",
  embargo: "clock", relay: "bot", gate: "shield", system: "network",
  "decision-flow": "git", "public-signals": "megaphone", silence: "clock",
  "intern-signals": "eye", oversight: "shield", crew: "network",
  "path-diff": "git", "run-map": "grid", "version-trace": "file",
  recurrence: "route", "case-alignment": "clock", "rule-replay": "shield", "gate-design": "activity",
  "run-frequency": "grid", "decision-evidence": "shield", "run-evidence": "file",
};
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
const questionNumber = i => current.code === "MC2" ? ["01a", "01b", "02", "03"][i] : "0" + (i + 1);
const findings = {
  MC1: [
    "Legal confirmed the deal at 17:25, 35 minutes before the embargo expired. The reported verbal approval remains unverified.",
    "Before the crisis, all 90 messages from Legal were internal. On June 5 through 17:25, six of 132 were public.",
    "Judge restricted publication after the tagging incident. No reply from Judge is recorded after 15:08 on June 5. That gap alone cannot establish a system failure."
  ],
  MC2: [
    "May 10–12 accounted for 43.1% of records. The May 17 post came after peak activity.",
    "Chloe assigned John a read task two seconds before his agent posted. The dispatch does not confirm execution.",
    "Post 373902 cites SwiftWren.txt. The CFO agent created it one second after reading meeting_notes.doc. The logs cannot recover the missing content.",
    "The replay referred all three cases and none of 105 controls. Whether review would prevent publication remains unknown."
  ],
  MC3: [
    "Six roles handled 32 runs. Compare the approved version with the version the publisher actually read.",
    "All eight bypass runs skipped review. Two controls also repeated a handoff, so counts alone cannot distinguish paths.",
    "Each group has one control. Five of eight stale reads led to publication. These paired runs cannot estimate a population failure rate.",
    "All eight stale runs selected v1 when v2 was expected. Five published and three declined. Check freshness separately from review validity."
  ]
};
function updateReport() {
  if (paperMode) {
    $("#report b").textContent = current.code + " · Findings";
    $("#report article").innerHTML = current.questions.map((q, i) => {
      const links = q[3].map(([n]) =>
        `<a href="${address(chartKey(n), current, q)}"><strong>${chartLabel(n)}</strong></a>`
      ).join("");
      return `<section id="answer${i}"><h2>Q${questionNumber(i)} · ${q[0]}</h2><p>${findings[current.code][i]}</p>${links}</section>`;
    }).join("");
    return;
  }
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
        (current.code === "MC1"
          ? '<a href="' + address(chartKey(rows[0][0]), current, q) +
            '&ref=konstanz"><strong>分析设计参考 · 康斯坦茨大学</strong><span>查看原答卷与配图 ↗</span></a>'
          : "") +
        rows
          .map(
            ([n, goal, mapping], evidenceIndex) =>
              '<a href="' +
              address(chartKey(n), current, q) +
              '" class="' +
              (chart === chartKey(n) && q === question ? "chosen" : "") +
              '"><strong><small class="evidence-role" data-role="' +
              (evidenceIndex === 0 ? "primary" : "supporting") +
              '">' +
              (evidenceIndex === 0 ? "主证据" : "辅助证据") +
              "</small> " +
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
// Decorative miniatures keep the start page independent of the datasets.
function cover(i) {
  const repeat = (n, draw) => Array.from({length:n}, (_, j) => draw(j)).join("");
  const color = ["#209b8e","#4e86c6","#ed9860","#9482c7"];
  const plots = [
    () => repeat(6, j => {
      const y = 23 + j * 22, end = 23 + [3,0,4,2,1,5][j] * 22;
      return `<g stroke="${color[j%4]}"><path d="M5 ${y} H47 C100 ${y} 107 ${end} 162 ${end} H217" stroke-width="3"/><circle cx="47" cy="${y}" r="5"/><circle cx="162" cy="${end}" r="5"/></g>`;
    }),
    () => repeat(4, j => repeat(3, k => {
      const y = 18 + 35*j + k*8, end = 16 + k*46 + 8*j;
      return `<path d="M18 ${y} C98 ${y} 128 ${end} 204 ${end}" stroke="${color[j]}" stroke-width="7" opacity=".65"/>`;
    })),
    () => {
      const pts=[[18,78],[82,28],[82,128],[149,52],[149,106],[207,78]];
      return [[0,1],[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[4,5]].map(([a,b])=>`<path d="M${pts[a]} L${pts[b]}" stroke="#89a9bb" stroke-width="2"/>`).join("")+
        pts.map(([x,y],j)=>`<circle cx="${x}" cy="${y}" r="12" stroke="${color[j%4]}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="5" fill="${color[j%4]}"/>`).join("");
    },
    () => repeat(4, j => repeat(6,k=>`<rect x="${14+j*51}" y="${17+k*22}" rx="2" width="${[41,29,36,25,41,32][(k+j)%6]}" height="12" fill="${color[k===4&&j>1?2:j%2]}" opacity="${[.32,.55,.84,.45,.95,.6][k]}"/>`))
  ];
  return `<svg aria-hidden="true" viewBox="0 0 222 156" fill="none">${plots[i]()}</svg>`;
}
function showStart() {
  document.title = "AgentScope · VAST 2026";
  document.body.classList.remove("reading");
  for (const frame of frames.values()) frame.remove();
  frames.clear();
  const titles = paperMode ? ["TenantThread", "SaidIT", "Agent workflows", "AgentScope"] :
    ["并购泄密", "异常发帖", "协作失效", "交互答卷"];
  $("#entries").innerHTML = titles.map((title,i) => {
    const c = investigations[i], q = c?.questions[0];
    const href = c ? address(chartKey(q[3][0][0]),c,q) : "/MC3-Submission/AgentScope.html";
    return `<a href="${href}"><div><strong>${c?.code || "MC3 HTML"}</strong><span>${title}</span></div>${cover(i)}<b aria-hidden="true">↗</b></a>`;
  }).join("");
}
function show() {
  const params = new URLSearchParams(location.search);
  let k = params.get("chart");
  if (k === "delta") k = "radar";
  const active = investigations.find((c) => c.code === params.get("case"));
  const home = !active && !k;
  document.body.classList.toggle("home", home);
  $("#start").hidden = !home;
  if (home) return showStart();
  chart = Object.hasOwn(routes, k)
    ? k
    : chartKey((active || investigations[0]).questions[0][3][0][0]);
  const supports = (c) => c?.questions.some((q) => matches(q, chart));
  current = supports(active) ? active : investigations.find(supports);
  // A cached guide may predate a chart that is already listed in the catalog.
  if (!current) {
    location.replace(routes[chart]);
    return;
  }
  const wanted = current.questions[Number(params.get("q"))];
  question =
    wanted && matches(wanted, chart)
      ? wanted
      : current.questions.find((q) => matches(q, chart));
  const first = (c, q) => address(chartKey(q[3][0][0]), c, q);
  tabs(
    $("#cases"),
    investigations.map((c) => [
      icon(CASE_ICON[c.code] || "chart", 18) + "<span>" + c.code + "</span>" + c.title,
      first(c, c.questions[0]),
      c === current,
    ]),
  );
  tabs(
    $("#questions"),
    current.questions.map((q, i) => [
      icon((QUESTION_ICON[current.code] || [])[i] || "chart", 15) +
        "<span>" + questionNumber(i) + "</span>" + q[0],
      first(current, q),
      q === question,
    ]),
  );
  const qIndex = current.questions.indexOf(question);
  $("#mc3-pages").hidden = current.code !== "MC3";
  $("#mc3-report").textContent = paperMode ? "Submission ↗" : "答题页 ↗";
  $("#dataset-note").hidden = current.code !== "MC3";
  const reference = current.code === "MC1" && params.get("ref") === "konstanz";
  const choices = question[3].map(([n], evidenceIndex) => [
    icon(CHART_ICON[chartKey(n)] || "chart", 14) +
      '<small class="evidence-role" data-role="' +
      (evidenceIndex === 0 ? "primary" : "supporting") +
      '">' +
      (evidenceIndex === 0 ? "主证据" : "辅助证据") +
      "</small> " +
      chartLabel(n),
    address(chartKey(n), current, question),
    !reference && chartKey(n) === chart,
  ]);
  tabs($("#choices"), choices);
  primaryEvidence.href = address(chartKey(question[3][0][0]), current, question);
  primaryEvidence.hidden = chart === chartKey(question[3][0][0]);
  links.forEach((a) =>
    a.classList.toggle("chosen", !reference && a.dataset.chart === chart),
  );
  document.title = paperMode ? "AgentScope · " + byNumber.get(number(chart)).textContent :
    current.title +
    " · " +
    (reference
      ? question[0] + " · 康斯坦茨大学参考答卷"
      : byNumber.get(number(chart)).lastChild.textContent);
  const mode = !reference && chart === "lineage" ? current.code : "";
  const url = reference
    ? "/lab/references/?q=" + (qIndex + 1)
    : routes[chart] +
      (routes[chart].includes("?") ? "&" : "?") +
      "rev=home49" + (paperMode ? "&paper=1" : "") +
      (mode ? "&case=" + mode : "");
  external.href = paperMode && !reference ? address(chart, current, question) + "&style=paper&solo=1" : url;
  const linked = routes[chart].startsWith("/lab/mc3/") ? "mc3" : routes[chart].startsWith("/lab/mc2q2/") ? "q2" : "";
  const key = linked ? linked + "-workspace" : reference ? "konstanz-" + qIndex : chart;
  const revisit = frames.has(key);
  // Keep only the active chart and one recent workspace. Hidden React trees,
  // timers and SVG layouts otherwise accumulate across all 46 charts.
  if (revisit) {
    const frame = frames.get(key);
    frames.delete(key);
    frames.set(key, frame);
  } else if (frames.size >= 2) {
    const oldest = frames.keys().next().value;
    frames.get(oldest).remove();
    frames.delete(oldest);
  }
  if (!revisit) {
    const f = document.createElement("iframe");
    f.addEventListener("load", () => {
      f.dataset.loaded = "1";
      if (linked) f.contentWindow.postMessage({[linked]: f.dataset.view}, location.origin);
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
  if (linked) {
    const frame = frames.get(key);
    frame.dataset.view = chart;
    if (revisit) frame.contentWindow.postMessage({[linked]: chart}, location.origin);
    return;
  }
  if (
    revisit &&
    !reference &&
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
  if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  move(a.search);
});
$(".mark").innerHTML = icon("radar", 18);
$("#all").innerHTML = icon("grid", 15) + "图表目录";
$("#focus-chart").innerHTML = icon("eye", 15) + "专注读图";
$("#analysis").innerHTML = icon("flask", 15) + "数据映射与结论";
external.innerHTML = icon("external", 14) + "单独打开";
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
  $("#focus-chart").innerHTML = icon("eye", 15) + (focus ? "返回图集" : "专注读图");
};
window.addEventListener("popstate", () => {
  report.close();
  catalog.close();
  show();
});
show();

if (paperMode && new URLSearchParams(location.search).has("solo")) $("#focus-chart").click();
