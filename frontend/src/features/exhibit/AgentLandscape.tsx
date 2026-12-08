import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AgentChoices, AgentComparison, AgentDateFilter } from "./AgentControls";
import {
  agentProfiles,
  toggleAgent,
  type AgentProfile,
  type AgentViewProps,
} from "./agent-activity";
import { activate, EvidenceDialog, Notes, number, Swatch } from "./primitives";

const spectrum = [
  "light-dark(#687b8f, #8c9fb1)",
  "light-dark(#3c55b5, #91aafb)",
  "light-dark(#654ca6, #959de7)",
  "light-dark(#216a9b, #78b8e0)",
  "light-dark(#137385, #79cce4)",
  "light-dark(#08775f, #79e8ce)",
];

const mixedBreadth = "light-dark(#535f6d, #dce5ea)";
type Point = { key: string; days: number; mean: number; profiles: AgentProfile[] };

function pointGroups(profiles: AgentProfile[]): Point[] {
  const positions = new Map<string, Point>();
  for (const profile of profiles) {
    const stats = profile.stats;
    if (!stats || stats.mean === null) {
      continue;
    }
    // At the same x coordinate, equal means imply equal integer event totals.
    const key = `${stats.days}:${stats.total}`;
    const point = positions.get(key);
    if (point) {
      point.profiles.push(profile);
    } else {
      positions.set(key, {
        key,
        days: stats.days,
        mean: stats.mean,
        profiles: [profile],
      });
    }
  }

  return [...positions.values()].sort((a, b) => a.days - b.days || a.mean - b.mean);
}

export function AgentLandscape({ agents, state, setState }: AgentViewProps) {
  const { range, slots } = state;
  const [focus, setFocus] = useState("");
  const [chooser, setChooser] = useState<Point>();
  const [width, setWidth] = useState(850);
  const frame = useRef<HTMLDivElement>(null);
  const plot = useRef<SVGSVGElement>(null);
  const profiles = useMemo(() => agentProfiles(agents, range), [agents, range]);
  const active = profiles.filter(({ stats }) => (stats?.days ?? 0) > 0);
  const unknown = profiles.filter(({ stats }) => stats === null).length;
  const points = pointGroups(active);

  const activeSelection = points.find((point) =>
    point.profiles.some((profile) => slots.includes(profile.id)),
  );

  const focusKey = points.some((point) => point.key === focus)
    ? focus
    : (activeSelection?.key ?? points[0]?.key);

  const selected = slots.map((id) => profiles.find((profile) => profile.id === id));

  const breadthCounts = new Map<number, number>();
  for (const { stats } of active) {
    const breadth = stats?.breadth ?? 0;
    breadthCounts.set(breadth, (breadthCounts.get(breadth) ?? 0) + 1);
  }

  const presentBreadths = [...breadthCounts.entries()].sort(([a], [b]) => a - b);
  const maxDays = Math.max(1, ...points.map(({ days }) => days));
  const maxMean = Math.max(1, ...points.map(({ mean }) => mean));
  const chart = { left: 48, top: 59, right: width - 20, bottom: width < 520 ? 318 : 376 };
  const xStep = maxDays < 6 ? 1 : Math.ceil(maxDays / (width < 520 ? 4 : 6) / 5) * 5;
  const xMax = Math.ceil(maxDays / xStep) * xStep;
  const yMax = maxMean * 1.15;
  const xTicks = Array.from({ length: xMax / xStep + 1 }, (_, i) => i * xStep);

  const yTicks = [0, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000, 30000].filter(
    (tick) => tick <= yMax && (width >= 520 || tick < 3 || Number.isInteger(Math.log10(tick))),
  );

  const positionX = (days: number) => chart.left + (days / xMax) * (chart.right - chart.left);

  const positionY = (mean: number) =>
    chart.bottom - (Math.log1p(mean) / Math.log1p(yMax)) * (chart.bottom - chart.top);

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) {
      return;
    }

    const measure = () => {
      const next = Math.round(element.getBoundingClientRect().width);
      if (next > 0) {
        setWidth(Math.max(245, next));
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  function pickProfile(profile: AgentProfile) {
    setState((current) => toggleAgent(current, profile.id));
    setChooser(undefined);
  }

  function pickPoint(point: Point) {
    if (point.profiles.length > 1) {
      setChooser(point);
    } else {
      pickProfile(point.profiles[0]);
    }
  }

  function handlePointKey(event: KeyboardEvent<SVGGElement>, point: Point, index: number) {
    const delta = ["ArrowLeft", "ArrowUp"].includes(event.key)
      ? -1
      : ["ArrowRight", "ArrowDown"].includes(event.key)
        ? 1
        : 0;

    if (delta) {
      event.preventDefault();
      const next = points[Math.min(points.length - 1, Math.max(0, index + delta))];
      plot.current?.querySelector<SVGGElement>(`[data-point="${next.key}"]`)?.focus();
    } else {
      activate(event, () => pickPoint(point));
    }
  }

  return (
    <>
      <div className="ex-stage ex-landscape">
        <div className="ex-stage-top">
          <div
            className="ex-kpis"
            aria-live="polite"
          >
            <span>
              <b>{active.length}</b> / {agents.length} 个 Agent 活跃
            </span>
            {unknown > 0 && <span>{unknown} 个统计未知</span>}
          </div>
          <AgentDateFilter
            agents={agents}
            state={state}
            setState={setState}
          />
        </div>
        <div
          className="ex-landscape-frame"
          ref={frame}
        >
          <svg
            className="ex-landscape-chart"
            viewBox={`0 0 ${width} ${chart.bottom + 58}`}
            ref={plot}
            role="group"
            aria-label="Agent 活跃天数与日均事件分布"
            aria-describedby="ex-landscape-description"
          >
            <desc id="ex-landscape-description">
              横轴是活跃天数，纵轴是五类行为的每活跃日平均次数。使用方向键浏览点，按回车选择 Agent。
            </desc>
            <text
              x={chart.left}
              y={24}
              className="ex-landscape-axis-title"
            >
              五类事件 / 活跃日（对数）
            </text>
            {yTicks.map((tick) => (
              <g
                key={tick}
                className="ex-landscape-axis"
              >
                <line
                  x1={chart.left}
                  x2={chart.right}
                  y1={positionY(tick)}
                  y2={positionY(tick)}
                />
                <text
                  x={chart.left - 9}
                  y={positionY(tick) + 4}
                  textAnchor="end"
                >
                  {number(tick)}
                </text>
              </g>
            ))}
            {xTicks.map((tick) => (
              <g
                key={tick}
                className="ex-landscape-axis"
              >
                <line
                  x1={positionX(tick)}
                  x2={positionX(tick)}
                  y1={chart.top}
                  y2={chart.bottom}
                />
                <text
                  x={positionX(tick)}
                  y={chart.bottom + 22}
                  textAnchor="middle"
                >
                  {tick}
                </text>
              </g>
            ))}
            <text
              x={chart.right}
              y={chart.bottom + 46}
              textAnchor="end"
              className="ex-landscape-axis-title"
            >
              活跃天数
            </text>
            {!points.length && (
              <text
                x={(chart.left + chart.right) / 2}
                y={(chart.top + chart.bottom) / 2}
                textAnchor="middle"
                className="ex-landscape-axis-title"
              >
                {unknown ? "所选日期内无可用活动点" : "所选日期内无活动记录"}
              </text>
            )}
            {points.map((point, index) => {
              const profile = point.profiles[0];
              const pointSlots = slots.map((id) => point.profiles.some((other) => other.id === id));
              const breadth = profile.stats?.breadth ?? 0;

              const color = point.profiles.every((other) => other.stats?.breadth === breadth)
                ? spectrum[breadth]
                : mixedBreadth;

              const label =
                point.profiles.length === 1 ? profile.name : `${point.profiles.length} 个 Agent`;

              return (
                <g
                  key={point.key}
                  data-point={point.key}
                  className="ex-landscape-point"
                  transform={`translate(${positionX(point.days)}, ${positionY(point.mean)})`}
                  role="button"
                  tabIndex={focusKey === point.key ? 0 : -1}
                  aria-label={`${label}，活跃 ${point.days} 天，日均 ${number(point.mean)} 条${point.profiles.length === 1 ? `，${breadth} 类行为` : ""}`}
                  aria-pressed={pointSlots.some(Boolean)}
                  onFocus={() => setFocus(point.key)}
                  onClick={() => pickPoint(point)}
                  onKeyDown={(event) => handlePointKey(event, point, index)}
                >
                  <title>{`${label} · ${point.days} 天 · ${number(point.mean)} 条/活跃日`}</title>
                  <circle
                    r={Math.max(10, 6 * Math.sqrt(point.profiles.length))}
                    fill="transparent"
                  />
                  <circle
                    className="ex-landscape-dot"
                    r={5 * Math.sqrt(point.profiles.length)}
                    fill={color}
                  />
                </g>
              );
            })}
            {selected.map((profile, slot) => {
              const stats = profile?.stats;
              if (!stats || stats.mean === null) {
                return null;
              }
              const x = positionX(stats.days);
              const y = positionY(stats.mean);
              const labelX = x + (x > chart.right - 26 ? -1 : 1) * 16;
              const other = selected[1 - slot]?.stats;
              const sharedPoint = other?.days === stats.days && other.mean === stats.mean;
              const labelY = y - 16 - (sharedPoint ? slot * 22 : 0);

              return (
                <g
                  key={slot}
                  data-slot={slot}
                  className="ex-landscape-marker"
                  aria-hidden="true"
                >
                  <line
                    x1={x}
                    y1={y}
                    x2={labelX}
                    y2={labelY}
                  />
                  <circle
                    cx={labelX}
                    cy={labelY}
                    r={10}
                  />
                  <text
                    x={labelX}
                    y={labelY + 4}
                    textAnchor="middle"
                  >
                    {slot === 0 ? "A" : "B"}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="ex-stage-bottom">
          <div
            className="ex-legend"
            aria-label="颜色对应出现过的行为种类数"
          >
            {presentBreadths.length > 0 && <span>行为种类</span>}
            {presentBreadths.map(([breadth, count]) => (
              <Swatch
                key={breadth}
                color={spectrum[breadth]}
              >
                {breadth} 类 · {count} 个
              </Swatch>
            ))}
            {points.some(({ profiles }) => profiles.length > 1) && <span>大圆为多个重合点</span>}
          </div>
          <AgentChoices
            profiles={profiles}
            state={state}
            setState={setState}
          />
        </div>
        <AgentComparison
          profiles={profiles}
          state={state}
          showMean
        />
      </div>
      <Notes>
        有日志的 UTC
        日期计为活跃日。纵轴是读取、创建、排队、会议提议和给建议五类事件总数除以活跃天数，坐标用
        log(1 + 日均值)，刻度显示原值。 颜色区分出现过的行为种类数。若多个 Agent
        坐标重合，圆面积随人数增大，类别混合时用浅灰色。 点选 Agent 或用 A/B
        选择器可对比同一日期窗口的原始计数。切到行为花瓣时保留日期和所选 Agent。
      </Notes>
      {chooser && (
        <EvidenceDialog
          title={`${chooser.profiles.length} 个重合的 Agent`}
          close={() => setChooser(undefined)}
        >
          <ul className="ex-landscape-chooser">
            {chooser.profiles.map((profile) => (
              <li key={profile.id}>
                <button
                  aria-pressed={slots.includes(profile.id)}
                  title={profile.id}
                  onClick={() => pickProfile(profile)}
                >
                  <Swatch color={spectrum[profile.stats?.breadth ?? 0]}>{profile.name}</Swatch>
                  <span>{profile.stats?.breadth} 类行为</span>
                </button>
              </li>
            ))}
          </ul>
        </EvidenceDialog>
      )}
    </>
  );
}
