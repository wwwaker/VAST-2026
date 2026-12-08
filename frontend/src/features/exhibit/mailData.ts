import type { TraceData } from "./Trace";

export type MailGrouping = "department" | "team";

export type MailEdge = TraceData["edges"][number];

const departments = new Map([
  ["executive_suite", { name: "管理层", color: "light-dark(#4a529e, #85a7f5)" }],
  ["products", { name: "产品", color: "light-dark(#358073, #6fdfcd)" }],
  ["human_resources", { name: "人力资源", color: "light-dark(#8156a1, #c8a9f0)" }],
  ["legal", { name: "法务", color: "light-dark(#346b9e, #8fb9e3)" }],
  ["information_technologies", { name: "信息技术", color: "light-dark(#257287, #79bfd1)" }],
  ["customer_support", { name: "客服", color: "light-dark(#a66435, #e8b08b)" }],
]);

export function readableName(id: string) {
  const key = id.split(":").at(-1)?.split("/").at(-1) ?? id;

  return key.replaceAll("_", " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function aggregateMail(data: TraceData, mode: MailGrouping) {
  const people = new Map(data.people.map((person) => [person.id, person]));
  const membership = new Map(data.people.map((person) => [person[mode], person.department]));
  const departmentOrder = [...departments.keys()];

  const groups = [...membership]
    .map(([id, department]) => {
      const idKey = id.split(":").at(-1) ?? "";
      const departmentKey = department.split(":").at(-1) ?? "";
      const index = departmentOrder.indexOf(departmentKey);
      const label = !id ? "未标注" : (departments.get(idKey)?.name ?? readableName(id));

      return {
        id,
        label: mode === "team" && id.includes(":department:") ? `${label}直属` : label,
        color: departments.get(departmentKey)?.color ?? "light-dark(#616f7c, #9baec1)",
        order: index < 0 ? departmentOrder.length : index,
      };
    })
    .sort(
      (first, second) =>
        first.order - second.order ||
        Number(!first.id) - Number(!second.id) ||
        first.id.localeCompare(second.id),
    );

  const indices = new Map(groups.map((group, index) => [group.id, index]));
  const matrix = groups.map(() => groups.map(() => 0));
  const edges = new Map<string, MailEdge[]>();
  let total = 0;

  for (const edge of data.edges) {
    const sender = people.get(edge.source);
    const recipient = people.get(edge.target);
    const source = sender && indices.get(sender[mode]);
    const target = recipient && indices.get(recipient[mode]);
    if (source === undefined || target === undefined) {
      continue;
    }
    matrix[source][target] += edge.count;
    total += edge.count;
    const key = `${source}:${target}`;
    const pair = edges.get(key) ?? [];
    pair.push(edge);
    edges.set(key, pair);
  }

  const personName = (id: string) => {
    const label = people.get(id)?.name;

    return !label || label === id ? readableName(id) : label;
  };

  return {
    groups,
    matrix,
    total,
    personName,
    outgoing: matrix.map((counts) => counts.reduce((sum, count) => sum + count, 0)),
    edges: (source: number, target: number) => edges.get(`${source}:${target}`) ?? [],
  };
}

export type MailAggregation = ReturnType<typeof aggregateMail>;

export interface Direction {
  source: number;
  target: number;
}

export interface MailViewState {
  mode: MailGrouping;
  direction: { source: string; target: string } | null;
}

export function mailDirection(mail: MailAggregation, selection: MailViewState["direction"]) {
  if (!selection) {
    return null;
  }
  const source = mail.groups.findIndex(({ id }) => id === selection.source);
  const target = mail.groups.findIndex(({ id }) => id === selection.target);

  return source < 0 || target < 0 ? null : { source, target };
}
