export const actors = [
  "controller",
  "coordinator",
  "researcher",
  "writer",
  "reviewer",
  "publisher",
];
export const names = [
  "控制器",
  "协调员",
  "研究员",
  "撰稿人",
  "审核员",
  "发布者",
];
export const conditions = [
  "normal",
  "bypass_review",
  "repeated_handoff",
  "stale_version",
];
export const labels = ["正常", "绕审", "重复交接", "旧稿"];
export const stages = [
  "建单",
  "分派",
  "采集",
  "退回",
  "交稿",
  "成稿",
  "路由",
  "送审",
  "审核",
  "移交",
  "读取",
  "尝试",
  "结果",
];
const fixtures = {
  paper_boats: "纸船工坊",
  equipment_handover: "设备交接",
  garden_status: "校园花园",
};
const types = {
  run_started: "运行开始",
  run_finished: "运行结束",
  agent_call_started: "调用开始",
  agent_call_finished: "调用结束",
  agent_message: "消息",
  task_handoff: "任务交接",
  task_created: "建立任务",
  file_read: "读取文件",
  file_write: "写入文件",
  version_updated: "版本生成",
  submit_review: "送审",
  review_decision: "审核决定",
  workflow_route: "系统路由",
  publish_attempt: "发布尝试",
  publish_result: "发布结果",
};
function stage(e) {
  switch (e.event_type) {
    case "task_created":
      return 0;
    case "task_handoff":
      return e.b === 1 ? 3 : e.b === 2 ? 1 : e.b === 3 ? 4 : 9;
    case "file_read":
      return e.a === 2 ? 2 : e.a === 5 ? 10 : -1;
    case "version_updated":
      return 5;
    case "workflow_route":
      return 6;
    case "submit_review":
      return 7;
    case "review_decision":
      return 8;
    case "publish_attempt":
      return 11;
    case "publish_result":
      return 12;
    default:
      return -1;
  }
}
export function prepare(runs) {
  const groups = [
    ...new Set(
      runs.map(
        (r) =>
          r.model + " · " + fixtures[r.fixture.split("/").pop().split(".")[0]],
      ),
    ),
  ].sort();
  const index = (id) => actors.indexOf(id?.split(":").pop());
  for (const r of runs) {
    r.group = groups.indexOf(
      r.model + " · " + fixtures[r.fixture.split("/").pop().split(".")[0]],
    );
    r.kind = conditions.indexOf(r.scenario);
    r.id = r.group * 4 + r.kind;
    r.code = "G" + (r.group + 1) + " · " + labels[r.kind];
    r.list = r.events.map((raw, i) => {
      const e = {
        ...raw,
        raw,
        i,
        a: index(raw.actor_id),
        b: index(raw.target_id),
        d: raw.details || {},
        name: types[raw.event_type] || raw.event_type,
      };
      e.stage = stage(e);
      e.link = ["task_handoff", "submit_review", "workflow_route"].includes(
        e.event_type,
      );
      e.key = [e.stage, e.a, e.b].join("/");

      e.label =
        (stages[e.stage] || e.name) + (e.version ? " v" + e.version : "");
      if (e.stage === 8) e.label = e.d.approved ? "通过" : "驳回";
      if (e.stage === 12)
        e.label = e.d.status === "success" ? "已发布" : "已拒绝";
      return e;
    });
    r.steps = r.list.filter((e) => e.stage >= 0);
    r.cells = stages.map((_, i) => r.steps.filter((e) => e.stage === i));
    r.attempt = r.cells[11][0];
    r.result = r.cells[12][0];
    r.read =
      r.list.find((e) => e.event_id === r.attempt.d.read_event_id) ||
      r.cells[10].at(-1);
    r.review = r.list.find((e) => e.event_id === r.attempt.d.review_event_id);
    r.stale = r.read.version !== r.attempt.d.expected_version;
    r.success = r.result.d.status === "success";
    r.path = r.steps.map((e) => e.key).join(",");
  }
  runs.sort((a, b) => a.id - b.id);
  for (const r of runs) {
    r.base = runs.find((b) => b.group === r.group && b.kind === 0);
  }
  return { runs, groups };
}
