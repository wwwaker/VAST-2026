import { chordDirected, ribbonArrow } from "d3";
import { useMemo, useState } from "react";
import { activate, Notes, number, Swatch } from "./primitives";
import {
  aggregateMail,
  mailDirection,
  type MailGrouping,
  type Direction,
  type MailViewState,
} from "./mailData";
import { MailEvidence } from "./MailEvidence";
import type { View } from "./Exhibit";

interface Person {
  id: string;
  name: string;
  department: string;
  team: string;
}
interface MailEdge {
  source: string;
  target: string;
  count: number;
  samples: string[];
}
type Day = [string, number, number, number, number, number];
interface Agent {
  id: string;
  name: string;
  total: number;
  daily: Day[];
}

export interface TraceData {
  people: Person[];
  edges: MailEdge[];
  agents: Agent[];
}

function polar(angle: number, radius: number) {
  return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
}

function arcPath(start: number, end: number, inner: number, outer: number) {
  const large = end - start > Math.PI ? 1 : 0;

  return `M${polar(start, outer)} A${outer},${outer} 0 ${large} 1 ${polar(end, outer)} L${polar(end, inner)} A${inner},${inner} 0 ${large} 0 ${polar(start, inner)}Z`;
}

interface MailProps {
  data: TraceData;
  state: MailViewState;
  onChange: (state: MailViewState) => void;
}

function MailChord({ data, state, onChange }: MailProps) {
  const { mode } = state;

  const [hover, setHover] = useState<{
    mode: MailGrouping;
    source: number;
    target?: number;
  } | null>(null);

  const [showEvidence, setShowEvidence] = useState(false);
  const [showAllChords, setShowAllChords] = useState(false);
  const mail = useMemo(() => aggregateMail(data, mode), [data, mode]);
  const { groups, matrix } = mail;
  const selected = mailDirection(mail, state.direction);

  const chords = useMemo(
    () => chordDirected().padAngle(mode === "department" ? 0.035 : 0.022)(matrix),
    [matrix, mode],
  );
  const visibleChords = useMemo(() => {
    if (showAllChords) {
      return chords;
    }

    const top = [...chords]
      .sort(
        (a, b) => matrix[b.source.index][b.target.index] - matrix[a.source.index][a.target.index],
      )
      .slice(0, 12);

    if (
      selected &&
      !top.some(
        (edge) => edge.source.index === selected.source && edge.target.index === selected.target,
      )
    ) {
      const selectedChord = chords.find(
        (edge) => edge.source.index === selected.source && edge.target.index === selected.target,
      );
      if (selectedChord) top.push(selectedChord);
    }

    return top;
  }, [chords, matrix, selected, showAllChords]);

  const inner = 200;
  const outer = 221;

  const ribbon = ribbonArrow()
    .radius(inner - 2)
    .headRadius(9);

  const directCount = data.people.filter((person) => person.department).length;
  const active = hover?.mode === mode ? hover : selected;
  const organization = (index: number) => groups[index].label;
  const colorFor = (index: number) => groups[index].color;

  function describeActive() {
    if (!active) {
      return "箭头指向收件组";
    }
    const { source, target } = active;
    if (target === undefined) {
      const incoming = matrix.reduce((sum, row) => sum + row[source], 0);

      return `${organization(source)} · 发出 ${number(mail.outgoing[source])} · 收到 ${number(incoming)}`;
    }
    const count = matrix[source][target];
    const overall = mail.total ? ` · 占全量 ${number((count / mail.total) * 100)}%` : "";

    const outgoing = mail.outgoing[source]
      ? ` · 占源组发出 ${number((count / mail.outgoing[source]) * 100)}%`
      : "";

    return `${organization(source)} → ${organization(target)} · ${number(count)} 条${overall}${outgoing}`;
  }

  function selectDirection({ source, target }: Direction) {
    onChange({ mode, direction: { source: groups[source].id, target: groups[target].id } });
    setHover(null);
    setShowEvidence(true);
  }

  function change(next: MailGrouping) {
    if (next === mode) {
      return;
    }
    onChange({ mode: next, direction: null });
    setHover(null);
    setShowEvidence(false);
  }

  return (
    <>
      <div className="ex-stage">
        <div className="ex-stage-top">
          <div className="ex-kpis">
            <span>
              <b>{number(mail.total)}</b> 条收件关系
            </span>
            <span>
              <b>{data.people.length}</b> 人
            </span>
          </div>
          <div
            className="ex-toggle"
            role="group"
            aria-label="组织分组"
          >
            <button
              aria-pressed={mode === "department"}
              onClick={() => change("department")}
            >
              部门
            </button>
            <button
              aria-pressed={mode === "team"}
              onClick={() => change("team")}
            >
              团队
            </button>
          </div>
          <button
            className="ex-chord-density"
            aria-pressed={showAllChords}
            onClick={() => setShowAllChords((show) => !show)}
          >
            {showAllChords ? "仅看主要关系" : `显示全部关系（${chords.length}）`}
          </button>
        </div>
        <div className="ex-plot-scroll ex-chord-scroll">
          <svg
            className="ex-chord"
            viewBox="0 0 920 542"
            role="group"
            aria-label="有向邮件弦图"
          >
            <g transform="translate(460,271)">
              <circle
                className="ex-petal-grid"
                r="237"
              />
              {visibleChords.map((edge) => {
                const source = edge.source.index;
                const target = edge.target.index;

                const highlighted =
                  active?.target === undefined
                    ? !active || active.source === source || active.source === target
                    : active.source === source && active.target === target;

                const label = `${organization(source)} → ${organization(target)} · ${matrix[source][target]} 条`;

                const choose = () => selectDirection({ source, target });

                return (
                  <path
                    key={`${source}:${target}`}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    aria-pressed={selected?.source === source && selected.target === target}
                    d={ribbon(edge)}
                    fill={colorFor(source)}
                    opacity={highlighted ? (active ? 0.9 : 0.49) : 0.09}
                    stroke={colorFor(source)}
                    strokeWidth=".6"
                    onPointerEnter={() => setHover({ mode, source, target })}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover({ mode, source, target })}
                    onBlur={() => setHover(null)}
                    onClick={choose}
                    onKeyDown={(event) => activate(event, choose)}
                  >
                    <title>{label}</title>
                  </path>
                );
              })}
              {chords.groups.map((group) => {
                const i = group.index;
                const mid = (group.startAngle + group.endAngle) / 2;
                const [x, y] = polar(mid, outer + 25);

                const count = matrix[i].reduce(
                  (sum, value, other) => sum + value + matrix[other][i],
                  0,
                );

                return (
                  <g
                    key={i}
                    tabIndex={0}
                    aria-label={`${organization(i)} · ${count} 个收发端点`}
                    onPointerEnter={() => setHover({ mode, source: i })}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover({ mode, source: i })}
                    onBlur={() => setHover(null)}
                  >
                    <title>
                      {organization(i)} · {count} 个收发端点
                    </title>
                    <path
                      d={arcPath(group.startAngle, group.endAngle, inner, outer)}
                      fill={colorFor(i)}
                      opacity={active && active.source !== i && active.target !== i ? 0.42 : 0.93}
                    />
                    {mode === "department" && (
                      <text
                        x={x}
                        y={y + 6}
                        textAnchor={Math.abs(x) < 33 ? "middle" : x < 0 ? "end" : "start"}
                        className="ex-chart-label"
                      >
                        {organization(i)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
        <div className="ex-stage-bottom">
          <div className="ex-legend">
            {mode === "department" ? (
              groups.map((_, index) => (
                <Swatch
                  key={index}
                  color={colorFor(index)}
                >
                  {organization(index)}
                </Swatch>
              ))
            ) : (
              <span>按所属部门着色</span>
            )}
          </div>
          <span
            className="ex-chord-status"
            aria-live="polite"
          >
            {!showAllChords && !active
              ? `主要关系 ${visibleChords.length} / ${chords.length} 条 · ${describeActive()}`
              : describeActive()}
          </span>
        </div>
      </div>
      <Notes>
        仅纳入两端都能定位到人的明确收件关系。{data.people.length} 人中 {directCount}{" "}
        人有明确部门归属。弦带宽度表示收件关系数，外环按发出与收到的端点数分配。
      </Notes>
      {showEvidence && selected && (
        <MailEvidence
          mail={mail}
          direction={selected}
          reverse={selectDirection}
          close={() => {
            setShowEvidence(false);
            setHover(null);
          }}
        />
      )}
    </>
  );
}

export function Trace({ view, ...mail }: MailProps & { view: View }) {
  return (
    <div hidden={view !== "chord"}>
      <MailChord {...mail} />
    </div>
  );
}
