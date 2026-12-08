import {
  agentLogHref,
  agentMetrics,
  agentValues,
  dateBounds,
  selectAgent,
  type AgentProfile,
  type AgentSlot,
  type AgentViewProps,
  type AgentViewState,
} from "./agent-activity";
import { number } from "./primitives";

const slots = [0, 1] as const;
const slotLabels = ["A", "B"] as const;

export function AgentDateFilter({ agents, state, setState }: AgentViewProps) {
  const [start, end] = state.range;
  const [first, last] = dateBounds(agents);

  function changeDate(slot: AgentSlot, value: string) {
    setState((current) => {
      const [from, to] = current.range;

      return {
        ...current,
        range:
          slot === 0
            ? [value, to && value > to ? value : to]
            : [from && value && value < from ? value : from, value],
      };
    });
  }

  return (
    <div className="ex-date-filter">
      <label>
        起始
        <input
          aria-label="起始日期（UTC）"
          type="date"
          min={first || undefined}
          max={end || last || undefined}
          value={start || first}
          disabled={!first}
          onChange={(event) => changeDate(0, event.target.value)}
        />
      </label>
      <label>
        结束
        <input
          aria-label="结束日期（UTC，含结束日）"
          type="date"
          min={start || first || undefined}
          max={last || undefined}
          value={end || last}
          disabled={!last}
          onChange={(event) => changeDate(1, event.target.value)}
        />
      </label>
      <span>UTC</span>
      {(start || end) && (
        <button onClick={() => setState((current) => ({ ...current, range: ["", ""] }))}>
          全时段
        </button>
      )}
    </div>
  );
}

export function AgentChoices({
  profiles,
  state,
  setState,
}: Pick<AgentViewProps, "state" | "setState"> & { profiles: AgentProfile[] }) {
  const options = [...profiles].sort(
    (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );

  return (
    <div className="ex-landscape-slots">
      {slots.map((slot) => (
        <label
          key={slot}
          data-slot={slot}
        >
          {slotLabels[slot]}
          <select
            aria-label={`对比对象 ${slotLabels[slot]}`}
            value={state.slots[slot]}
            onChange={(event) => {
              const id = event.target.value;
              setState((current) => selectAgent(current, slot, id));
            }}
          >
            <option value="">选择 Agent</option>
            {options
              .filter((profile) => profile.id !== state.slots[1 - slot])
              .map((profile) => (
                <option
                  key={profile.id}
                  value={profile.id}
                >
                  {profile.name}
                </option>
              ))}
          </select>
        </label>
      ))}
      {state.slots.some(Boolean) && (
        <button onClick={() => setState((current) => ({ ...current, slots: ["", ""] }))}>
          清除对比
        </button>
      )}
    </div>
  );
}

export function AgentComparison({
  profiles,
  state,
  showMean = false,
  locate,
}: {
  profiles: AgentProfile[];
  state: AgentViewState;
  showMean?: boolean;
  locate?: (id: string) => void;
}) {
  const selected = state.slots.map((id) => profiles.find((profile) => profile.id === id));
  if (!selected.some(Boolean)) {
    return null;
  }
  const values = selected.map(agentValues);

  const rows: { label: string; unit: string; event?: string; values: (number | null)[] }[] =
    agentMetrics.map((metric, index) => ({
      ...metric,
      values: values.map((value) => value[index]),
    }));

  if (showMean) {
    rows.splice(1, 0, {
      label: "五类事件 / 活跃日",
      unit: "条",
      values: selected.map((profile) => profile?.stats?.mean ?? null),
    });
  }

  return (
    <table className="ex-landscape-comparison">
      <caption className="ex-landscape-sr">所选日期内的 Agent 指标对比</caption>
      <thead>
        <tr>
          <th scope="col">指标</th>
          {selected.map((profile, slot) => (
            <th
              key={slot}
              scope="col"
            >
              {profile ? (
                <>
                  <a
                    href={agentLogHref(profile.id, state.range)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`查看 ${profile.name} 的记录`}
                    title={profile.id}
                  >
                    <span data-slot={slot}>{slotLabels[slot]}</span> {profile.name} ↗
                  </a>
                  {locate && (
                    <button
                      className="ex-agent-locate"
                      onClick={() => locate(profile.id)}
                    >
                      定位 {slotLabels[slot]}
                    </button>
                  )}
                </>
              ) : (
                slotLabels[slot]
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const max = Math.max(1, ...row.values.map((value) => value ?? 0));

          return (
            <tr key={row.label}>
              <th scope="row">
                {row.label}
                <small> {row.unit}</small>
              </th>
              {selected.map((profile, slot) => {
                const value = row.values[slot];
                if (value === null) {
                  return <td key={slot}>{profile ? (profile.stats ? "无活动" : "未知") : "—"}</td>;
                }
                const valueContent = <span>{number(value)}</span>;

                return (
                  <td key={slot}>
                    <span
                      className="ex-landscape-value"
                      data-slot={slot}
                    >
                      <i
                        style={{ width: `${(value / max) * 100}%` }}
                        aria-hidden="true"
                      />
                      {profile && row.event && value > 0 ? (
                        <a
                          href={agentLogHref(profile.id, state.range, row.event)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`查看 ${profile.name} 的${row.label}记录，${number(value)} 条`}
                        >
                          {valueContent} ↗
                        </a>
                      ) : (
                        valueContent
                      )}
                    </span>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
