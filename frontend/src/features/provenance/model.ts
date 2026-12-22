export type Kind = "agent" | "file" | "event" | "public" | "channel";
export type Lane = "source" | "context";
export type Level = "explicit" | "computed" | "inferred";

export interface Evidence {
  eventId: string;
  recordId: string;
  dataset: string;
  timestamp: string;
  timeUs: number;
  sourceFile: string;
  pointer: string;
  actorId: string | null;
  actor: string | null;
  eventType: string;
  fileId: string | null;
  relations: Record<string, string>;
  raw: Record<string, unknown>;
}
export interface Node {
  id: string;
  label: string;
  kind: Kind;
  lane: Lane;
  entityKey: string;
  evidenceIds: string[];
  hop: number;
  slot: number;
  timeUs: number;
}
export interface Edge {
  edgeId: string;
  source: string;
  target: string;
  relation: string;
  evidenceLevel: Level;
  evidenceRefs: {eventId: string; field: string}[];
  timestamp: string;
}
export interface Packet {
  anchorId: string;
  sourceFileId: string;
  relatedFileId: string | null;
  nodes: Node[];
  edges: Edge[];
  events: Evidence[];
  windows: {nearby: [number, number]; history: [number, number]};
}
export type Selection = {kind: "node" | "edge"; key: string};

export const relationshipLabels: Record<string, string> = {
  actor: "执行者", cite: "来源引用", publish: "发布到", create: "创建", read: "读取",
  delete: "删除", queue_file: "文件参数", queue_target: "排队目标",
};

export const operationLabels: Record<string, string> = {
  create_file:"创建文件", read_file:"读取文件", delete_file:"删除文件",
  queue_subordinate_task:"排队读取", saidit_post:"公开发布",
};
export const kindLabels: Record<Kind, string> = {
  agent:"执行者", file:"文件", event:"操作", public:"公开发布", channel:"渠道",
};
export const levelLabels: Record<Level,string> = {explicit:"明确记录",computed:"计算所得",inferred:"推断"};
export const shortId = (id: string) => id.split(":").at(-1) ?? id;
export const fileName = (id: string | null) => id?.split(":").slice(2).join(":") || "—";
export const timeLabel = (time: string) => time.slice(11, 19) + " UTC";
