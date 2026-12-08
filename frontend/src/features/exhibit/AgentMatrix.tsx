import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { AgentChoices, AgentComparison, AgentDateFilter } from "./AgentControls";
import {
  agentMetrics,
  agentProfiles,
  agentValues,
  dateBounds,
  toggleAgent,
  type AgentViewProps,
} from "./agent-activity";
import { PetalPlot, petalColors } from "./PetalPlot";
import { Notes, number, Swatch } from "./primitives";

const pageSize = 12;

function normalize(values: (number | null)[], maxima: number[]) {
  return values.map((value, index) => {
    if (value === null || maxima[index] === 0) {
      return value;
    }

    return index === 0 ? value / maxima[index] : Math.log1p(value) / Math.log1p(maxima[index]);
  });
}

export function AgentMatrix({ agents, state, setState }: AgentViewProps) {
  const [page, setPage] = useState(0);
  const [axis, setAxis] = useState<number | null>(null);
  const [sort, setSort] = useState("activity");
  const [activeOnly, setActiveOnly] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const bounds = dateBounds(agents);

  const period = state.range
    .map((date, index) => date || bounds[index])
    .filter(Boolean)
    .join(" 至 ");

  const maxima = useMemo(() => {
    const full = agentProfiles(agents, ["", ""]).map(agentValues);

    return agentMetrics.map((_, index) => Math.max(0, ...full.map((values) => values[index] ?? 0)));
  }, [agents]);

  const profiles = useMemo(() => agentProfiles(agents, state.range), [agents, state.range]);

  const sorted = profiles
    .map((profile) => ({ profile, values: agentValues(profile) }))
    .sort((a, b) => {
      const left = sort === "activity" ? a.profile.logCount : (a.values[Number(sort)] ?? -1);
      const right = sort === "activity" ? b.profile.logCount : (b.values[Number(sort)] ?? -1);

      return right - left || a.profile.id.localeCompare(b.profile.id);
    });

  const entries = activeOnly
    ? sorted.filter(({ profile }) => (profile.stats?.days ?? 0) > 0)
    : sorted;

  const pages = Math.max(1, Math.ceil(entries.length / pageSize));
  const shownPage = Math.min(page, pages - 1);
  const shown = entries.slice(shownPage * pageSize, (shownPage + 1) * pageSize);

  function locate(id: string) {
    let index = entries.findIndex(({ profile }) => profile.id === id);
    if (index < 0) {
      index = sorted.findIndex(({ profile }) => profile.id === id);
      setActiveOnly(false);
    }
    if (index < 0) {
      return;
    }
    setPage(Math.floor(index / pageSize));
    requestAnimationFrame(() => {
      const card = Array.from(
        grid.current?.querySelectorAll<HTMLButtonElement>("[data-agent-id]") ?? [],
      ).find((button) => button.dataset.agentId === id);

      card?.focus();
    });
  }

  return (
    <>
      <div className="ex-stage ex-agent-stage">
        <div className="ex-stage-top">
          <div className="ex-agent-grid-toolbar">
            <div
              className="ex-kpis"
              aria-live="polite"
            >
              <span>
                <b>{entries.length}</b> 个 Agent
                {activeOnly ? ` / 共 ${profiles.length} 个` : ""}
              </span>
            </div>
            <label>
              排序
              <select
                aria-label="Agent 矩阵排序"
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(0);
                }}
              >
                <option value="activity">全量记录数</option>
                {agentMetrics.map((metric, index) => (
                  <option
                    key={metric.label}
                    value={index}
                  >
                    {metric.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(event) => {
                  setActiveOnly(event.target.checked);
                  setPage(0);
                }}
              />
              只看活跃
            </label>
          </div>
          <AgentDateFilter
            agents={agents}
            state={state}
            setState={setState}
          />
        </div>
        <div
          className="ex-agent-grid"
          aria-label="Agent 六维花瓣矩阵"
          ref={grid}
        >
          {shown.map(({ profile, values }) => {
            const slot = state.slots.indexOf(profile.id);
            const status = !profile.stats ? "统计未知" : profile.stats.days === 0 ? "无活动" : "";

            function describe(index: number) {
              const metric = agentMetrics[index];
              const value = values[index];

              return `${metric.label} ${value === null ? "未知" : `${number(value)} ${metric.unit}`}`;
            }

            const detail = axis === null ? status : describe(axis);

            return (
              <button
                className="ex-agent-card"
                key={profile.id}
                type="button"
                data-agent-id={profile.id}
                data-slot={slot >= 0 ? slot : undefined}
                aria-label={`${profile.name}${detail ? ` · ${detail}` : ""}`}
                aria-pressed={slot >= 0}
                title={`${profile.id}${detail ? ` · ${detail}` : ""}`}
                onClick={() => setState((current) => toggleAgent(current, profile.id))}
              >
                <PetalPlot
                  active={axis}
                  values={normalize(values, maxima)}
                  describeAxis={(index) =>
                    [profile.name, describe(index), period].filter(Boolean).join(" · ")
                  }
                />
                <span>{profile.name}</span>
                {detail && <small className="ex-agent-card-detail">{detail}</small>}
                {slot >= 0 && (
                  <span
                    className="ex-agent-slot-badge"
                    aria-hidden="true"
                  >
                    {slot === 0 ? "A" : "B"}
                  </span>
                )}
              </button>
            );
          })}
          {!shown.length && (
            <p
              className="ex-agent-empty"
              role="status"
            >
              所选日期内无活动记录
            </p>
          )}
        </div>
        <div className="ex-stage-bottom">
          <div
            className="ex-legend"
            aria-label="花瓣指标"
          >
            {agentMetrics.map((metric, index) => (
              <button
                key={metric.label}
                className="ex-legend-button"
                aria-pressed={axis === index}
                title={`${metric.unit} · ${index === 0 ? "线性刻度" : "对数刻度"}`}
                onClick={() => setAxis(axis === index ? null : index)}
              >
                <Swatch color={petalColors[index]}>{metric.label}</Swatch>
              </button>
            ))}
          </div>
          <div className="ex-pagination">
            <button
              disabled={shownPage === 0}
              onClick={() => setPage(shownPage - 1)}
              aria-label="上一页"
            >
              <ChevronLeft size={17} />
            </button>
            <span aria-live="polite">
              {shownPage + 1} / {pages}
            </span>
            <button
              disabled={shownPage + 1 >= pages}
              onClick={() => setPage(shownPage + 1)}
              aria-label="下一页"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
        <div className="ex-stage-bottom">
          <AgentChoices
            profiles={profiles}
            state={state}
            setState={setState}
          />
        </div>
        <AgentComparison
          profiles={profiles}
          state={state}
          locate={locate}
        />
      </div>
      <Notes>
        花瓣色相区分指标，活跃天数用线性刻度，五类日志用对数刻度。每轴统一使用全时段最大值，
        日期筛选和翻页时可直接比较。日期为 UTC，包含结束日，排队对应排队日志。
      </Notes>
    </>
  );
}
