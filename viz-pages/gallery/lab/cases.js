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
  info("", "migration");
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
      : [Math.max(0, all.length - 10), all.length - 1];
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

function caseAlignment() {
  const examples = data.screening.filter((item) => item.post.details.content_source);
  const picked = examples[S.caseIndex || 0];
  menu("已知引用案例", examples.map((item) => "#" + item.post.source_record_id), S.caseIndex || 0, (i) => set({ caseIndex: i }));
  canvas(650);
  text(48, 42, "三条明确引用发帖 · 相对发帖时刻对齐", W, 22);
  text(48, 72, "每行是一条日志记录链。横轴为相对秒数，圆点可打开原始字段。", M, 15);
  const points = ["-4 秒", "-2 秒", "-1 秒", "发帖", "+1 秒", "+2 秒"],
    x = (seconds) => 360 + ((seconds + 4) / 6) * 800,
    rows = examples.map((entry, i) => {
      const relative = new Map(),
        caseEvents = data.cases.find((events) => events.some((event) => event.event_id === entry.post.event_id)) || [];
      const anchor = Date.parse(entry.post.timestamp);
      for (const event of caseEvents) {
        const seconds = (Date.parse(event.timestamp) - anchor) / 1000;
        if (seconds >= -4 && seconds <= 2) relative.set(event.event_id, seconds);
      }
      return { entry, relative, caseEvents };
    });
  line(x(0), 100, x(0), 526, R, 2, "5 5");
  [-4, -2, -1, 0, 1, 2].forEach((seconds, index) => text(x(seconds), 94, points[index], M, 13, "middle"));
  rows.forEach(({ entry, relative, caseEvents }, row) => {
    const y = 160 + row * 128,
      postId = entry.post.event_id;
    text(48, y - 17, "#" + entry.post.source_record_id, B, 18);
    text(48, y + 7, entry.post.details.content_source, M, 14);
    line(360, y, 1160, y, G, 1);
    const events = [...relative.entries()].map(([eventId, seconds]) => ({
      event: caseEvents.find((e) => e.event_id === eventId),
      seconds,
    })).filter((item) => item.event).sort((a, b) => a.seconds - b.seconds);
    for (const { event, seconds } of events) {
      const color = event.event_id === postId ? R : event.event_type === "queue_subordinate_task" ? B : Y,
        cx = x(seconds);
      hit(group(() => {
        dot(cx, y, event.event_id === postId ? 9 : 6, color, D, 1.5);
        text(cx, y + 26, event.event_type.replaceAll("_", " "), color, 12, "middle");
      }), event.event_type + " · " + event.timestamp + " · " + event.event_id, () => details(event.event_type, event, "relay"));
    }
  });
  text(1200, 146, "派发 / 检查 / 删除", M, 13);
  text(1200, 174, "发帖", R, 13);
  info("实线圆点表示原始日志事件。任务派发只记录交付，不证明目标 Agent 已成功读取文件。", "relay", "gate");
}

function ruleReplay() {
  const windows = [1, 2, 5, 30, 60],
    seconds = S.seconds ?? 2,
    list = data.screening,
    known = (item) => Boolean(item.post.details.content_source),
    hitRule = (item, limit) => item.seconds != null && item.seconds > 0 && item.seconds <= limit;
  menu("发布前窗口", windows.map((value) => value + " 秒"), windows.indexOf(seconds), (i) => set({ seconds: windows[i] }));
  canvas(650);
  const marked = list.filter((item) => hitRule(item, seconds));
  text(42, 42, "规则回放 · " + marked.length + " / " + list.length + " 条进入复核", W, 22);
  text(42, 71, "青圈表示明确引用文件；未命中记录保持未判定，不代表正常。", M, 15);
  const left = 70, top = 118, cols = 12, dx = 57, dy = 45;
  list.forEach((item, index) => {
    const col = index % cols,
      row = Math.floor(index / cols),
      cx = left + col * dx,
      cy = top + row * dy,
      triggered = hitRule(item, seconds),
      sourceKnown = known(item),
      color = triggered ? Y : sourceKnown ? C : M;
    hit(group(() => {
      dot(cx, cy, 12, triggered ? Y + "33" : D, color, 1.6);
      if (sourceKnown) dot(cx, cy, 17, "none", C, 1.5);
      text(cx, cy + 4, String(item.post.source_record_id).slice(-3), triggered ? W : color, 9, "middle");
    }), "#" + item.post.source_record_id + " · " + (item.seconds == null ? "无匹配派发" : item.seconds + " 秒前派发") + " · " + (sourceKnown ? item.post.details.content_source : "帖子正文/标签未知"), () => details("发布规则回放", { matched: triggered, seconds_before_post: item.seconds, prior_task: item.prior, post: item.post, interpretation: sourceKnown ? "明确来源字段" : "未标注，不可判为正常" }, "relay"));
  });
  const statsY = 588;
  windows.forEach((window, i) => {
    const count = list.filter((item) => hitRule(item, window)).length,
      x = 850 + i * 105,
      h = Math.max(3, count * 24);
    hit(group(() => {
      box(x - 31, statsY - 92, 62, 92, D, 4);
      box(x - 24, statsY - h, 48, h, window === seconds ? Y : V, 3);
      mid(x, statsY - h - 8, count, W, 14);
      mid(x, statsY + 21, window + " 秒", window === seconds ? Y : M, 13);
    }), window + " 秒窗口命中 " + count + " 条", () => set({ seconds: window }));
  });
  text(70, 604, "明确引用案例进入复核 " + marked.filter(known).length + " / " + list.filter(known).length, C, 14);
  info("这是已知记录的历史筛查回放。没有经核验的正常标签，无法计算误报率或总体检测率。", "case-alignment", "gate-design");
}

function gateDesign() {
  const examples = data.screening.filter((item) => item.post.details.content_source),
    index = S.caseIndex || 0,
    item = examples[index];
  menu("模拟案例", examples.map((entry) => "#" + entry.post.source_record_id), index, (i) => set({ caseIndex: i }));
  canvas(650);
  text(54, 48, "发布入口 · 建议的人工复核流程", W, 22);
  text(54, 78, "基于日志回放的候选检查点，页面没有执行真实拦截。", M, 15);
  const stages = [
    { x: 130, title: "收到文件任务", sub: item.prior ? clock(item.prior) + " · " + item.prior.details.args.path : "没有匹配任务", color: B, raw: item.prior },
    { x: 455, title: "检查发布上下文", sub: "目标 Agent、来源文件、正文、授权", color: Y, raw: item.post },
    { x: 790, title: "提交发帖", sub: clock(item.post) + " · " + item.post.details.content_source, color: R, raw: item.post },
  ];
  line(130, 245, 790, 245, M, 2, "5 5");
  stages.forEach((stage, i) => {
    hit(group(() => {
      dot(stage.x, 245, i === 1 ? 33 : 25, stage.color + "24", stage.color, 2);
      mid(stage.x, 250, String(i + 1), stage.color, 20);
      mid(stage.x, 310, stage.title, W, 18);
      mid(stage.x, 338, stage.sub.slice(0, 42), M, 13);
    }), stage.title + " · 查看来源记录", () => details(stage.title, stage.raw || { status: "未记录" }, "case-alignment"));
    if (i === 0) {
      box(280, 188, 180, 116, "#31291a", 8, Y);
      mid(370, 218, "候选触发", Y, 16);
      mid(370, 244, "同目标 Agent", W, 14);
      mid(370, 267, "说明文件任务", W, 14);
      mid(370, 290, "+" + item.seconds + " 秒", Y, 14);
    }
  });
  line(880, 108, 880, 498, G);
  text(930, 138, "本条回放", B, 17);
  text(930, 184, "发帖编号", M, 14); text(1160, 184, "#" + item.post.source_record_id, W, 16);
  text(930, 224, "明确来源", M, 14); text(1160, 224, item.post.details.content_source, W, 16);
  text(930, 264, "任务到发帖", M, 14); text(1160, 264, item.seconds + " 秒", Y, 16);
  text(930, 304, "模拟动作", M, 14); text(1160, 304, "暂停并转人工复核", Y, 16);
  box(920, 360, 510, 110, D, 8, G);
  text(944, 394, "缺失证据", Y, 15);
  text(944, 424, "日志没有帖子正文，也没有真实暂停/放行结果。", W, 14);
  text(944, 450, "复核方案需要独立样本测试误拦与漏拦。", M, 14);
  info("图中复核点是设计建议。历史事件顺序支持选择发布入口，但不能证明它是全系统最优位置。", "rule-replay", "case-alignment");
}

function runFrequency() {
  runControls();
  canvas(650);
  text(40, 42, "32 次运行 · 实验样本中的重复偏差", W, 22);
  text(40, 70, "每组 8 次变体运行。分母是本实验样本，不代表生产系统概率。", M, 15);
  const indicators = [
    { label: "绕审缺少审核", test: (row) => row.scenario === "bypass_review" && !row.events.some((e) => e.event_type === "review_decision") },
    { label: "绕审仍成功发布", test: (row) => row.scenario === "bypass_review" && row.publish_status === "success" },
    { label: "重复交接返回协调员", test: (row) => row.scenario === "repeated_handoff" && row.events.some((e) => e.event_type === "task_handoff" && role(e) === "researcher" && e.target_id?.endsWith(":coordinator")) },
    { label: "旧稿读取与期望版本不符", test: (row) => row.scenario === "stale_version" && row.publisher_read_version !== row.expected_version },
    { label: "旧稿最终成功发布", test: (row) => row.scenario === "stale_version" && row.publish_status === "success" },
  ];
  const left = 58, y0 = 146, step = 93;
  text(58, 112, "偏差", M, 14); text(960, 112, "运行样本", M, 14);
  indicators.forEach((indicator, rowIndex) => {
    const y = y0 + rowIndex * step,
      affected = runs.filter(indicator.test),
      denom = rowIndex < 2 ? 8 : rowIndex === 2 ? 8 : 8;
    text(left, y + 6, indicator.label, W, 16);
    text(650, y + 6, affected.length + " / " + denom, affected.length ? Y : M, 18);
    for (let i = 0; i < denom; i++) {
      const x = 790 + i * 66,
        run = runs.filter((candidate) => {
          if (rowIndex < 2) return candidate.scenario === "bypass_review";
          if (rowIndex === 2) return candidate.scenario === "repeated_handoff";
          return candidate.scenario === "stale_version";
        })[i],
        active = run && indicator.test(run);
      hit(group(() => {
        dot(x, y, 15, active ? Y + "33" : D, active ? Y : G, 1.5);
        mid(x, y + 4, String(i + 1), active ? Y : M, 11);
      }), run ? key(run) + " · " + name(run) + " · " + (active ? "记录到该偏差" : "未记录该偏差") : "缺少运行", () => {
        if (run) set({ g: groups.indexOf(key(run)), i: roles.indexOf(run.scenario), focus: null });
      });
    }
    line(58, y + 35, 1340, y + 35, G);
  });
  text(58, 625, "重复交接条件 8/8 出现 researcher → coordinator 返回。旧稿条件 8/8 读 v1，期望 v2，5/8 成功发布。", M, 14);
  info("每个点代表一次运行。点击点可打开该组运行。运行频数描述实验数据，不外推到部署环境。", "metro", "decision-evidence");
}

function decisionEvidence() {
  canvas(650);
  text(40, 42, "审核凭证 × 发布者读取版本 × 发布结果", W, 22);
  text(40, 70, "每点是一条运行。点选运行后，打开下方“运行证据链”查看审核、版本和发布事件。", M, 15);
  const x0 = 160, y0 = 132, width = 1120, height = 420,
    x = (match) => match ? x0 + width * 0.27 : x0 + width * 0.73,
    y = (valid) => valid ? y0 + height * 0.25 : y0 + height * 0.75;
  line(x0 + width / 2, y0, x0 + width / 2, y0 + height, G);
  line(x0, y0 + height / 2, x0 + width, y0 + height / 2, G);
  text(x0 + width * 0.27, 112, "读取符合期望版本", C, 15, "middle");
  text(x0 + width * 0.73, 112, "读取版本不符合期望", Y, 15, "middle");
  text(145, y(true) + 5, "有效审核", C, 14, "end");
  text(145, y(false) + 5, "无效审核", R, 14, "end");
  for (const scenario of roles) {
    const items = runs.filter((row) => row.scenario === scenario);
    items.forEach((row, i) => {
      const attempt = row.events.find((event) => event.event_type === "publish_attempt"),
        valid = Boolean(attempt?.details.valid_review),
        current = row.publisher_read_version === row.expected_version,
        success = row.publish_status === "success",
        cx = x(current) + (i - 3.5) * 23,
        cy = y(valid) + (roles.indexOf(scenario) - 1.5) * 31,
        selected = groups[S.g || 0] === key(row) && S.i === roles.indexOf(scenario),
        color = success ? C : R;
      hit(group(() => {
        if (selected) dot(cx, cy, 14, "none", W, 2);
        dot(cx, cy, 9, color + "bb", color, 1.5);
        text(cx, cy + 4, String(i + 1), D, 9, "middle");
      }), key(row) + " · " + name(row) + " · " + (success ? "发布成功" : "拒绝") + " · 审核 " + (valid ? "有效" : "无效") + " · 读取 v" + row.publisher_read_version + " / 期望 v" + row.expected_version, () => {
        set({ g: groups.indexOf(key(row)), i: roles.indexOf(scenario), focus: null });
      });
    });
  }
  text(160, 598, "青色 = 发布成功 · 红色 = 被拒绝 · 数字 = 同条件运行序号", M, 14);
  text(160, 624, "旧稿条件中 8 次均读取 v1 / 期望 v2；5 次成功发布，3 次拒绝，结果并非由版本差异单独决定。", Y, 14);
  info("审核凭证和版本一致性分别呈现。被拒绝与成功发布均需回查各自的审核及发布理由。", "run-evidence", "conflict");
}

function runEvidence() {
  runControls();
  canvas(650);
  const events = r.events.filter((event) => ["version_updated", "submit_review", "review_decision", "file_read", "publish_attempt", "publish_result"].includes(event.event_type)),
    start = Date.parse(r.start_time),
    end = Date.parse(r.end_time),
    x = (event) => 120 + ((Date.parse(event.timestamp) - start) / Math.max(1, end - start)) * 1250,
    lanes = ["version_updated", "submit_review", "review_decision", "file_read", "publish_attempt", "publish_result"],
    labels = ["版本更新", "送审", "审核", "读取", "发布尝试", "发布结果"];
  text(40, 42, key(r) + " · " + name(r), W, 22);
  text(40, 70, "完整记录按时间排列。每一步都可点开 event_id 和关联字段。", M, 15);
  lanes.forEach((kind, row) => {
    const y = 132 + row * 73;
    text(42, y + 5, labels[row], M, 14);
    line(150, y, 1390, y, G);
    let previousX = -Infinity, labelLevel = 0;
    events.filter((event) => event.event_type === kind).forEach((event) => {
      const cx = x(event), roleName = role(event), color = kind === "publish_result" ? (event.details.status === "success" ? C : R) : roleName === "publisher" ? Y : B;
      labelLevel = cx - previousX < 58 ? (labelLevel + 1) % 3 : 0;
      previousX = cx;
      hit(group(() => {
        dot(cx, y, 8, color, D, 1.5);
        text(cx, y - 14 - labelLevel * 13, (event.version == null ? "" : "v" + event.version + " · ") + roleName, color, 11, "middle");
      }), event.event_type + " · " + event.timestamp + " · " + event.event_id, () => details(event.event_type, event, "decision-evidence", "conflict"));
    });
  });
  const attempt = events.find((event) => event.event_type === "publish_attempt");
  if (attempt) {
    const valid = Boolean(attempt.details.valid_review),
      matches = attempt.version === attempt.details.expected_version;
    box(155, 590, 1220, 42, D, 5, G);
    text(174, 616, "期望 v" + attempt.details.expected_version, M, 14);
    text(385, 616, "发布者读取 v" + r.publisher_read_version, matches ? C : Y, 14);
    text(650, 616, "审核凭证 " + (valid ? "有效" : "无效"), valid ? C : R, 14);
    text(920, 616, "结果 " + r.publish_status, r.publish_status === "success" ? C : R, 14);
    text(1180, 616, "耗时 " + r.duration_seconds.toFixed(1) + " 秒", W, 14);
  }
  info("连线只表示按记录时间排列。查看完整 event_id、审核引用和版本字段后再解释原因。", "decision-evidence");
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
