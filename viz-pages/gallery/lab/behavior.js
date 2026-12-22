// MC1 comparisons share the disclosure cutoff and the same role selection.
const channelsMC = [
  "comms_huddle",
  "one_on_one_chat",
  "side_huddle",
  "anonymous_post",
  "personal_post",
  "official_post",
];
const channelNames = [
  "内部讨论",
  "一对一",
  "小组讨论",
  "匿名发布",
  "个人发布",
  "官方发布",
];
const isPublic = (e) => e.channel.endsWith("_post");
const pct = (n) => fmt(n * 100) + "%";
const delta = (n, volume = false) =>
  (n > 0 ? "+" : "") + (volume ? n + " 条" : fmt(n * 100) + " 个百分点");
const whoMC = () => (S.everyone === false ? S.mRole || mcAgents[0] : null);
function chooseMC(a) {
  set({ everyone: a === whoMC(), mRole: a });
}
function roleMenu() {
  menu(
    "角色",
    [...mcAgents.map(mcName), "选择角色"],
    whoMC() ? mcAgents.indexOf(whoMC()) : mcAgents.length,
    (i) => set({ mRole: mcAgents[i], everyone: !mcAgents[i] }),
  );
  btn("全体角色", () => set({ everyone: !!whoMC() }), bar, !whoMC());
}
function periodsMC() {
  return [
    data.messages.filter((e) => e.t < "2046-06-05"),
    data.messages.filter((e) => e.t >= "2046-06-05" && e.t <= cutoffMC),
    data.messages.filter((e) => e.t > cutoffMC),
  ];
}
function migration() {
  roleMenu();
  btn("按条数", () => set({ volume: !S.volume }), bar, S.volume);
  const sides = periodsMC()
    .slice(0, 2)
    .map((a) => a.filter((e) => !whoMC() || e.role === whoMC()));
  const lists = sides.map((a) =>
    channelsMC.map((k) => a.filter((e) => e.channel === k)),
  );
  const value = (j, i) => lists[j][i].length / (S.volume ? 1 : sides[j].length);
  const label = (j, i) => (S.volume ? value(j, i) + " 条" : pct(value(j, i)));
  const scale = S.volume ? Math.max(...sides.map((a) => a.length)) : 1;
  canvas();
  mid(750, 42, whoMC() ? mcName(whoMC()) + " · " + whoMC() : "全部角色", W, 23);
  mid(
    750,
    74,
    S.volume ? "条数差 · 危机日 − 危机前" : "占比变化 · 危机日 − 危机前",
    M,
    16,
  );
  const activate = (g, i) => {
    g.classed("compare", true).attr("data-channel", i);
    const highlight = (k) =>
      svg.selectAll(".compare").classed("muted", function () {
        return k != null && +this.dataset.channel !== k;
      });
    hit(
      g,
      channelNames[i] +
        "　" +
        lists[0][i].length +
        " / " +
        sides[0].length +
        " → " +
        lists[1][i].length +
        " / " +
        sides[1].length +
        "\n点击锁定，再点取消",
      () => set({ compare: S.compare === i ? null : i }),
    )
      .on("pointerenter.compare", () => highlight(i))
      .on("pointerleave.compare", () => highlight(S.compare));
    g.classed("muted", S.compare != null && S.compare !== i);
  };
  sides.forEach((a, j) => {
    const x = j ? 1222 : 278,
      y = 325;
    mid(x, 47, j ? "危机日 · 6/5 至 17:25" : "危机前 · 5/17 – 6/4", W, 21);
    sector(x, y, 216, 46, 0, 2 * Math.PI, G);
    let start = 0;
    lists[j].forEach((list, i) => {
      const end = start + (Math.PI * 2 * value(j, i)) / scale;
      if (list.length)
        activate(
          group(() =>
            sector(x, y, 216, 46, j ? -end : start, j ? -start : end, tones[i])
              .attr("stroke", D)
              .attr("stroke-width", 2),
          ),
          i,
        );
      start = end;
    });
    const chosen = S.compare,
      n = chosen == null ? a.filter(isPublic).length : lists[j][chosen].length;
    const c = chosen == null ? C : tones[chosen];
    mid(x, y - 47, chosen == null ? "公开渠道" : channelNames[chosen], c, 20);
    mid(x, y + 14, pct(n / a.length), W, 48);
    mid(x, y + 58, n + " / " + a.length + " 条", M, 20);
    if (chosen != null && n)
      hit(
        group(() => {
          box(x - 69, y + 78, 138, 36, D, 8, c);
          mid(x, y + 102, "查看消息 ↗", c, 16);
        }),
        "查看本期消息",
        () =>
          details(channelNames[chosen] + " · " + n + " 条", lists[j][chosen]),
      );
  });
  channelNames.forEach((name, i) => {
    const y = 140 + 74 * i,
      c = tones[i],
      diff = value(1, i) - value(0, i);
    activate(
      group(() => {
        box(534, y - 30, 432, 60, D, 8, S.compare === i ? c : G);
        for (const j of [0, 1]) {
          const end = j ? 966 : 534,
            cx = j ? 1222 : 278,
            direction = j ? -1 : 1;
          // Route each leader outside the ring from its own sector midpoint.
          const a =
            (Math.PI *
              2 *
              (d3.sum(d3.range(i), (k) => value(j, k)) + value(j, i) / 2)) /
            scale;
          const r = 223 + 5 * (5 - i),
            b = Math.acos((325 - y) / r);
          const pt = (rad, angle) => polar(cx, 325, rad, direction * angle);
          if (lists[j][i].length) {
            const start = pt(216, a);
            path(
              "M" +
                start +
                "L" +
                pt(r, a) +
                "A" +
                r +
                "," +
                r +
                " 0 " +
                (Math.abs(b - a) > Math.PI ? 1 : 0) +
                " " +
                (direction * (b - a) > 0 ? 1 : 0) +
                " " +
                pt(r, b) +
                "H" +
                end,
              c,
              1.8,
            );
            dot(...start, 4, c, D);
          } else line(end - direction * 34, y, end, y, c, 1, "4 5");
          dot(end, y, 5, c);
          mid(j ? 903 : 597, y + 6, label(j, i), W, 19);
        }
        mid(750, y - 4, name, c, 17);
        mid(
          750,
          y + 19,
          delta(diff, S.volume),
          diff > 0 ? C : diff < 0 ? "#ff9a8e" : M,
          15,
        );
      }),
      i,
    );
  });
  mid(
    750,
    607,
    "同色连线对照同一渠道，非消息流转。悬停对比，点击锁定并查阅消息。",
    M,
    17,
  );
  mid(
    750,
    636,
    S.volume
      ? "两圆共用条数尺度，灰色为剩余刻度。观察时长不同，条数不代表频率。"
      : "圆弧长度表示期内占比，公开渠道含匿名、个人和官方发布。",
    M,
    15,
  );
  info("", "roles", "river");
}
