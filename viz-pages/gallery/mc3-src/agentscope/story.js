function story() {
  const SVG = paper("versions", 1400, 390),
    layout = { centerY: 194, spacing: 38 },
    state = { view: "global" };
  const agents = roles.map((label, i) => ({
    id: actors[i],
    label,
    color: palette[i],
  }));
  const absenceOffset = (a) =>
    [-3.6, -2.7, -1.8, 1.8, 2.7, 3.6][actors.indexOf(a.id)];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sliceKeyForMessage = (e) => e.key,
    DATA = { arcs: [] },
    messageById = new Map();
  const sx = d3.scaleLinear([0, r.list.length - 1], [140, 1365]);
  const slices = r.list.map((e) => ({
    order: e.i,
    key: e.i,
    kind: "regular",
    x: sx(e.i),
    startX: sx(e.i - 0.5),
    endX: sx(e.i + 0.5),
  }));
  const messages = slices.flatMap((t) =>
    r.list
      .filter((e) => Math.abs(e.i - t.key) <= 4 && within(e))
      .map((e) => ({
        key: t.key,
        channel: e.event_type,
        agent: actors[e.a],
        recipients: e.b < 0 ? [] : [actors[e.b]],
      })),
  );
  function setActiveAgent(id) {
    SVG.selectAll(".agent-track").attr("opacity", function () {
      return !id || this.dataset.agent === id ? 1 : 0.17;
    });
  }
  /*STORY*/
  const { stats } = buildSliceStats(slices, layout, sx);
  for (const row of stats) {
    let last = 65;
    for (const a of row.active
      .slice()
      .sort((a, b) => row.y.get(a.id) - row.y.get(b.id))) {
      last = Math.max(last + 23, row.y.get(a.id));
      row.y.set(a.id, last);
    }
  }
  const phases = r.steps.filter((e) => [0, 4, 6, 7, 10, 12].includes(e.stage));
  let end = -100;
  for (const e of phases) {
    const x = sx(e.i);
    if (x - end < 83 && e.stage !== 12) continue;
    end = x;
    mark(SVG, "line", {
      x1: x,
      x2: x,
      y1: 36,
      y2: 345,
      stroke: e.warn ? bad : "#d7e0e7",
      "stroke-dasharray": "5 4",
    });
    txt(
      SVG,
      x,
      22,
      titles[e.stage] + (e.version ? " v" + e.version : ""),
      15,
      e.warn ? bad : ink,
    );
  }
  drawBands(layout, stats, sx);
  SVG.selectAll(".agent-track").each(function () {
    const a = actors.indexOf(this.dataset.agent);
    d3.select(this)
      .attr("opacity", agent < 0 || a === agent ? 1 : 0.22)
      .on("click", (ev) => {
        ev.stopPropagation();
        choose(a);
      });
  });
  SVG.selectAll("title").remove();
  agents.forEach((a, i) => {
    const y = layout.centerY + absenceOffset(a) * layout.spacing;
    hit(
      txt(SVG, 5, y + 5, a.label, 15, a.color, "start").attr(
        "font-weight",
        600,
      ),
      a.label,
      () => choose(i),
    );
  });
  const pos = (e) => stats[e.i].y.get(actors[e.a]);
  for (const e of r.list) {
    const x = sx(e.i),
      y = pos(e),
      g = group(SVG, x, y).attr("opacity", match(e) ? 1 : 0.12);
    const c = e.warn ? bad : palette[e.a];
    if ([5, 6, 8, 10, 12].includes(e.stage)) {
      const top = e.stage === 5 || e.stage === 8 ? 313 : 66;
      mark(g, "path", {
        d: "M0 0 V" + (top - y),
        stroke: c,
        "stroke-width": 1.4,
        fill: "none",
      });
      const label =
        e.stage === 8
          ? e.d.approved
            ? "Pass"
            : "Reject"
          : e.stage === 12
            ? r.success
              ? "Sent"
              : "Held"
            : "v" + (e.version || e.d.selected_version || "?");
      mark(g, "rect", {
        x: -24,
        y: top - y - 12,
        width: 48,
        height: 24,
        rx: 11,
        fill: "white",
        stroke: c,
        "stroke-width": 1.6,
      });
      txt(g, 0, top - y + 5, label, 14, c);
    }
    mark(g, "circle", {
      r: e.stage >= 0 ? 7 : 4.5,
      fill: c,
      stroke: e === focus ? ink : "white",
      "stroke-width": e === focus ? 3 : 1.5,
    });
    hit(g, describe(e), () => select(e));
    if (e.i % 4 === 0) txt(SVG, x, 373, "#" + (e.i + 1), 13);
  }
}
