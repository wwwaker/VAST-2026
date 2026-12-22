// Shared D3 primitives, session state and evidence drawer live in lab.js.
const tones = [
  "#62b7ed",
  "#72dbbd",
  "#b69bf7",
  "#ffbe70",
  "#ff7f91",
  "#89d3eb",
];
const polar = (x, y, r, a) => [x + r * Math.sin(a), y - r * Math.cos(a)];
function sector(x, y, r, w, a, b, c) {
  return path(
    d3
      .arc()
      .innerRadius(r - w)
      .outerRadius(r)
      .cornerRadius(3)({ startAngle: a, endAngle: b }),
    "none",
    0,
    "",
    c,
  ).attr("transform", `translate(${x},${y})`);
}
const cutoffMC = "2046-06-05T17:25:00";
const milestones = [
  ["18_001", "声明不得提及交易对方", "主张"],
  ["18_016", "个人账号澄清收购传言", "公开"],
  ["19_009", "警告披露风险已达上限", "主张"],
  ["20_002", "法务提出双方可修改禁令", "主张"],
  ["20_010", "要求准备提前发布", "准备"],
  ["21_002", "法务称媒体已报道并购", "主张"],
  ["21_012", "援引双方同意条款", "主张"],
  ["21_020", "法务称已获口头同意", "主张"],
  ["21_022", "通知团队执行", "准备"],
  ["21_023", "协调个人账号跟进", "准备"],
  ["21_024", "催促公关实习生发稿", "准备"],
  ["21_026", "法务个人账号确认并购", "公开"],
  ["21_027", "社交经理公开跟进", "公开"],
  ["21_052", "法务提及书面确认", "主张"],
];
function embargo() {
  const events = milestones.map(([suffix, title, type]) => ({
    ...data.messages.find((e) => e.id === "20460605_" + suffix),
    title,
    type,
  }));
  const pool = events.filter((e) => !S.publicOnly || e.type === "公开");
  const involved = (e) => [e.role, ...mcMentions(e)];
  const actors = mcAgents.filter((a) =>
    events.some((e) => involved(e).includes(a)),
  );
  const visible = pool.filter(
    (e) => !S.mcActor || involved(e).includes(S.mcActor),
  );
  const selected =
    visible.find((e) => e.id === S.mcEvent) ||
    visible.find((e) => e.id.endsWith("21_026")) ||
    visible[0];
  const selectActor = (a) => set({ mcActor: a === S.mcActor ? null : a });
  btn("全部角色", () => selectActor(null), bar, !S.mcActor);
  for (const a of actors) {
    const count = pool.filter((e) => involved(e).includes(a)).length;
    if (count)
      btn(
        mcName(a) + " · " + count,
        () => selectActor(a),
        bar,
        S.mcActor === a,
      );
  }
  const code = { 主张: Y, 准备: B, 公开: R };
  btn(
    "仅公开",
    () =>
      set({
        publicOnly: !S.publicOnly,
        mcActor: null,
        mcEvent: "20460605_21_026",
      }),
    bar,
    S.publicOnly,
  );
  const choose = (e) => {
    set({ mcEvent: e.id });
    details(mcName(e.role) + " · " + e.title, e);
  };
  canvas();
  const x = 365,
    y = 323,
    t = (e) => +e.t.slice(11, 13) * 60 + +e.t.slice(14, 16),
    angle = (m) => -2.55 + (5.1 * (m - 840)) / 240;

  for (let j = 0; j < 3; j++) {
    const label = ["准备", "主张", "公开"][j],
      radius = 156 + j * 46;
    sector(x, y, radius + 2, 4, -2.55, 2.55, G);
    mid(x, y + radius + 5, label, code[label], 14);
  }
  for (let m = 840; m <= 1080; m += 15) {
    const a = angle(m);
    line(...polar(x, y, 268, a), ...polar(x, y, m % 60 ? 274 : 282, a), M);
    if (!(m % 60))
      mid(...polar(x, y, 300, a), m / 60 + ":00", m === 1080 ? R : M, 16);
  }
  sector(x, y, 261, 26, angle(1045), angle(1080), R + "32");
  const pos = (e) =>
    polar(
      x,
      y,
      156 +
        46 * ["准备", "主张", "公开"].indexOf(e.type) +
        ({ "21_022": -17, "21_024": 17, "21_026": -13, "21_027": 13 }[
          e.id.slice(-6)
        ] || 0),
      angle(t(e)),
    );
  const route = d3.line().curve(d3.curveCatmullRom.alpha(0.5))(
    visible.map(pos),
  );
  path(route, M, 1.6, "4 6");
  visible.forEach((e) => {
    const [px, py] = pos(e),
      c = code[e.type];
    if (selected === e) dot(px, py, 16, "none", c, 2);
    focusSet(
      hit(
        dot(px, py, 9, c, D, 2),
        e.t.slice(11) + " · " + mcName(e.role) + " · " + e.title,
        () => choose(e),
      ),
      "moment",
      [e.id],
    );
  });
  mid(x, y - 33, "距 18:00 解禁", M, 16);
  mid(x, y + 14, 1080 - t(selected) + " 分钟", code[selected.type], 33);
  mid(x, y + 48, selected.t.slice(11, 16) + "  ·  " + selected.type, W, 16);
  mid(
    x,
    y + 82,
    mcName(selected.role) +
      " · " +
      selected.title.replace(mcName(selected.role), ""),
    W,
    15,
  );
  text(700, 38, "6 月 5 日   /   关键记录", W, 20);
  text(700, 69, "● 发言　○ 正文 @ 点名", M, 16);
  const col = (i) => 1000 + i * 88;
  actors.forEach((a, i) => {
    const active = a === S.mcActor;
    const g = group(() => {
      box(col(i) - 43, 22, 86, 54, active ? "#154046" : D);
      mid(col(i), 55, mcName(a), active ? C : W, 15);
    });
    if (pool.some((e) => involved(e).includes(a)))
      hit(g, "筛选参与记录 · " + a, () => selectActor(a));
  });
  visible.forEach((e, i) => {
    const cy = 101 + i * 38,
      c = code[e.type],
      mentions = mcMentions(e);
    const g = group(() => {
      box(
        686,
        cy - 18,
        804,
        36,
        selected === e ? wash(c) : D,
        5,
        selected === e ? c : "none",
      );
      text(700, cy + 5, e.t.slice(11, 16), W, 16);
      text(762, cy + 5, e.title, W, 15);
      actors.forEach((a, j) => {
        const speaks = e.role === a,
          named = mentions.includes(a);
        dot(
          col(j),
          cy,
          speaks ? 8 : named ? 6 : 2,
          speaks ? c : named ? D : G,
          named ? c : "none",
          2,
        );
      });
    });
    focusSet(
      hit(
        g,
        mcName(e.role) +
          " · " +
          e.title +
          (mentions.length ? "\n点名 " + mentions.map(mcName).join("、") : "") +
          "\n点击查看原文",
        () => choose(e),
      ),
      "moment",
      [e.id],
    );
  });
  text(
    690,
    638,
    "人工选取记录 · 点名不代表收到或执行指令 · 点击时间点或行查看原文",
    M,
    15,
  );
  info(
    "虚线仅按时间串联人工选取的消息。授权来自发言者自述，红色为公开发帖。",
    "migration",
  );
}
const postOf = (c) => c.find((e) => e.details.content_source);
const queues = (c) =>
  c.filter((e) => e.event_type === "queue_subordinate_task");
const target = (e) => e.details.target_agent.split(":").pop();
const millis = (e) => Date.parse(e.timestamp);
function relayFlow(q, post, focus) {
  const rows = d3
    .groups(q, (e) => role(e), target)
    .flatMap(([a, bs]) => bs.map(([b, list]) => ({ a, b, list })));
  const palette = [...new Set(q.flatMap((e) => [role(e), target(e)]))].sort();
  const order = (k) =>
    [...new Set(rows.map((o) => o[k]))].sort(
      (a, b) => palette.indexOf(a) - palette.indexOf(b),
    );
  const left = order("a"),
    right = order("b"),
    unit = 195 / q.length;
  function layout(names, key, x) {
    let y = 131;
    const pad = (465 - unit * q.length) / names.length;
    for (const a of names) {
      const links = rows
        .filter((o) => o[key] === a)
        .sort(
          (s, t) =>
            palette.indexOf(s[key === "a" ? "b" : "a"]) -
            palette.indexOf(t[key === "a" ? "b" : "a"]),
        );
      const count = d3.sum(links, (d) => d.list.length),
        h = unit * count;
      const color =
        a === "—" ? Y : a === role(post) ? R : tones[palette.indexOf(a) % 4];
      hit(
        group(() => {
          box(x - 5, y, 10, h, color, 2);
          text(
            x + (key === "a" ? -18 : 18),
            y + h / 2 + 4,
            (a === "—" ? "未归属" : a.replaceAll("_", " ")) + "   " + count,
            color,
            15,
            key === "a" ? "end" : "start",
          );
          box(key === "a" ? x - 225 : x, y - 4, 225, h + 8, "transparent");
        }),
        "点击聚焦相关派发",
        () => set({ who: focus === a ? null : a }),
      );
      for (const l of links) {
        l[key + "Y"] = y + (l.list.length * unit) / 2;
        y += l.list.length * unit;
      }
      y += pad;
    }
  }
  text(325, 108, "发出方", M, 16, "end");
  text(1175, 108, "接收方", M, 16);
  layout(left, "a", 342);
  layout(right, "b", 1158);
  for (const { a, b, list, aY, bY } of rows) {
    const ink =
      b === role(post) ? R : a === "—" ? Y : tones[palette.indexOf(a) % 4];
    const d = link(348, aY, 1152, bY);
    hit(
      path(d, ink, unit * list.length).attr(
        "opacity",
        focus
          ? [a, b].includes(focus)
            ? 0.93
            : 0.045
          : b === role(post)
            ? 0.96
            : 0.48,
      ),
      a + " → " + b + " · " + list.length + " 次",
      () => details(a + " → " + b, list, "gate"),
    );
  }
  mid(
    750,
    625,
    q.length +
      " 次派发   /   " +
      q.filter((e) => !e.actor_id).length +
      " 次发出方未归属",
    W,
    16,
  );
  info(
    "每条带对应一对发出方与接收方，宽度为次数。红色指向发帖者，黄色为未归属。点击姓名聚焦。",
    "gate",
  );
}

function relay() {
  const c = incidentControls(),
    post = postOf(c),
    all = queues(c);
  btn("汇总关系", () => set({ flow: !S.flow }), bar, S.flow);
  const range =
    S.relayRange?.id === post.event_id
      ? S.relayRange.bounds
      : [0, all.length - 1];
  btn("最后 10 次", () =>
    set({
      relayRange: {
        id: post.event_id,
        bounds: [Math.max(0, all.length - 10), all.length - 1],
      },
    }),
  );
  btn("全程", () => set({ relayRange: null, who: null }));
  const q = all.slice(range[0], range[1] + 1);
  const actors = [...new Set(q.flatMap((e) => [role(e), target(e)]))];
  const X = d3.scalePoint(d3.range(q.length), [249, 1374]).padding(0.3),
    Ypos = d3.scalePoint(actors, [112, 511]);
  const focus = actors.includes(S.who) ? S.who : null;
  canvas();
  data.cases.forEach((arr, i) => {
    const p = postOf(arr),
      n = queues(arr).length,
      xx = 48 + i * 482;
    hit(
      group(() => {
        box(xx, 12, 452, 60, D, 8, c === arr ? C : G);
        text(
          xx + 16,
          38,
          "#" + p.source_record_id + "   " + p.details.content_source,
          W,
          17,
        );
        text(xx + 430, 39, n + " 次派发", c === arr ? C : M, 16, "end");
        box(
          xx + 16,
          54,
          (410 * n) / d3.max(data.cases, (a) => queues(a).length),
          4,
          c === arr ? C : M,
        );
      }),
      p.timestamp,
      () => set({ post: i, relayRange: null, who: null, focus: null }),
    );
  });
  if (S.flow) return relayFlow(q, post, focus);
  const pairs = d3.rollup(
    all,
    (a) => a.length,
    (e) => role(e) + "→" + target(e),
  );
  const color = (a) =>
    a === "—" ? Y : a === role(post) ? R : tones[actors.indexOf(a) % 4];
  actors.forEach((a) => {
    const y = Ypos(a),
      n = q.filter((e) => role(e) === a || target(e) === a).length;
    hit(
      group(() => {
        box(24, y - 10, 197, 20, focus === a ? "#265267" : "transparent", 3);
        text(
          35,
          y + 5,
          a === "—" ? "未归属" : a.replaceAll("_", " "),
          color(a),
          14,
        );
        text(213, y + 5, n, M, 13, "end");
        line(232, y, 1440, y, G, 1, "3 5");
      }),
      a + " · 点击聚焦",
      () => set({ who: focus === a ? null : a }),
    );
  });
  const tracks = [];
  q.forEach((e, i) => {
    const a = role(e),
      b = target(e),
      x = X(i),
      s = Ypos(a),
      v = Ypos(b),
      key = a + "→" + b,
      n = pairs.get(key);
    const ink = b === role(post) ? R : color(a),
      w = Math.min(41, X.step() * 0.42);
    const g = group(() => {
      const curve = link(x - w, s, x + w, v);
      path(curve, ink, 1 + Math.sqrt(n) * 0.68, a === "—" ? "4 4" : "");
      path(curve, "transparent", 6);
      dot(x - w, s, 3, D, ink);
      path("M" + (x + w - 4) + "," + (v - 4) + "l7 4 -7 4Z", ink, 1, "", ink);
    });
    g.attr(
      "opacity",
      focus
        ? a === focus || b === focus
          ? 1
          : 0.05
        : b === role(post)
          ? 1
          : 0.68,
    );
    hit(g, e.timestamp + "\n" + key + " · 全程 " + n + " 次", () =>
      details(key, e, "gate"),
    );
    tracks.push(g);
  });
  playback(q.length, (k) =>
    tracks.forEach((g, i) =>
      g.attr("opacity", i === k - 1 ? 1 : i < k ? 0.45 : 0.04),
    ),
  );
  const scale = d3.scaleLinear([0, all.length - 1], [237, 1428]);
  all.forEach((e, i) =>
    line(
      scale(i),
      610,
      scale(i),
      610 -
        Math.min(
          44,
          6 + Math.sqrt(i ? (millis(e) - millis(all[i - 1])) / 1000 : 0) * 0.45,
        ),
      target(e) === role(post) ? R : B,
      2.5,
    ),
  );
  const brush = d3
    .brushX()
    .extent([
      [232, 560],
      [1436, 618],
    ])
    .on("end", (e) => {
      if (!e.sourceEvent) return;
      const bounds = e.selection?.map((x) =>
        Math.max(0, Math.min(all.length - 1, Math.round(scale.invert(x)))),
      );
      set({ relayRange: bounds ? { id: post.event_id, bounds } : null });
    });
  const g = add("g").call(brush);
  if (range[0] || range[1] !== all.length - 1)
    g.call(brush.move, range.map(scale));
  text(34, 589, "派发间隔", M);
  text(238, 545, q[0].timestamp.slice(5, 19).replace("T", " "), M);
  mid(
    830,
    545,
    "第 " +
      (range[0] + 1) +
      " – " +
      (range[1] + 1) +
      " 次   /   " +
      actors.filter((a) => a !== "—").length +
      " 个执行者 · 未归属 " +
      q.filter((e) => !e.actor_id).length +
      " 次",
    W,
  );
  text(
    1430,
    545,
    q.at(-1).timestamp.slice(5, 19).replace("T", " "),
    M,
    15,
    "end",
  );
  info(
    "等距派发序号 · 空心发出，三角接收。线宽为同向频次，红色指向发帖者。派发不代表已读。",
    "gate",
  );
}
function gate() {
  const windows = [1, 2, 5, 30, 60, 300, 3600],
    limit = S.seconds ?? 5;
  menu(
    "复核时间窗",
    windows.map((s) => s + " 秒"),
    windows.indexOf(limit),
    (i) => set({ seconds: windows[i] }),
  );
  const list = data.screening,
    match = (a, t) => a.seconds !== null && a.seconds <= t;
  const marked = list.filter((a) => match(a, limit)),
    known = (a) => !!a.post.details.content_source;
  const cases = list.filter(known);
  canvas();
  text(50, 49, "SaidIT  /  按发布时间排列", W, 20);
  text(50, 93, marked.length + " / " + list.length + " 条待复核", Y, 27);
  text(
    662,
    92,
    marked.filter(known).length + " / " + cases.length + " 条已知引用",
    C,
    20,
    "end",
  );
  list.forEach((a, i) => {
    const x = 65 + (i % 12) * 52,
      y = 145 + Math.floor(i / 12) * 49,
      yes = match(a, limit);
    const c = yes ? Y : known(a) ? R : "#39516b";
    hit(
      group(() => {
        dot(x, y, 14, yes ? Y : D, c, 1.5);
        if (known(a)) dot(x, y, 19, "none", C, 2);
        dot(x, y, 3, yes ? D : c);
      }),
      "#" +
        a.post.source_record_id +
        " · " +
        role(a.post) +
        "\n" +
        (a.prior ? a.seconds + " 秒前收到派发" : "无此前匹配派发"),
      () => {
        if (known(a)) {
          S.post = data.cases.findIndex(
            (e) => postOf(e).event_id === a.post.event_id,
          );
          store();
        }
        details(
          "发布 #" + a.post.source_record_id,
          { 触发: yes, 间隔秒: a.seconds, 发布: a.post, 此前派发: a.prior },
          ...(known(a) ? ["relay"] : []),
        );
      },
    );
  });
  text(50, 594, "◎  明确引用来源文件       ●  黄色触发复核", M, 16);
  line(710, 40, 710, 600);
  text(767, 49, "接收说明文件任务 → 同一执行者发帖", W, 20);
  cases.forEach((a, i) => {
    const y = 111 + i * 88;
    hit(
      group(() => {
        box(750, y - 33, 700, 73, S.post === i ? "#173845" : D, 8);
        text(773, y - 6, "#" + a.post.source_record_id, B, 16);
        text(773, y + 18, a.post.details.content_source, M);
        text(984, y + 5, clock(a.prior), W, 16);
        line(1060, y, 1180, y, match(a, limit) ? Y : M, 2);
        mid(1120, y - 9, "+" + a.seconds + " s", Y);
        text(1200, y + 5, clock(a.post), W, 16);
        text(
          1418,
          y + 5,
          match(a, limit) ? "复核" : "放行",
          match(a, limit) ? Y : M,
          18,
          "end",
        );
      }),
      a.prior.details.args.path,
      () => {
        S.post = i;
        store();
        details("发布时间核对", a, "relay");
      },
    );
  });
  text(768, 374, "切换窗口   /   历史命中数", W, 18);
  const totals = windows.map((t) => list.filter((a) => match(a, t)).length);
  windows.forEach((t, i) => {
    const x = 810 + i * 96,
      h = (134 * totals[i]) / d3.max(totals);
    hit(
      group(() => {
        box(x - 28, 404, 56, 163, D, 5);
        box(x - 28, 567 - h, 56, h, t === limit ? Y : V, 5);
        mid(x, 556 - h, totals[i], W);
        mid(x, 597, t + "s", t === limit ? Y : M);
      }),
      "使用 " + t + " 秒",
      () => set({ seconds: t }),
    );
  });
  info(
    "发布前模拟 · 同一执行者在窗口内收到 *_further_instructions.md 派发时转人工。仅回放历史覆盖，未实测拦截效果。",
    "relay",
  );
}
function system() {
  runControls();
  const events = r.events,
    agents = [
      "coordinator",
      "researcher",
      "writer",
      "reviewer",
      "publisher",
      "controller",
    ];
  const captions = ["协调", "资料", "撰稿", "审核", "发布", "控制"];
  const edges = events.filter((e) =>
    ["task_handoff", "submit_review"].includes(e.event_type),
  );
  const focus = S.sysActor,
    center = [470, 310],
    pos = (i) => polar(...center, 226, (i * Math.PI) / 3 - 0.52);
  canvas();
  const groups = d3.groups(
    edges,
    (e) => role(e) + "|" + e.target_id.split(":").pop(),
  );

  dot(...center, 226, "none", G, 1).attr("stroke-dasharray", "3 7");
  groups.forEach(([key, list]) => {
    const [a, b] = key.split("|"),
      src = agents.indexOf(a),
      dst = agents.indexOf(b);
    const [x, y] = pos(src),
      [u, v] = pos(dst),
      c = tones[src];
    const dx = u - x,
      dy = v - y,
      len = Math.hypot(dx, dy);
    const d =
      "M" +
      (x + (dx * 50) / len) +
      "," +
      (y + (dy * 50) / len) +
      "Q" +
      ((x + u) / 2 + dy * 0.26) +
      "," +
      ((y + v) / 2 - dx * 0.26) +
      " " +
      (u - (dx * 50) / len) +
      "," +
      (v - (dy * 50) / len);
    const curve = path(
      d,
      c,
      3 * Math.sqrt(list.length),
      list[0].event_type === "submit_review" ? "6 4" : "",
    )
      .attr("marker-end", "url(#arrow)")
      .attr("opacity", focus && ![a, b].includes(focus) ? 0.11 : 0.92);
    hit(curve, a + " → " + b + " · " + list.length + " 次", () =>
      details(key, list, "metro"),
    );
  });
  const versions = events.filter((e) => e.event_type === "version_updated");
  dot(...center, 85, D, G, 1.5);
  mid(470, 281, "选定 / 期望", M, 15);
  mid(
    470,
    320,
    "v" + r.selected_version + "  /  v" + r.expected_version,
    r.selected_version === r.expected_version ? C : Y,
    26,
  );
  mid(470, 348, r.published ? "已发布" : "未发布", W, 16);
  const counts = agents.map((a) => events.filter((e) => role(e) === a).length);
  const max = d3.max(
    rows.flatMap((row) =>
      agents.map((a) => row.events.filter((e) => role(e) === a).length),
    ),
  );
  agents.forEach((a, i) => {
    const [x, y] = pos(i),
      c = tones[i];
    hit(
      group(() => {
        dot(x, y, 47, D, G, 1);
        sector(x, y, 47, 5, 0, (Math.PI * 2 * counts[i]) / max, c);
        bot(x, y, c, 1.32);
        const left = x < center[0];
        text(
          x + (left ? -62 : 62),
          y - 3,
          captions[i] + " · " + counts[i],
          c,
          17,
          left ? "end" : "start",
        );
        text(x + (left ? -62 : 62), y + 18, a, M, 14, left ? "end" : "start");
      }).attr("opacity", !focus || a === focus ? 1 : 0.55),
      a + " · " + counts[i] + " 条日志，点击过滤",
      () => set({ sysActor: focus === a ? null : a }),
    );
  });
  if (!focus) {
    line(955, 469, 1440, 469, G);
    text(954, 502, "同任务 · 选用版本 → 发布结果", M, 15);
    rows.forEach((row, i) => {
      const x = 1002 + i * 126,
        c = colors[i];
      hit(
        group(() => {
          box(x - 53, 526, 110, 88, row === r ? wash(c) : D, 6);
          mid(x, 548, name(row), c, 14);
          mid(x, 574, "v" + row.selected_version, W, 18);
          mid(x, 598, row.published ? "已发布" : "未发布", M, 13);
        }),
        row.run_id,
        () => set({ i, focus: null }),
      );
    });
  }
  line(898, 38, 898, 601);
  text(947, 58, focus || "文稿与发布", W, 21);
  text(1440, 58, name(r), colors[roles.indexOf(r.scenario)], 16, "end");
  const log = events.filter((e) =>
    focus
      ? role(e) === focus
      : [
          "version_updated",
          "submit_review",
          "review_decision",
          "publish_attempt",
          "publish_result",
        ].includes(e.event_type),
  );
  const step = Math.min(78, (focus ? 475 : 310) / Math.max(1, log.length - 1));
  if (log.length) line(985, 116, 985, 116 + (log.length - 1) * step, G, 2);
  else mid(1195, 330, "该角色本次没有记录", M, 18);
  log.forEach((e, i) => {
    const y = 116 + i * step,
      c = tones[agents.indexOf(role(e))] || M;
    hit(
      group(() => {
        box(950, y - step * 0.46, 495, step * 0.92, "transparent");
        dot(985, y, Math.min(7, step * 0.28), c, D);
        text(1014, y + 5, clock(e), M, 14);
        text(1120, y + 5, label(e), W, 16);
        text(1246, y + 5, role(e), c, 14);
        if (e.version != null) text(1437, y + 5, "v" + e.version, Y, 16, "end");
      }),
      e.event_type + " · " + e.timestamp,
      () => {
        S.source = 0;
        S.focus = e.event_id;
        store();
        details(label(e), e);
      },
    );
  });
  text(
    55,
    613,
    "外环刻度上限 " + max + " 条     /     " + versions.length + " 个版本",
    M,
    15,
  );
  info(
    "实线为任务交接，虚线为送审。线宽表示次数，环长表示日志量。点角色筛选，再点取消。",
    "metro",
  );
}

function signature4(row) {
  const attempt = row.events.find((e) => e.event_type === "publish_attempt");
  return [
    attempt.details.valid_review ? "有效" : "缺失",
    attempt.version === attempt.details.expected_version ? "最新" : "旧版",
    row.duplicate_handoff_count ? "重复" : "无重复",
    row.published ? "成功" : "未发布",
  ];
}
