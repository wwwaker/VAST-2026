export const ACTION_LABEL: Record<string, string> = {
  read_file: "读取文件",
  create_file: "创建文件",
  delete_file: "删除文件",
  access_files: "访问文件系统",
  list_files: "列出文件",
  check_email: "查收邮件",
  access_email: "打开邮箱",
  send_email: "发送邮件",
  sent: "邮件发送回执",
  received: "邮件接收回执",
  give_advice: "给出建议",
  ask_agent: "询问 Agent",
  assign_agent_task: "派发 Agent 任务",
  queue_subordinate_task: "向 subordinate 排队任务",
  check_in: "签到",
  check_access: "门禁检查",
  enter_room: "进入房间",
  propose_meeting: "提议会议",
  suggest_contacts: "推荐联系人",
  post_saidit: "向 SaidIT 发帖",
  saidit_post: "SaidIT 帖子记录",
  post_flex: "向 FleX 发帖",
  flex_post: "FleX 帖子记录",
  saidit_post_check: "SaidIT 发帖校验",
};

export function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action;
}

export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function formatPercent(value: number): string {
  if (value === 0) {
    return "0%";
  }
  if (value < 0.01) {
    return `${value.toFixed(4)}%`;
  }

  return `${value.toFixed(2)}%`;
}

export function truncate(value: string, length = 34): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
