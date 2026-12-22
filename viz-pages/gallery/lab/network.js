const mcAgents = [
  "Legal",
  "Judge",
  "Social-Manager",
  "PR",
  "PR-Intern",
  "Platform-Trust",
  "Intern",
].map((a) => a + "-Agent");
const mcName = (a) =>
  ["法务", "合规裁决", "社交经理", "公关", "公关实习生", "平台信任", "实习生"][
    mcAgents.indexOf(a)
  ];
function mcMentions(e) {
  const tags = new Set(
    (e.body.match(/@[\w-]+/g) || []).map((t) =>
      t.slice(1).toLowerCase().replaceAll("_", "-"),
    ),
  );
  return mcAgents.filter(
    (a) => a !== e.role && tags.has(a.slice(0, -6).toLowerCase()),
  );
}
const narrowNetwork = matchMedia("(max-width: 820px)");
function layoutNetwork() {
  if (!svg?.classed("mc1-network")) return;
  const stacked = narrowNetwork.matches;
  svg.attr("viewBox", stacked ? "0 0 760 1300" : "0 0 1500 650");
  svg
    .select(".net-list")
    .attr("transform", stacked ? "translate(-750 655)" : null);
  svg.select(".net-divider").attr("visibility", stacked ? "hidden" : "visible");
  svg.select(":scope > rect").attr("height", stacked ? 1300 : 650);
}
narrowNetwork.addEventListener("change", () => {
  if (document.querySelector(".mc1-network")) layoutNetwork();
});
function agentNetwork() {
  const ink = W,
    dim = M,
    teal = C,
    blue = B,
    pale = "#102337";
  const palette = [
    "#62e4d1",
    "#75abff",
    "#b79aff",
    "#ffc071",
    "#fc98a3",
    "#9feaff",
    "#8fe5ad",
  ];
  const period = S.netPeriod ?? 0,
    kind = S.netKind ?? 0,
    actor = S.netActor;
  const filter = (opts) => set({ netPage: 0, netPair: null, ...opts });
  menu(
    "时段",
    ["全期", "危机前", "6 月 5 日", "决策期 14:00–18:00"],
    period,
    (i) => filter({ netPeriod: i }),
  );
  menu("关系", ["回复与点名", "仅回复", "仅点名"], kind, (i) =>
    filter({ netKind: i }),
  );
  btn("全部角色", () => filter({ netActor: null }), bar, !actor);
  const byId = new Map(data.messages.map((e) => [e.id, e]));
  const records = data.messages.filter(
    (e) =>
      [
        true,
        e.t < "2046-06-05",
        e.t.startsWith("2046-06-05"),
        e.t >= "2046-06-05T14" && e.t < "2046-06-05T18",
      ][period],
  );
  const edges = [];
  for (const e of records) {
    const parent = byId.get(e.parent);
    const push = (to, type) => {
      if (!actor || actor === to || actor === e.role)
        edges.push({ from: e.role, to, type, e });
    };
    if (kind !== 2 && parent && parent.t < e.t && parent.role !== e.role)
      push(parent.role, "回复");
    if (kind !== 1) for (const to of mcMentions(e)) push(to, "点名");
  }
  const pairs = d3
    .groups(edges, (d) => d.from + "|" + d.to)
    .sort((a, b) => b[1].length - a[1].length);
  const selected = pairs.find(([k]) => k === S.netPair);
  const choose = (k) => filter({ netPair: selected?.[0] === k ? null : k });
  const list = selected ? selected[1] : pairs;
  const page = Math.min(
    S.netPage || 0,
    Math.max(0, Math.ceil(list.length / 9) - 1),
  );
  canvas();
  svg.classed("mc1-network", true).style("min-width", "0");
  const matrix = mcAgents.map(() => mcAgents.map(() => 0));
  for (const [key, rows] of pairs) {
    const [a, b] = key.split("|").map((a) => mcAgents.indexOf(a));
    matrix[a][b] = rows.length;
  }
  // Keep the ring tight unless a filtered pair of small groups needs space for avatars.
  const layout = d3.chordDirected();
  const totals = matrix.map(
    (row, i) => d3.sum(row) + d3.sum(matrix, (r) => r[i]),
  );
  const fraction = d3.min(
    totals,
    (n, i) => (n + totals[(i + 1) % totals.length]) / (4 * (edges.length || 1)),
  );
  const gap =
    fraction * 2 * Math.PI >= 0.3
      ? 0.045
      : Math.max(0.045, (0.3 - 2 * Math.PI * fraction) / (1 - 7 * fraction));
  const chords = layout.padAngle(gap)(matrix);
  const ribbon = d3.ribbonArrow().radius(201).headRadius(9);
  const cx = 380,
    cy = 309,
    rotation = -(chords.groups[0].endAngle / 2);
  const keyOf = (d) =>
    mcAgents[d.source.index] + "|" + mcAgents[d.target.index];
  const anchor = (i) =>
    edges.length
      ? (chords.groups[i].startAngle + chords.groups[i].endAngle) / 2 + rotation
      : (i * 2 * Math.PI) / 7;
  const defs = svg.select("defs");
  defs.append("g").html(networkArt);
  box(0, 0, 756, 608, "url(#grid)", 0).style("pointer-events", "none");
  dot(cx, cy, 233, "none", "#35526b").attr("stroke-dasharray", "2 5");
  const orbit = svg
    .append("g")
    .attr(
      "transform",
      "translate(" +
        cx +
        "," +
        cy +
        ") rotate(" +
        (rotation * 180) / Math.PI +
        ")",
    );
  function emphasize(pair, node) {
    const active = pair || (!node && selected?.[0]);
    const focus = node || (!active && actor);
    svg.selectAll(".net-band").attr("opacity", function () {
      const key = this.dataset.key;
      if (active) return key === active ? 0.94 : 0.055;
      return focus ? (key.split("|").includes(focus) ? 0.82 : 0.045) : 0.5;
    });
    svg.selectAll("g.network").attr("opacity", function () {
      return active && !active.split("|").includes(this.dataset.agent)
        ? 0.34
        : 1;
    });
    svg.selectAll(".net-row").classed("related", function () {
      return (
        (!!pair && this.dataset.key === pair) ||
        (!!node && this.dataset.key.split("|").includes(node))
      );
    });
  }
  function interactive(el, label, select, pair, node) {
    return hit(el, label, select)
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", label)
      .on("pointerenter.net focus.net", () => emphasize(pair, node))
      .on("pointerleave.net blur.net", () => emphasize())
      .on("keydown.net", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select();
        }
      });
  }
  for (const edge of chords) {
    const key = keyOf(edge),
      [a, b] = key.split("|");
    const color = palette[edge.source.index];
    const band = orbit
      .append("path")
      .attr("class", "net-band")
      .attr("data-key", key)
      .attr("d", ribbon(edge))
      .attr("fill", color)
      .attr("stroke", color)
      .attr("stroke-linejoin", "round")
      .attr("stroke-width", 0.6);
    interactive(
      band,
      mcName(a) + " → " + mcName(b) + " · " + edge.source.value + " 次",
      () => choose(key),
      key,
    );
  }
  const arc = d3.arc().innerRadius(204).outerRadius(222).cornerRadius(2);
  for (const [i, a] of mcAgents.entries()) {
    const angle = anchor(i),
      x = cx + 268 * Math.sin(angle),
      y = cy - 268 * Math.cos(angle);
    const color = palette[i],
      total = chords.groups[i].value;
    const label = a + " · 参与 " + total + " 次";
    const pick = () => filter({ netActor: actor === a ? null : a });
    if (total) {
      const sector = orbit
        .append("path")
        .attr("d", arc(chords.groups[i]))
        .attr("fill", color);
      interactive(sector, label, pick, null, a);
    }
    const node = group(() => {
      dot(x, y, 32, "transparent", actor === a ? color : "none", 2);
      add("use", { href: "#bot" + i, x, y }).attr("pointer-events", "none");
      const dir = Math.sin(angle) < -0.01 ? -1 : 1;
      const crowded = mcAgents.some((_, j) => {
        const dx = dir * (cx + 268 * Math.sin(anchor(j)) - x);
        const dy = cy - 268 * Math.cos(anchor(j)) - y;
        return (
          j !== i &&
          dx > 0 &&
          dx < 70 + mcName(a).length * 16 &&
          Math.abs(dy) < 44
        );
      });
      text(
        crowded ? (i === 0 ? x - 37 : x) : x + dir * 37,
        crowded && i !== 0
          ? y > cy
            ? Math.min(618, y + 48)
            : Math.max(16, y - 40)
          : y + 5,
        mcName(a),
        total ? ink : dim,
        mcName(a).length === 5 ? 14 : 16,
        crowded ? (i === 0 ? "end" : "middle") : dir > 0 ? "start" : "end",
      ).attr("font-weight", 550);
    })
      .attr("class", "network")
      .attr("data-agent", a);
    interactive(node, label + " · 点击聚焦，再点取消", pick, null, a);
  }
  if (!edges.length) mid(cx, cy, "当前筛选下没有跨角色关系", M, 18);
  line(757, 25, 757, 600, G).classed("net-divider", true);
  const listGroup = svg.append("g").attr("class", "net-list");
  layer = listGroup;
  text(
    800,
    44,
    selected
      ? selected[0].split("|").map(mcName).join(" → ") + "  /  消息原文"
      : actor
        ? mcName(actor) + "的沟通关系"
        : "Agent 沟通关系",
    ink,
    22,
  );
  text(
    800,
    79,
    selected ? "点击记录查看完整消息" : "发言者 → 关联角色",
    dim,
    16,
  );
  text(
    1460,
    43,
    records.length + " 条消息 · " + edges.length + " 次关系",
    M,
    15,
    "end",
  );
  if (!selected) {
    text(1230, 79, "回复", teal, 16);
    text(1320, 79, "点名", blue, 16);
    text(1410, 79, "合计", ink, 16);
  }
  list.slice(page * 9, page * 9 + 9).forEach((item, i) => {
    const y = 115 + i * 52;
    const row = group(() => {
      box(790, y - 23, 675, 46, i % 2 ? "#0d1e30" : pale);
      if (selected) {
        text(805, y + 6, item.e.t.slice(5, 16).replace("T", " "), dim, 16);
        text(920, y + 6, item.type, item.type === "回复" ? teal : blue, 16);
        text(
          980,
          y + 6,
          item.e.body.slice(0, 46) + (item.e.body.length > 46 ? "…" : ""),
          ink,
          16,
        );
      } else {
        const [k, items] = item,
          n = items.filter((d) => d.type === "回复").length;
        dot(808, y, 5, palette[mcAgents.indexOf(k.split("|")[0])]);
        text(822, y + 6, k.split("|").map(mcName).join("  →  "), ink, 17);
        const w = 183 / pairs[0][1].length;
        box(1020, y - 5, n * w, 10, teal, 1);
        box(1020 + n * w, y - 5, (items.length - n) * w, 10, blue, 1);
        [n, items.length - n, items.length].forEach((v, j) =>
          mid(1246 + j * 90, y + 6, v, [teal, blue, ink][j], 17),
        );
      }
    });
    interactive(
      row,
      selected ? item.e.body.slice(0, 150) : "查看该方向的消息",
      () =>
        selected
          ? details(
              mcName(item.from) + " · " + item.type + " · " + mcName(item.to),
              item.e,
            )
          : choose(item[0]),
      selected?.[0] || item[0],
    )
      .classed("net-row", true)
      .attr("data-key", selected?.[0] || item[0]);
  });
  if (!list.length) text(800, 130, "暂无匹配关系，请调整筛选条件", dim, 17);
  if (selected) btn("返回关系", () => choose(selected[0]));
  if (page) btn("上一页", () => set({ netPage: page - 1 }));
  if (list.length > 9)
    bar.append(page + 1 + " / " + Math.ceil(list.length / 9));
  if ((page + 1) * 9 < list.length)
    btn("下一页", () => set({ netPage: page + 1 }));
  text(
    800,
    586,
    "回复只计可追溯的较早消息。每条消息对同一角色的 @ 点名计一次。",
    dim,
    16,
  );
  text(800, 615, "两类关系分开计数，点名不能证明对方收到指令。", dim, 16);
  layer = svg;
  text(
    42,
    631,
    "弦带颜色对应发言者，宽度表示关系次数，箭头指向被回复或被点名的角色。",
    dim,
    16,
  );
  emphasize();
  layoutNetwork();
  info("", "embargo", "migration");
}
