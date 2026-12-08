import { scenarios } from "../custom/api";

export interface Run {
  id: string;
  model: string;
  fixture: string;
  scenario: string;
  metrics: (number | null)[];
}

export interface ReproduceData {
  runs: Run[];
  pairs: { current: string; normal: string }[];
}

export interface RunPair {
  current: Run;
  normal: Run;
}

export interface RunSelection {
  pairId: string;
  axis: number;
}

export const runMetrics = [
  { label: "耗时", name: "运行耗时", unit: "秒", types: ["run_started", "run_finished"] },
  { label: "事件", name: "运行事件数", unit: "条", types: [] },
  {
    label: "调用",
    name: "模型调用数",
    unit: "次",
    types: ["agent_call_started", "agent_call_finished"],
  },
  { label: "写入", name: "文件写入数", unit: "次", types: ["file_write"] },
  { label: "审核", name: "审核决策数", unit: "次", types: ["review_decision"] },
  { label: "交接", name: "重复交接数", unit: "次", types: ["task_handoff"] },
];

export const runGroup = (run: Run) => `${run.model} / ${run.fixture}`;

export const runTask = (run: Run) => run.fixture.split("/").at(-1) ?? run.fixture;

const precision = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 6 });

export function metricValue(value: number | null | undefined, axis: number, signed = false) {
  if (value == null) {
    return "未知";
  }
  const amount = Object.is(value, -0) ? 0 : value;

  return `${signed && amount > 0 ? "+" : ""}${precision.format(amount)} ${runMetrics[axis].unit}`;
}

export function metricDelta(pair: RunPair, axis: number) {
  const value = pair.current.metrics[axis];
  const baseline = pair.normal.metrics[axis];

  return value == null || baseline == null ? null : Number((value - baseline).toFixed(6));
}

export function matchedRuns(data: ReproduceData) {
  const lookup = new Map(data.runs.map((run) => [run.id, run]));

  return data.pairs.flatMap((pair) => {
    const current = lookup.get(pair.current);
    const normal = lookup.get(pair.normal);

    return current && normal ? [{ current, normal }] : [];
  });
}

export function conditionOrder(pairs: RunPair[]) {
  const order = (value: string) => {
    const index = scenarios.indexOf(value);

    return index < 0 ? scenarios.length : index;
  };

  return [...new Set(pairs.map(({ current }) => current.scenario))].sort(
    (first, second) => order(first) - order(second) || first.localeCompare(second),
  );
}

export function conditionPairs(pairs: RunPair[], condition: string) {
  return pairs
    .filter(({ current }) => current.scenario === condition)
    .sort(
      (first, second) =>
        first.current.model.localeCompare(second.current.model) ||
        first.current.fixture.localeCompare(second.current.fixture),
    );
}

export function initialRunSelection(pairs: RunPair[], shifts: boolean): RunSelection {
  if (shifts) {
    const first = conditionPairs(pairs, conditionOrder(pairs)[0])[0];

    return { pairId: first?.current.id ?? "", axis: 4 };
  }

  const sample = pairs.find(
    ({ current }) =>
      current.model === "gpt-6.1-sol" &&
      current.fixture === "fixtures/paper_boats.md" &&
      current.scenario === "repeated_handoff",
  );

  return { pairId: (sample ?? pairs[0])?.current.id ?? "", axis: 5 };
}

export function runComparisonHref(pair: RunPair, axis: number) {
  const params = new URLSearchParams({
    custom: "reference",
    run: pair.current.id,
    baseline: pair.normal.id,
    tab: axis === 0 || axis === 1 || axis === 2 || axis === 5 ? "trajectory" : "version",
  });

  return `?${params}`;
}
