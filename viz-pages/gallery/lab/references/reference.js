const pages = [
  {
    title: "提前披露前，哪些线索汇到了一起？",
    summary:
      "团队把 23 轮中的外部压力、内部泄露和决策放到同一条时间线上。他们认为，多条零散线索逐渐拼出交易信息。法务面对合同风险和董事会压力时，未见合规裁决者同步回应，随后自行确认并购。",
    note: "时间口径有差异。原图以 17:00 标记事件轮次，本项目按消息时间将法务个人账号确认定位在 17:25。",
    figures: ["23 轮事件与线索汇合", "法务决策时的外部压力与合规回应"],
  },
  {
    title: "哪些行为偏离了平时的沟通方式？",
    summary:
      "团队对照内部讨论和公开发言，发现 5 月 29 日社交经理曾在个人账号同时提到双方负责人。他们还用网络图标出被点名后没有发言的角色，追查危机期间谁在承担额外职责。",
    note: "图中的沉默指观察时段内未见后续发言。它不能单独证明角色离线、失去权限或已移交职责。",
    figures: [
      "5 月 29 日个人发帖与敏感姓名",
      "合规裁决与平台信任角色的未回应时段",
    ],
  },
  {
    title: "正式披露之前，有哪些预警信号？",
    summary:
      "团队把实习生的内部状态与法务记录的保密要求对照，发现实习生曾提到从茶水间附近听来的信息。他们再按渠道查看合规裁决者的活动，提出非正式交流和个人发帖可能超出日常监督范围。",
    note: "本地日志补充：5 月 29 日的帖子曾引发上报、删帖和暂停发布。5 月 30 日引入合规监督。记录能说明当时已有处置，不能直接确定监督权限。",
    figures: ["实习生内部状态中的并购线索", "合规裁决者参与的沟通渠道"],
  },
];
const $ = (s) => document.querySelector(s);
const n = Number(new URLSearchParams(location.search).get("q"));
const q = [1, 2, 3].includes(n) ? n : 1;
const page = pages[q - 1];
$("#number").textContent = "Q" + q;
$("h1").textContent = page.title;
$("#summary").textContent = page.summary;
$("#note").textContent = page.note;
const dialog = $("dialog");
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
const related = [
  ["乌得勒支大学 · 事件弧线", "b771efa5-4e01-4639-9451-2545e36c7c6c"],
  ["Mission Control · 证据检索", "4e12b506-655d-4b02-bdb5-26192fe73771"],
];
for (const [title, id] of related) {
  const a = document.createElement("a");
  a.href = "https://www.ieeevis.org/year/2026/program/content/" + id + "/";
  a.textContent = title + " · IEEE 摘要 ↗";
  a.target = "_blank";
  a.rel = "noopener";
  $("#related").append(a);
}
async function load() {
  const response = await fetch("local/q" + q + ".json");
  if (!response.ok) throw Error("Missing local reference");
  const data = await response.json();
  for (const paragraph of [data.question, ...data.answer]) {
    const p = document.createElement("p");
    p.textContent = paragraph;
    $("section").append(p);
  }
  data.figures.forEach(({ image, caption }, i) => {
    const fig = document.createElement("figure");
    const label = document.createElement("figcaption");
    label.textContent = "图 " + q + "." + (i + 1) + "　" + page.figures[i];
    const button = document.createElement("button");
    button.setAttribute("aria-label", "放大" + label.textContent);
    const img = new Image();
    img.src = "local/" + image;
    img.alt = page.figures[i];
    button.append(img);
    button.onclick = () => {
      $("dialog img").src = img.src;
      $("dialog img").alt = img.alt;
      $("dialog p").textContent = caption;
      dialog.showModal();
    };
    fig.append(label, button);
    $("#figures").append(fig);
  });
}
load().catch(() => {
  $("details").hidden = true;
  $("#figures").textContent =
    "本机未载入参考图文，可通过原始答卷查看图 " + q + ".1 与 " + q + ".2。";
  $("#figures").append($("#source").cloneNode(true));
});
