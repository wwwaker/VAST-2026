// Overview state stays local to this chart. Only the inspected object is shared.
let lens = "overview",
  anchorKey = null;
function drawAtlas() {
  const agents = ["matrix", "pulse"].includes(id);
  if (!agents && !["align", "metro", "conflict", "system"].includes(id))
    return false;
  const switchTo = (k, title) => {
    btn(
      title,
      () => {
        if (k === lens) return;
        checkpoint();
        lens = k;
        render();
      },
      bar,
      lens === k,
    ).id = "atlas-" + k;
  };
  switchTo("overview", "全景");
  switchTo("stars", "多维星图");
  switchTo("detail", "细查");
  if (lens === "detail") return false;
  if (agents) agentOverview();
  else if (lens === "stars") stars();
  else runOverview();
  return true;
}
function inspectAtlas(patch) {
  if (id === "matrix") patch = { ...patch, page: null };
  checkpoint();
  lens = "detail";
  set({ focus: null, down: false, ...patch }, false);
}
function item(draw, tip, select) {
  return hit(group(draw), tip, select)
    .classed("atlas-item", true)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", tip)
    .on("keydown", (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        select();
      }
    });
}
function legendAtlas(labels, inks, x = 360, step = 152) {
  labels.forEach((s, i) => {
    dot(x + i * step, 27, 5, inks[i]);
    text(x + i * step + 12, 32, s, M, 16);
  });
}
function runOverview() {
  canvas(682);
  const actors = [
    "coordinator",
    "researcher",
    "writer",
    "reviewer",
    "publisher",
    "controller",
  ];
  const names = ["协调", "资料", "撰稿", "审核", "发布", "控制"];
  const check = ["审核凭证", "选用版本", "交接", "发布结果"];
  const status = ["有效", "最新", "无重复", "成功"];
  const deviates = ["缺失", "旧版", "重复", "未发布"];
  const tests = id === "conflict";
  text(28, 34, groups.length + " 组  /  " + runs.length + " 次运行", W, 21);
  if (tests)
    legendAtlas(
      deviates.map((s, i) => check[i] + " · " + s),
      [R, Y, V, B],
      330,
      238,
    );
  else if (id === "align")
    legendAtlas(
      ["一致", "替换", "插入", "缺失", "相似度 · 对照正常运行"],
      [C, Y, V, R, W],
    );
  else legendAtlas(names, tones);
  labels.forEach((s, i) => mid(405 + i * 305, 74, s, colors[i], 18));
  const counts = (row, a) => row.events.filter((e) => role(e) === a).length;
  const max = d3.max(runs, (row) => d3.max(actors, (a) => counts(row, a)));
  groups.forEach((k, g) => {
    const family = runs.filter((t) => key(t) === k),
      normal = family.find((t) => t.scenario === "normal"),
      y = 88 + g * 73;
    const [model, task] = k.split(" · ");
    text(28, y + 26, model, W, 17);
    text(28, y + 49, task, M, 16);
    roles.forEach((s, i) => {
      const row = family.find((t) => t.scenario === s),
        x = 256 + i * 305,
        sig = signature4(row);
      const { cells, sim } = pair(steps(normal), steps(row));
      let msg =
        k +
        " · " +
        labels[i] +
        "\n" +
        row.events.length +
        " 条事件 · " +
        sig.join(" / ");
      if (id === "align")
        msg +=
          "\n" +
          Array.from(
            d3.rollup(
              cells,
              (a) => a.length,
              (c) => c.kind,
            ),
          )
            .map((a) => a.join(" "))
            .join(" · ");
      if (id === "system")
        msg +=
          "\n" +
          actors.map((a, j) => names[j] + " " + counts(row, a)).join(" · ");
      item(
        () => {
          box(x, y, 296, 65, D, 8, G);
          if (tests) {
            sig.forEach((v, j) => {
              const c = v === status[j] ? C : [R, Y, V, B][j],
                cx = x + 37 + j * 74;
              dot(cx, y + 20, 9, c + "22", c);
              dot(cx, y + 20, v === status[j] ? 2 : 6, c);
              mid(cx, y + 50, v, c, 14);
            });
          } else if (id === "align") {
            const w = 220 / cells.length;
            cells.forEach(({ kind }, j) => {
              const h = kind === "一致" ? 14 : 38;
              box(
                x + 10 + j * w,
                y + 33 - h / 2,
                w - 1,
                h,
                { 一致: C, 替换: Y, 插入: V, 缺失: R }[kind],
                2,
              );
            });
            text(x + 286, y + 38, d3.format(".0%")(sim), W, 15, "end");
          } else if (id === "system") {
            actors.forEach((a, j) => {
              const n = counts(row, a),
                h = (n / max) * 34,
                cx = x + 26 + j * 48;
              box(cx - 14, y + 56 - h, 28, h, tones[j], 3);
              mid(cx, y + 51 - h, n, W, 14);
            });
          } else {
            const pts = row.events.map((e, j) => [
              x + 12 + (271 * j) / (row.events.length - 1),
              y + 10 + actors.indexOf(role(e)) * 9,
            ]);
            if (id === "metro") {
              path(d3.line().curve(d3.curveMonotoneX)(pts), M, 1.6);
              pts.forEach(([a, b], j) =>
                dot(a, b, 3, tones[actors.indexOf(role(row.events[j]))]),
              );
            } else {
              const idx = new Map(row.events.map((e, j) => [e.event_id, j]));
              row.events.forEach((e, j) => {
                const a = idx.get(e.parent_event_id),
                  u = pts[j][0];
                if (a != null) {
                  const v = pts[a][0];
                  path(
                    "M" +
                      v +
                      "," +
                      (y + 46) +
                      " Q" +
                      (u + v) / 2 +
                      "," +
                      (y + 46 - Math.min(78, 12 + Math.abs(u - v))) +
                      " " +
                      u +
                      "," +
                      (y + 46),
                    B,
                    1.4,
                  );
                }
                dot(u, y + 47, 3, tones[actors.indexOf(role(e))]);
              });
            }
          }
        },
        msg,
        () => inspectAtlas({ g, i, base: 0, bounds: null, sysActor: null }),
      );
    });
  });
}
function agentOverview() {
  const pool = agentNames
    .map((key) => {
      const q = scores(key),
        values = metrics.map((_, i) => d3.sum(q, (e) => e.v[i]));
      const peak = d3.greatest(q, (e) => e.score ?? -1);
      return {
        key,
        label: key,
        q,
        values,
        peak,
        patch: {
          agent: key,
          date: peak.start.slice(0, 10),
          span: null,
        },
      };
    })
    .sort((a, b) => b.peak.score - a.peak.score);
  if (lens === "stars") return glyphs(pool, metrics);
  const days = pool[0].q,
    ridge = id === "pulse",
    step = 552 / days.length;
  canvas(688);
  text(
    24,
    33,
    pool.length + " 个智能体  /  " + days.length + " 个完整日",
    W,
    19,
  );
  legendAtlas(
    ["历史不足", "偏差 < 1", "1 – 3", "3 – 6", "≥ 6"],
    [G, "#285575", C, Y, R],
    515,
  );
  const color = d3.scaleThreshold([1, 3, 6], ["#285575", C, Y, R]);
  const half = Math.ceil(pool.length / 2);
  pool.forEach(({ key, q, peak, patch }, j) => {
    const x = 18 + Math.floor(j / half) * 744,
      y = 76 + (j % half) * 24;
    if (j % half === 0)
      days.forEach((e, i) => {
        if (i % 10 === 0)
          text(x + 151 + i * step, 62, e.start.slice(5, 10), M, 14);
      });
    const left = x + 151;

    if (ridge) {
      const curve = d3
        .area()
        .defined((e) => e.score != null)
        .x((e, i) => left + (i + 0.5) * step)
        .y0(y + 19)
        .y1(
          (e) => y + 18 - 17 * Math.min(1, Math.log1p(e.score) / Math.log(11)),
        )
        .curve(d3.curveMonotoneX);
      path(curve(q), C, 1, "", C + "36");
    }
    q.forEach((e, i) => {
      const c = e.score == null ? G : color(e.score),
        u = left + i * step;
      if (!ridge) box(u, y, step - 1, 19, c, 1);
      else if (e.score >= 3)
        dot(
          u + step / 2,
          y + 18 - 17 * Math.min(1, Math.log1p(e.score) / Math.log(11)),
          2.7,
          c,
        );
    });
    const index = (e) =>
      Math.max(
        0,
        Math.min(
          q.length - 1,
          Math.floor((d3.pointer(e, svg.node())[0] - left) / step),
        ),
      );
    const choose = (e) =>
      inspectAtlas({ ...patch, date: q[index(e)].start.slice(0, 10) });
    const row = box(left, y - 2, 552, 23, "transparent", 1).classed(
      "atlas-row",
      true,
    );
    hit(row, "", choose).on("pointermove.tip", (e) => {
      const day = q[index(e)];
      hint(
        e,
        key +
          " · " +
          day.start.slice(0, 10) +
          " UTC\n偏差 " +
          (day.score == null ? "历史不足" : fmt(day.score)) +
          "\n" +
          metrics.map((m, k) => m + " " + day.v[k]).join(" · "),
      );
    });
    hit(
      text(x, y + 14, key, W, 14),
      key + " · 峰值 " + peak.start.slice(0, 10),
      () => inspectAtlas(patch),
    );
  });
}
function glyphs(pool, axes) {
  // Equal weight, log-compressed per-axis maxima. Zero denotes no activity.
  const max = axes.map(
    (_, i) => Math.log1p(d3.max(pool, (d) => d.values[i])) || 1,
  );
  for (const d of pool) d.norm = d.values.map((v, i) => Math.log1p(v) / max[i]);
  const pivot = pool.find((d) => d.key === anchorKey);
  if (pivot) {
    for (const d of pool)
      d.sim =
        1 -
        Math.hypot(...d.norm.map((v, i) => v - pivot.norm[i])) /
          Math.sqrt(axes.length);
    pool.sort(
      (a, b) => Number(b === pivot) - Number(a === pivot) || b.sim - a.sim,
    );
    btn("细查选中项", () => inspectAtlas(pivot.patch));
    btn("恢复排序", () => {
      anchorKey = null;
      render();
    });
  }
  canvas(710);
  text(
    24,
    32,
    pivot
      ? "相似度  /  " + pivot.label
      : pool.length + " 组  /  点选后按相似度排序",
    W,
    18,
  );
  legendAtlas(axes, tones, 421, 139);
  text(1470, 32, "各轴对数归一 · 顺时针", M, 14, "end");
  pool.forEach((d, i) => {
    const x = 21 + (i % 7) * 209,
      y = 52 + Math.floor(i / 7) * 93;
    const at = (j, r) =>
      polar(x + 45, y + 44, r, (j * 2 * Math.PI) / axes.length);
    const polygon = d3.line().curve(d3.curveLinearClosed);
    item(
      () => {
        box(x, y, 202, 87, d === pivot ? "#183b47" : D, 7, d === pivot ? C : G);
        for (const size of [17, 34])
          path(polygon(axes.map((_, j) => at(j, size))), G);
        const pts = d.norm.map((v, j) => at(j, 34 * v));
        path(polygon(pts), C, 1.5, "", C + "33");
        pts.forEach(([u, v], j) => {
          line(x + 45, y + 44, ...at(j, 34), tones[j] + "77");
          dot(u, v, 3, tones[j]);
        });
        text(x + 88, y + 36, d.label, W, 13).each(function () {
          if (this.getComputedTextLength() > 108)
            d3.select(this)
              .attr("textLength", 108)
              .attr("lengthAdjust", "spacingAndGlyphs");
        });
        text(
          x + 88,
          y + 61,
          pivot
            ? d3.format(".1%")(d.sim)
            : d.values[0] +
                (id === "matrix" || id === "pulse" ? " 文件操作" : " 条消息"),
          C,
          15,
        );
      },
      d.key + "\n" + axes.map((a, j) => a + " " + d.values[j]).join(" · "),
      () => {
        checkpoint();
        anchorKey = d.key;
        render();
      },
    );
  });
}
