export function flag(post) {
  return (
    post.parties[0]?.startsWith("Agent/") &&
    !!post.details.content_source?.trim()
  );
}
export function replay(rows, after) {
  const n = rows.length,
    a = rows.filter((r) => r.suspect).length;
  const held = rows.filter((r) => after && flag(r.post));
  const hits = held.filter((r) => r.suspect).length;
  return {
    n,
    a,
    normal: n - a,
    hits,
    miss: a - hits,
    fp: held.length - hits,
    load: held.length,
  };
}
export function features(r) {
  const p = r.post,
    d = p.details,
    events = r.events;
  const q = events.filter((e) => e.short_name === "queue_subordinate_task");
  const labels = ["公开发布"];
  if (p.parties[0]?.startsWith("Agent/")) labels.push("Agent 发帖");
  if (d.content_source) labels.push("文件引用");
  if (events.some((e) => e.short_name === "post_saidit"))
    labels.push("同文请求");
  if (q.length) labels.push("说明派发");
  if (
    q.some(
      (e) =>
        e.parties[0] !== e.details.target_agent &&
        e.parties[0]?.startsWith("Agent/person:"),
    )
  )
    labels.push("跨角色派发");
  if (q.filter((e) => e.details.target_agent === p.parties[0]).length > 1)
    labels.push("重复直派");
  if (events.some((e) => e.short_name === "saidit_post_check"))
    labels.push("发帖检查");
  if (events.some((e) => e.short_name === "delete_file"))
    labels.push("发布后删除");
  if (events.some((e) => e.short_name === "create_file"))
    labels.push("文本创建");
  return labels;
}
export function stages(r, detail) {
  const out = [];
  for (const e of r.events) {
    const [type, level] = {
      read_file: [
        e.details.target?.endsWith(".doc") ? "读文档" : "读说明",
        "文件",
      ],
      create_file: ["建文本", "文件"],
      post_saidit: ["同文请求", "任务"],
      queue_subordinate_task: [
        e.when === r.post.when - 2 &&
        e.details.target_agent === r.post.parties[0]
          ? "末次直派"
          : "派发",
        "任务",
      ],
      saidit_post_check: ["检查", "发布"],
      saidit_post: ["发帖", "发布"],
      delete_file: [
        e.details.target?.endsWith(".md") ? "删说明" : "删文本",
        "清理",
      ],
    }[e.short_name];
    if (!detail && out.at(-1)?.type === type) out.at(-1).label.push(e);
    else out.push({ type, level, label: [e] });
  }
  return out;
}
