import type { Dispatch, SetStateAction } from "react";
import type { TraceData } from "./Trace";

type Agent = TraceData["agents"][number];
export type AgentSlot = 0 | 1;

export type AgentDateRange = [string, string];

export interface AgentViewState {
  range: AgentDateRange;
  slots: [string, string];
}

export interface AgentViewProps {
  agents: TraceData["agents"];
  state: AgentViewState;
  setState: Dispatch<SetStateAction<AgentViewState>>;
}

const dayMs = 86_400_000;

export const agentMetrics = [
  { label: "活跃天数", unit: "天" },
  { label: "读取", unit: "条", event: "read_file" },
  { label: "创建", unit: "条", event: "create_file" },
  { label: "排队", unit: "条", event: "queue_subordinate_task" },
  { label: "会议提议", unit: "条", event: "propose_meeting" },
  { label: "给建议", unit: "条", event: "give_advice" },
] as const;

function agentName(agent: Agent) {
  const source = agent.id.split(":").slice(2).join(":");
  const person = source.split(/[:/]/).at(-1) ?? source;
  const label = person.replaceAll("_", " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

  return agent.name && agent.name !== agent.id ? agent.name : label;
}

function summarizeAgent(agent: Agent, start: string, endExclusive: string) {
  if (!agent.daily.length && agent.total > 0) {
    return null;
  }
  const days = new Set<string>();
  const counts = Array<number>(agentMetrics.length - 1).fill(0);
  for (const [date, ...values] of agent.daily) {
    if ((start && date < start) || (endExclusive && date >= endExclusive)) {
      continue;
    }
    days.add(date);
    values.forEach((count, index) => {
      counts[index] += count;
    });
  }

  const events = counts.reduce((sum, count) => sum + count, 0);

  return {
    days: days.size,
    counts,
    breadth: counts.filter((count) => count > 0).length,
    total: events,
    mean: days.size ? events / days.size : null,
  };
}

export interface AgentProfile {
  id: string;
  name: string;
  logCount: number;
  stats: ReturnType<typeof summarizeAgent>;
}

export function agentProfiles(agents: Agent[], [start, end]: AgentDateRange): AgentProfile[] {
  const profiles = agents.map((agent) => ({ agent, name: agentName(agent) }));
  const nameCounts = new Map<string, number>();
  const endExclusive = end ? new Date(Date.parse(end) + dayMs).toISOString().slice(0, 10) : "";
  for (const { name } of profiles) {
    nameCounts.set(name.toLowerCase(), (nameCounts.get(name.toLowerCase()) ?? 0) + 1);
  }

  return profiles.map(({ agent, name }) => {
    // The same person may have distinct Agent/person and agent:person record identities.
    const source = agent.id.split(":").slice(2).join(":");
    const kind = source.slice(0, source.lastIndexOf(":")) || source;

    return {
      id: agent.id,
      name: (nameCounts.get(name.toLowerCase()) ?? 0) > 1 ? `${name} · ${kind}` : name,
      logCount: agent.total,
      stats: summarizeAgent(agent, start, endExclusive),
    };
  });
}

export function agentValues(profile?: AgentProfile) {
  return profile?.stats
    ? [profile.stats.days, ...profile.stats.counts]
    : agentMetrics.map(() => null);
}

export function dateBounds(agents: Agent[]) {
  let first = "";
  let last = "";
  for (const agent of agents) {
    for (const [day] of agent.daily) {
      if (!first || day < first) {
        first = day;
      }
      if (day > last) {
        last = day;
      }
    }
  }

  return [first, last] as const;
}

export function selectAgent(state: AgentViewState, slot: AgentSlot, id: string): AgentViewState {
  if (id && id === state.slots[1 - slot]) {
    return state;
  }

  return {
    ...state,
    slots: slot === 0 ? [id, state.slots[1]] : [state.slots[0], id],
  };
}

export function toggleAgent(state: AgentViewState, id: string): AgentViewState {
  const [first, second] = state.slots;
  if (first === id) {
    return selectAgent(state, 0, "");
  }
  if (second === id) {
    return selectAgent(state, 1, "");
  }

  return selectAgent(state, first ? 1 : 0, id);
}

export function agentLogHref(id: string, [start, end]: AgentDateRange, event?: string) {
  const params = new URLSearchParams({ dataset: "MC2", actor: id });
  if (start) {
    params.set("start_us", String(Date.parse(start) * 1000));
  }
  if (end) {
    params.set("end_us", String((Date.parse(end) + dayMs) * 1000));
  }
  if (event) {
    params.set("types", event);
  }

  return `/api/events?${params}`;
}
