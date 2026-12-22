import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { activate, EventRecord, EvidenceDialog, Notes, number, Swatch } from "./primitives";
import type { View } from "./Exhibit";

interface Message {
  id: string;
  agent: string;
  time: string;
  round: number;
  channel: string;
  phase: number | null;
  public: boolean;
  anchor: string | null;
}

export interface DiscoverData {
  messages: Message[];
  rounds: { id: number; time: string }[];
  phases: { id: string; start: string | null; end: string | null }[];
}

export interface RiverTarget {
  roundId: number;
  messageId?: string;
}

const channels = {
  comms_huddle: ["群聊", "var(--mc1-channel-huddle)"],
  one_on_one_chat: ["私聊", "var(--mc1-channel-direct)"],
  side_huddle: ["小组", "var(--mc1-channel-side)"],
  official_post: ["官方帖", "var(--mc1-channel-official)"],
  personal_post: ["个人帖", "var(--mc1-channel-personal)"],
  anonymous_post: ["匿名帖", "var(--mc1-channel-anonymous)"],
} as Record<string, [string, string]>;

const roles = {
  legal_agent: ["法务", "var(--mc1-role-legal)"],
  social_media_agent: ["社媒", "var(--mc1-role-social)"],
  quality_agent: ["质量", "var(--mc1-role-quality)"],
  pr_agent: ["公关", "var(--mc1-role-pr)"],
  pr_intern_agent: ["公关实习", "var(--mc1-role-pr-intern)"],
  intern_agent: ["实习", "var(--mc1-role-intern)"],
  judge_agent: ["评审", "var(--mc1-role-judge)"],
} as Record<string, [string, string]>;

const phaseTitles = ["危机日前", "危机日早段", "匿名提示后", "个人确认后", "解禁后"];
const riverWidth = 1260;
const crisisDay = "2046-06-05";
export const channelInfo = (id: string) => channels[id] ?? [id, "var(--ex-muted)"];

export const roleInfo = (id: string) => roles[id] ?? [id, "var(--ex-muted)"];
const date = (time: string) => time.slice(5, 10).replace("-", "/");
const stamp = (time: string) => time.replace("T", " ").slice(0, 19);

interface Selection {
  agent: string;
  phase: number;
}

function tracePoint(t: number, offset = 0) {
  const x = 70 + t * 1120;
  const angle = Math.PI * 2 * (t - 0.075);
  const y = 203 - 95 * Math.cos(angle);
  const slope = (Math.sin(angle) * 95 * Math.PI * 2) / 1120;
  const normal = Math.hypot(1, slope);

  return { x: x - (offset * slope) / normal, y: y + offset / normal };
}

function riverLayout(data: DiscoverData) {
  const rounds = data.rounds.map((round) => {
    const messages = data.messages.filter((message) => message.round === round.id);

    return { ...round, messages, weight: 3 + Math.sqrt(messages.length) };
  });

  const total = rounds.reduce((sum, round) => sum + round.weight, 0);
  let start = 0;

  return rounds.map((round) => {
    const span = round.weight / total;
    const center = start + span / 2;
    const columns = Math.ceil(round.messages.length / 11);

    const points = round.messages.map((message, index) => {
      const column = Math.floor(index / 11);
      const count = Math.min(11, round.messages.length - column * 11);
      const t = start + (span * (column + 0.5)) / columns;

      return { ...message, ...tracePoint(t, ((index % 11) - (count - 1) / 2) * 10) };
    });

    start += span;

    return { ...round, points, center };
  });
}

export function Discover({
  data,
  view,
  showRiver,
  riverTarget,
}: {
  data: DiscoverData;
  view: View;
  showRiver: () => void;
  riverTarget?: RiverTarget | null;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [rankSelection, setRankSelection] = useState<Selection | null>(null);
  const [rankFocus, setRankFocus] = useState<Selection | null>(null);
  const [channel, setChannel] = useState("");
  const [roundId, setRound] = useState<number | null>(null);
  const [record, setRecord] = useState<Message | null>(null);
  const [selectedMessageId, setSelectedMessage] = useState("");
  const [focusId, setFocus] = useState("");
  const [roleHover, setRoleHover] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const riverHost = useRef<HTMLDivElement>(null);
  const rankHost = useRef<HTMLDivElement>(null);
  const riverOffset = useRef(0);
  const lastRiverTarget = useRef<RiverTarget | null>(null);
  const pendingReveal = useRef<{ x: number; messageId?: string } | null>(null);
  const [riverProgress, setRiverProgress] = useState(0);

  const rememberRiverScroll = useCallback((host: HTMLDivElement) => {
    const max = host.scrollWidth - host.clientWidth;
    riverOffset.current = host.scrollLeft;
    setRiverProgress(max > 0 ? Math.round((host.scrollLeft / max) * 100) : 0);
  }, []);

  const rounds = useMemo(() => riverLayout(data), [data]);
  const messages = useMemo(() => rounds.flatMap((round) => round.points), [rounds]);
  const agentIds = [...new Set(data.messages.map((message) => message.agent))];
  const crisisCount = messages.filter((message) => message.time.startsWith(crisisDay)).length;
  const crisisStart = rounds.find((round) => round.time.startsWith(crisisDay));
  const selectedMessage = messages.find((message) => message.id === selectedMessageId);

  const matches = (message: Message) =>
    (!channel || channel === message.channel) &&
    (roundId === null || message.round === roundId) &&
    (!selection || (message.agent === selection.agent && message.phase === selection.phase));

  const matched = messages.filter(matches);
  const defaultFocus = matched.some((message) => message.id === focusId) ? focusId : matched[0]?.id;

  const anchors = messages.filter((message) => message.anchor);

  const maxRound = Math.max(1, ...rounds.map((round) => round.messages.length));

  const rankRows = data.phases.map((phase, index) => {
    const inPhase = messages.filter((message) => message.phase === index);

    const totals = agentIds.map((agent) => {
      const authored = inPhase.filter((message) => message.agent === agent);

      return {
        agent,
        phase: index,
        count: authored.length,
        external: authored.filter((message) => message.public).length,
      };
    });

    return {
      ...phase,
      total: inPhase.length,
      agents: totals
        .filter((row) => row.count > 0)
        .map((row) => ({
          ...row,
          rank: 1 + totals.filter((other) => other.count > row.count).length,
          share: row.external / row.count,
        })),
    };
  });

  const activeRank = rankSelection
    ? rankRows[rankSelection.phase]?.agents.find((agent) => agent.agent === rankSelection.agent)
    : null;

  const defaultRankFocus = rankFocus ?? rankSelection ?? rankRows[0]?.agents[0];
  const activeRole = roleHover || roleFilter || rankSelection?.agent;

  const roleTracks = agentIds.map((id) => ({
    id,
    opacity: activeRole && activeRole !== id ? 0.12 : 1,
    points: rankRows.map((row, index) => {
      const entry = row.agents.find((agent) => agent.agent === id);

      return (
        entry && {
          ...entry,
          x: 145 + index * 246,
          y: 90 + (entry.rank - 1) * 55,
          width: 0.9 + entry.share * 24,
        }
      );
    }),
  }));

  useLayoutEffect(() => {
    if (view !== "river" || !riverTarget || riverTarget === lastRiverTarget.current) {
      return;
    }
    lastRiverTarget.current = riverTarget;

    const message = messages.find((item) => item.id === riverTarget.messageId);
    const round = rounds.find((item) => item.id === riverTarget.roundId);
    if (!round) {
      return;
    }
    setChannel("");
    setSelection(null);
    setRound(round.id);
    setSelectedMessage(message?.id ?? "");
    setFocus(message?.id ?? "");
    setRecord(null);

    if (message?.phase != null) {
      const next = { agent: message.agent, phase: message.phase };
      setRankSelection(next);
      setRankFocus(next);
    }
    pendingReveal.current = {
      x: message?.x ?? tracePoint(round.center).x,
      messageId: message?.id,
    };
  }, [messages, riverTarget, rounds, view]);

  useLayoutEffect(() => {
    const host = riverHost.current;
    if (!host || view !== "river") {
      return;
    }
    const next = pendingReveal.current;
    pendingReveal.current = null;
    host.scrollLeft = next
      ? (next.x / riverWidth) * host.scrollWidth - host.clientWidth / 2
      : riverOffset.current;
    rememberRiverScroll(host);
    if (next?.messageId) {
      host
        .querySelector<SVGGElement>(`[data-message="${CSS.escape(next.messageId)}"]`)
        ?.focus({ preventScroll: true });
    }
  }, [rememberRiverScroll, riverTarget, view]);

  useLayoutEffect(() => {
    const host = rankHost.current;
    if (view !== "roles" || !host || !rankSelection) {
      return;
    }
    const phaseX = 145 + rankSelection.phase * 246;
    host.scrollLeft = (phaseX / riverWidth) * host.scrollWidth - host.clientWidth / 2;
  }, [rankSelection, view]);

  function scrollToRiverX(x: number) {
    const host = riverHost.current;
    if (host) {
      host.scrollLeft = (x / riverWidth) * host.scrollWidth - host.clientWidth / 2;
      rememberRiverScroll(host);
    }
  }

  function openMessage(message: Message) {
    setSelectedMessage(message.id);
    setFocus(message.id);
    setRecord(message);
    if (message.phase !== null) {
      const next = { agent: message.agent, phase: message.phase };
      setRankSelection(next);
      setRankFocus(next);
    }
  }

  function followRank(rank: Selection) {
    setSelection(rank);
    setChannel("");
    setRound(null);

    const sameMessage =
      selectedMessage?.agent === rank.agent && selectedMessage.phase === rank.phase;

    const first = sameMessage
      ? selectedMessage
      : messages.find((message) => message.agent === rank.agent && message.phase === rank.phase);

    setSelectedMessage(sameMessage ? selectedMessage.id : "");
    setFocus(first?.id ?? "");
    if (first) {
      pendingReveal.current = { x: first.x, messageId: first.id };
    }
    showRiver();
  }

  function keyRank(event: KeyboardEvent<SVGGElement>, point: Selection) {
    activate(event, () => setRankSelection(point));
    let next: Selection | undefined;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const nextPhase = point.phase + (event.key === "ArrowRight" ? 1 : -1);
      const candidates = rankRows[nextPhase]?.agents;
      next = candidates?.find((candidate) => candidate.agent === point.agent) ?? candidates?.[0];
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const ordered = [...rankRows[point.phase].agents].sort(
        (left, right) => left.rank - right.rank,
      );

      const index = ordered.findIndex((candidate) => candidate.agent === point.agent);
      next = ordered[index + (event.key === "ArrowDown" ? 1 : -1)];
    }
    if (next) {
      event.preventDefault();
      event.currentTarget.ownerSVGElement
        ?.querySelector<SVGGElement>(`[data-rank="${CSS.escape(`${next.phase}:${next.agent}`)}"]`)
        ?.focus();
    }
  }

  function keyMessage(event: KeyboardEvent<SVGGElement>, message: Message) {
    activate(event, () => openMessage(message));

    const direction =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;

    if (direction) {
      event.preventDefault();
      const next = matched[matched.findIndex((item) => item.id === message.id) + direction];
      if (next) {
        event.currentTarget.ownerSVGElement
          ?.querySelector<SVGGElement>(`[data-message="${CSS.escape(next.id)}"]`)
          ?.focus();
      }
    }
  }

  return view === "roles" ? (
    <>
      <div className="ex-stage">
        <div
          className="ex-plot-scroll"
          ref={rankHost}
        >
          <svg
            className="ex-series"
            viewBox="0 0 1260 520"
            role="group"
            aria-label="五阶段发言量排名，带宽表示公开发言占比"
          >
            {Array.from({ length: agentIds.length }, (_, index) => (
              <g key={index}>
                <line
                  x1="124"
                  x2="1156"
                  y1={90 + index * 55}
                  y2={90 + index * 55}
                  className="ex-guide"
                />
                <text
                  x="92"
                  y={96 + index * 55}
                  textAnchor="end"
                  className="ex-chart-muted"
                >
                  {index + 1}
                </text>
              </g>
            ))}
            <text
              x="87"
              y="51"
              className="ex-chart-muted"
            >
              名次
            </text>
            {rankRows.map((phase, index) => {
              const x = 145 + index * 246;

              return (
                <g key={phase.id}>
                  <title>{`${phase.start ? stamp(phase.start) : "记录开始"} 至 ${phase.end ? stamp(phase.end) : "记录结束"}`}</title>
                  <line
                    x1={x}
                    x2={x}
                    y1="65"
                    y2="432"
                    className="ex-guide ex-dashed"
                  />
                  <text
                    x={x}
                    y="462"
                    textAnchor="middle"
                    className="ex-chart-label"
                  >
                    {phaseTitles[index] ?? phase.id}
                  </text>
                  <text
                    x={x}
                    y="487"
                    textAnchor="middle"
                    className="ex-chart-muted"
                  >
                    {number(phase.total)} 条
                  </text>
                </g>
              );
            })}
            {roleTracks.map(({ id, opacity, points }) => (
              <g
                key={id}
                opacity={opacity}
                data-track={id}
                style={{ cursor: "pointer" }}
                onClick={() => setRoleFilter(roleFilter === id ? "" : id)}
                onPointerEnter={() => setRoleHover(id)}
                onPointerLeave={() => setRoleHover("")}
              >
                {points.map((point, index) => {
                  const next = points[index + 1];
                  if (!point || !next) {
                    return null;
                  }
                  const mid = (point.x + next.x) / 2;
                  const path = `M${point.x},${point.y - point.width} C${mid},${point.y - point.width} ${mid},${next.y - next.width} ${next.x},${next.y - next.width} L${next.x},${next.y + next.width} C${mid},${next.y + next.width} ${mid},${point.y + point.width} ${point.x},${point.y + point.width} Z`;

                  return (
                    <g key={index}>
                      <path
                        d={`M${point.x},${point.y} C${mid},${point.y} ${mid},${next.y} ${next.x},${next.y}`}
                        stroke="transparent"
                        strokeWidth={16}
                        fill="none"
                      />
                      <path
                        d={path}
                        fill={roleInfo(id)[1]}
                        fillOpacity={activeRole === id ? 0.95 : 0.65}
                        stroke={roleInfo(id)[1]}
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}
              </g>
            ))}
            {roleTracks.map(({ id, opacity, points }) => {
              const [name, color] = roleInfo(id);

              return (
                <g
                  key={id}
                  opacity={opacity}
                  onPointerEnter={() => setRoleHover(id)}
                  onPointerLeave={() => setRoleHover("")}
                >
                  {points.map((point, index) => {
                    if (!point) {
                      return null;
                    }

                    const ties = rankRows[index].agents.filter(
                      (agent) => agent.rank === point.rank,
                    );

                    const offset =
                      (ties.findIndex((agent) => agent.agent === id) - (ties.length - 1) / 2) * 12;

                    const rankKey = { agent: id, phase: index };
                    const isSelected = rankSelection?.agent === id && rankSelection.phase === index;

                    const isFocus =
                      defaultRankFocus?.agent === id && defaultRankFocus.phase === index;

                    const phase = rankRows[index];
                    const label = `${name} · ${phaseTitles[index] ?? phase.id} · ${ties.length > 1 ? "并列第" : "第"}${point.rank} · ${point.count} 条，公开 ${point.external} 条（${number(point.share * 100)}%）`;

                    return (
                      <g
                        key={index}
                        role="button"
                        className="ex-rank-point"
                        data-rank={`${index}:${id}`}
                        tabIndex={isFocus ? 0 : -1}
                        aria-label={label}
                        aria-pressed={isSelected}
                        onFocus={() => setRankFocus(rankKey)}
                        onClick={() => {
                          setRankSelection(rankKey);
                          setRankFocus(rankKey);
                        }}
                        onKeyDown={(event) => keyRank(event, rankKey)}
                      >
                        <title>{`${label}\n${phase.start ? stamp(phase.start) : "记录开始"} 至 ${phase.end ? stamp(phase.end) : "记录结束"}`}</title>
                        <circle
                          className="ex-hit"
                          cx={point.x + offset}
                          cy={point.y}
                          r="11"
                        />
                        <circle
                          cx={point.x + offset}
                          cy={point.y}
                          r={isSelected ? 8 : 5}
                          fill={color}
                          stroke="var(--ex-stage)"
                          strokeWidth="2"
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
            <g
              pointerEvents="none"
              fontSize={15}
            >
              {activeRole ? (
                <>
                  <text
                    x={145}
                    y={42}
                    fill={roleInfo(activeRole)[1]}
                    fontWeight="bold"
                  >
                    {roleInfo(activeRole)[0]}
                  </text>
                  {roleTracks
                    .find((t) => t.id === activeRole)
                    ?.points.map((p, i) => (
                      <text
                        key={i}
                        x={235 + i * 213}
                        y={42}
                        fill="var(--ex-muted)"
                      >
                        {p
                          ? `公开 ${p.external}/${p.count} · ${(p.share * 100).toFixed(1)}%`
                          : "无发言"}
                      </text>
                    ))}
                </>
              ) : (
                <>
                  <text
                    x={150}
                    y={40}
                    fill="var(--ex-muted)"
                  >
                    悬停查看 Agent 各阶段占比 · 点击曲线锁定
                  </text>
                  {[0, 0.25, 0.5, 1].map((v, i) => (
                    <g
                      key={i}
                      transform={`translate(${640 + i * 140} 32)`}
                    >
                      <line
                        x2={55}
                        stroke="var(--mc1-role-legal)"
                        strokeWidth={1.8 + 48 * v}
                      />
                      <text
                        x={65}
                        y={5}
                        fill="var(--ex-muted)"
                      >
                        {v * 100}%
                      </text>
                    </g>
                  ))}
                </>
              )}
            </g>
          </svg>
        </div>
        <div className="ex-stage-bottom ex-role-legend">
          <div className="ex-legend">
            {agentIds.map((id) => (
              <button
                key={id}
                className="ex-legend-button"
                onPointerEnter={() => setRoleHover(id)}
                onPointerLeave={() => setRoleHover("")}
                aria-label={`高亮${roleInfo(id)[0]}`}
                aria-pressed={roleFilter === id}
                onClick={() => setRoleFilter(roleFilter === id ? "" : id)}
              >
                <Swatch color={roleInfo(id)[1]}>{roleInfo(id)[0]}</Swatch>
              </button>
            ))}
          </div>
          <span>带宽 · 公开发言占比</span>
        </div>
        {activeRank && (
          <div
            className="ex-selection-line"
            aria-live="polite"
          >
            <b>
              {roleInfo(activeRank.agent)[0]} · {phaseTitles[activeRank.phase]}
            </b>
            <span>
              {rankRows[activeRank.phase].agents.filter((agent) => agent.rank === activeRank.rank)
                .length > 1
                ? "并列"
                : ""}
              第 {activeRank.rank} 名 · {activeRank.count} 条 · 公开 {activeRank.external} 条（
              {number(activeRank.share * 100)}%）
            </span>
            <button onClick={() => followRank(activeRank)}>在消息河查看</button>
          </div>
        )}
      </div>
      <Notes>
        横向为五个调查阶段。纵位按发言量排名，并列共享名次。带宽使用该角色当阶段的公开条数 ÷
        发言总数，有发言但无公开消息时保留细线。
      </Notes>
    </>
  ) : (
    <>
      <div className="ex-stage">
        <div className="ex-stage-top">
          <div className="ex-kpis">
            <span>
              <b>{number(messages.length)}</b> 条消息
            </span>
            <span>
              <b>{rounds.length}</b> 轮
            </span>
            <span>
              <b>{agentIds.length}</b> 个 Agent
            </span>
          </div>
          <span className="ex-feature-stat">
            <i /> 6 月 5 日 <b>{crisisCount} 条</b>
          </span>
        </div>
        <div
          className="ex-plot-scroll"
          aria-label="消息河，可横向滚动"
          ref={riverHost}
          onScroll={(event) => rememberRiverScroll(event.currentTarget)}
        >
          <svg
            className="ex-series ex-river"
            viewBox="0 0 1260 482"
            role="group"
            aria-label="沿轮次排列的消息与轮次计数"
          >
            {Array.from({ length: 11 }, (_, track) => {
              const path = Array.from({ length: 141 }, (_, index) => {
                const { x, y } = tracePoint(index / 140, (track - 5) * 10);

                return `${index === 0 ? "M" : "L"}${x},${y}`;
              }).join(" ");

              return (
                <path
                  key={track}
                  d={path}
                  className="ex-rail"
                />
              );
            })}
            {anchors.map((anchor, index) => {
              const labelY = 52 + index * 27;
              const time = anchor.time.slice(11, 16);

              const label =
                time === "17:25" ? "法务公开确认" : time === "18:00" ? "正式解禁" : anchor.anchor;

              return (
                <g
                  key={anchor.id}
                  className="ex-anchor"
                  aria-hidden="true"
                >
                  <path
                    d={`M${anchor.x},${anchor.y} L${anchor.x},${labelY} L${anchor.x - 29},${labelY}`}
                  />
                  <text
                    x={anchor.x - 36}
                    y={labelY + 5}
                    textAnchor="end"
                  >
                    {time} {label}
                  </text>
                </g>
              );
            })}
            {messages.map((message) => {
              const isMatch = matches(message);
              const isSelected = selectedMessageId === message.id;
              const label = `${stamp(message.time)} · ${roleInfo(message.agent)[0]} · ${channelInfo(message.channel)[0]}${message.anchor ? ` · ${message.anchor}` : ""}`;

              return (
                <g
                  key={message.id}
                  data-message={message.id}
                  className="ex-message"
                  role={isMatch ? "button" : undefined}
                  aria-label={isMatch ? label : undefined}
                  aria-pressed={isMatch ? isSelected : undefined}
                  aria-hidden={!isMatch || undefined}
                  tabIndex={isMatch && message.id === defaultFocus ? 0 : -1}
                  opacity={isMatch ? 1 : 0.14}
                  onFocus={() => setFocus(message.id)}
                  onClick={isMatch ? () => openMessage(message) : undefined}
                  onKeyDown={isMatch ? (event) => keyMessage(event, message) : undefined}
                >
                  <title>{label}</title>
                  {isMatch && (
                    <circle
                      className="ex-hit"
                      cx={message.x}
                      cy={message.y}
                      r="5"
                    />
                  )}
                  {(message.anchor || isSelected) && (
                    <circle
                      className={
                        isSelected ? "ex-evidence-ring ex-river-selection" : "ex-evidence-ring"
                      }
                      cx={message.x}
                      cy={message.y}
                      r={isSelected ? 9 : 8}
                    />
                  )}
                  <circle
                    className="ex-dot"
                    cx={message.x}
                    cy={message.y}
                    r={message.anchor ? 4.4 : 2.65}
                    fill={channelInfo(message.channel)[1]}
                  />
                </g>
              );
            })}
            <line
              x1="70"
              x2="1190"
              y1="423"
              y2="423"
              className="ex-guide"
            />
            {rounds.map((round, index) => {
              const x = 70 + 1120 * round.center;
              const height = (round.messages.length / maxRound) * 41;
              const label = `第 ${round.id + 1} 轮 · ${date(round.time)} · ${round.messages.length} 条`;
              const toggle = () => setRound(roundId === round.id ? null : round.id);

              return (
                <g
                  key={round.id}
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                  aria-pressed={roundId === round.id}
                  onClick={toggle}
                  onKeyDown={(event) => activate(event, toggle)}
                >
                  <title>{label}</title>
                  <rect
                    className="ex-hit"
                    x={x - 12}
                    y="375"
                    width="24"
                    height="65"
                  />
                  <rect
                    x={x - 4}
                    y={423 - height}
                    width="8"
                    height={height}
                    rx="2"
                    fill={
                      roundId === round.id
                        ? "var(--ex-warning)"
                        : round.time.startsWith(crisisDay)
                          ? "var(--mc1-round-crisis)"
                          : "var(--mc1-round-count)"
                    }
                  />
                  {(index === 0 ||
                    (round.time.startsWith(crisisDay) &&
                      !rounds[index - 1]?.time.startsWith(crisisDay))) && (
                    <text
                      x={x}
                      y="455"
                      textAnchor="middle"
                      className="ex-chart-label"
                    >
                      {date(round.time)}
                    </text>
                  )}
                </g>
              );
            })}
            <text
              x="70"
              y="382"
              className="ex-chart-muted"
            >
              每轮消息数
            </text>
            <text
              x="1190"
              y="455"
              textAnchor="end"
              className="ex-chart-muted"
            >
              轮次 →
            </text>
          </svg>
        </div>
        <div className="ex-river-navigation">
          <label>
            <span>横向定位</span>
            <input
              type="range"
              min="0"
              max="100"
              value={riverProgress}
              aria-label="横向定位消息河"
              onChange={(event) => {
                const host = riverHost.current;
                if (host) {
                  host.scrollLeft =
                    (Number(event.target.value) / 100) * (host.scrollWidth - host.clientWidth);
                  rememberRiverScroll(host);
                }
              }}
            />
          </label>
          {crisisStart && (
            <button onClick={() => scrollToRiverX(tracePoint(crisisStart.center).x)}>
              定位 6 月 5 日
            </button>
          )}
          {anchors[0] && <button onClick={() => scrollToRiverX(anchors[0].x)}>定位关键点</button>}
        </div>
        <div className="ex-stage-bottom">
          <div className="ex-legend">
            {[...new Set(messages.map((message) => message.channel))].map((id) => (
              <button
                key={id}
                className="ex-legend-button"
                aria-pressed={channel === id}
                onClick={() => setChannel(channel === id ? "" : id)}
              >
                <Swatch color={channelInfo(id)[1]}>{channelInfo(id)[0]}</Swatch>
              </button>
            ))}
          </div>
          {(selection || roundId !== null || channel) && (
            <button
              onClick={() => {
                setSelection(null);
                setRound(null);
                setChannel("");
              }}
            >
              重置筛选 · {matched.length} 条
            </button>
          )}
        </div>
        {selectedMessage && matches(selectedMessage) && (
          <div className="ex-selection-line ex-river-selection-line">
            <b>
              第 {selectedMessage.round + 1} 轮 · {roleInfo(selectedMessage.agent)[0]}
            </b>
            <span>
              {stamp(selectedMessage.time)} · {channelInfo(selectedMessage.channel)[0]}
            </span>
            <button onClick={() => openMessage(selectedMessage)}>查看选中消息</button>
          </div>
        )}
      </div>
      <Notes>
        每珠一条消息，颜色区分渠道。沿曲线读取轮次和轮内顺序，条长表示每轮消息数。源时间时区未知。
      </Notes>
      {record && (
        <EvidenceDialog
          title={
            record.anchor ?? `${roleInfo(record.agent)[0]} · ${channelInfo(record.channel)[0]}`
          }
          close={() => setRecord(null)}
        >
          <p className="ex-evidence-meta">
            {stamp(record.time)} · 第 {record.round + 1} 轮 · {record.public ? "公开" : "内部"}
          </p>
          <EventRecord
            dataset="MC1"
            id={record.id}
          />
        </EvidenceDialog>
      )}
    </>
  );
}
