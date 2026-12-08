import { ArrowRight, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { channelInfo, roleInfo, type DiscoverData, type RiverTarget } from "./Discover";
import { EventRecord, EvidenceDialog, Notes, number, Swatch } from "./primitives";

type Message = DiscoverData["messages"][number];
type Round = DiscoverData["rounds"][number] & { total: number; publicMessages: Message[] };
type Evidence = { title: string; messages: Message[]; selected?: Message };

const channelOrder = ["official_post", "personal_post", "anonymous_post"];

const dayOf = (time: string) => time.slice(0, 10);
const clock = (time: string) => time.slice(11, 16);
const compactDay = (time: string) => time.slice(5, 10).replace("-", "/");
const publicShare = (round: Round) => (round.total ? round.publicMessages.length / round.total : 0);
const percent = (value: number) => `${number(value * 100)}%`;

const byTime = (left: Message, right: Message) =>
  left.time.localeCompare(right.time) || left.id.localeCompare(right.id);

function channelStyle(channel: string) {
  const [label, color] = channelInfo(channel);

  return { label, color };
}

function groupRounds(data: DiscoverData): Round[] {
  const counts = new Map<number, { total: number; publicMessages: Message[] }>();
  for (const message of data.messages) {
    const round = counts.get(message.round) ?? { total: 0, publicMessages: [] };
    round.total += 1;
    if (message.public) {
      round.publicMessages.push(message);
    }
    counts.set(message.round, round);
  }

  return data.rounds.map((round) => ({
    ...round,
    ...(counts.get(round.id) ?? { total: 0, publicMessages: [] }),
  }));
}

function windowStats(messages: Message[], start: string, end?: string) {
  const inside = messages.filter(
    (message) => message.time >= start && (!end || message.time < end),
  );

  return {
    total: inside.length,
    publicMessages: inside.filter((message) => message.public).sort(byTime),
  };
}

function DisclosurePlot({
  rounds,
  channels,
  selected,
  onSelect,
  anchors,
}: {
  rounds: Round[];
  channels: string[];
  selected: number;
  onSelect: (index: number) => void;
  anchors: Message[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(920);

  useEffect(() => {
    const node = host.current;
    if (!node) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      const next = Math.floor(entry.contentRect.width);
      if (next > 0) {
        setWidth(next);
      }
    });

    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  const narrow = width < 540;
  const plotLeft = narrow ? 43 : 60;
  const plotRight = width - (narrow ? 14 : 25);
  const countTop = 42;
  const countBottom = narrow ? 166 : 204;
  const shareTop = countBottom + 48;
  const shareBottom = narrow ? 282 : 334;
  const height = shareBottom + 59;
  const spacing = (plotRight - plotLeft) / rounds.length;
  const barWidth = Math.min(34, spacing * 0.64);
  const x = (index: number) => plotLeft + (index + 0.5) * spacing;

  const countStep = Math.max(
    1,
    Math.ceil(Math.max(...rounds.map((round) => round.publicMessages.length)) / 4),
  );

  const countMax = countStep * 4;
  const shareStep = Math.max(5, Math.ceil((Math.max(...rounds.map(publicShare)) * 100) / 15) * 5);
  const shareMax = Math.min(100, shareStep * 3);
  const countY = (count: number) => countBottom - (count / countMax) * (countBottom - countTop);

  const shareY = (share: number) =>
    shareBottom - ((share * 100) / shareMax) * (shareBottom - shareTop);

  const crisisDay = anchors[0] ? dayOf(anchors[0].time) : null;
  const crisisIndex = rounds.findIndex((round) => dayOf(round.time) === crisisDay);

  const signal = rounds
    .map((round, index) => `${x(index)},${shareY(publicShare(round))}`)
    .join(" ");

  function move(event: KeyboardEvent<SVGGElement>, index: number) {
    const offset =
      event.key === "ArrowLeft" || event.key === "ArrowUp"
        ? -1
        : event.key === "ArrowRight" || event.key === "ArrowDown"
          ? 1
          : 0;

    const edge = event.key === "Home" ? 0 : event.key === "End" ? rounds.length - 1 : null;
    if (!offset && edge === null && event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    const next = edge ?? Math.max(0, Math.min(rounds.length - 1, index + offset));
    onSelect(next);
    event.currentTarget.ownerSVGElement
      ?.querySelector<SVGGElement>(`[data-disclosure-round="${next}"]`)
      ?.focus();
  }

  return (
    <div
      className="ex-disclosure-plot"
      ref={host}
    >
      <svg
        width={width}
        height={height}
        className="ex-disclosure-svg"
        role="group"
        aria-label="各轮公开消息数与公开占比"
      >
        {crisisIndex >= 0 && (
          <rect
            x={plotLeft + crisisIndex * spacing}
            y={countTop - 9}
            width={(rounds.length - crisisIndex) * spacing}
            height={shareBottom - countTop + 16}
            className="ex-disclosure-crisis"
          />
        )}
        <rect
          x={plotLeft + selected * spacing}
          y={countTop - 9}
          width={spacing}
          height={shareBottom - countTop + 16}
          rx="3"
          className="ex-disclosure-selected"
        />
        <text
          x={plotLeft}
          y="23"
          className="ex-disclosure-axis"
        >
          公开消息 / 条
        </text>
        <text
          x={plotLeft}
          y={shareTop - 15}
          className="ex-disclosure-axis"
        >
          公开占比 / %
        </text>
        {Array.from({ length: 5 }, (_, tick) => {
          const count = tick * countStep;
          const lineY = countY(count);

          return (
            <g key={count}>
              <line
                x1={plotLeft}
                x2={plotRight}
                y1={lineY}
                y2={lineY}
                className="ex-disclosure-grid"
              />
              <text
                x={plotLeft - 9}
                y={lineY + 4}
                textAnchor="end"
                className="ex-disclosure-tick"
              >
                {count}
              </text>
            </g>
          );
        })}
        {[0, shareMax / 3, (shareMax * 2) / 3, shareMax].map((share) => {
          const lineY = shareY(share / 100);

          return (
            <g key={share}>
              <line
                x1={plotLeft}
                x2={plotRight}
                y1={lineY}
                y2={lineY}
                className="ex-disclosure-grid"
              />
              <text
                x={plotLeft - 9}
                y={lineY + 4}
                textAnchor="end"
                className="ex-disclosure-tick"
              >
                {number(share)}
              </text>
            </g>
          );
        })}
        <polyline
          points={signal}
          className="ex-disclosure-signal"
        />
        {rounds.map((round, index) => {
          const center = x(index);
          const highlight = selected === index;
          const keyRound = anchors.some((message) => message.round === round.id);
          const label = `第 ${round.id + 1} 轮，${compactDay(round.time)}，公开 ${round.publicMessages.length} 条，共 ${round.total} 条，占 ${round.total ? percent(publicShare(round)) : "无记录"}`;
          let heightSoFar = 0;

          return (
            <g
              key={round.id}
              data-disclosure-round={index}
              role="button"
              aria-label={label}
              aria-pressed={highlight}
              tabIndex={highlight ? 0 : -1}
              onClick={() => onSelect(index)}
              onKeyDown={(event) => move(event, index)}
            >
              <title>{label}</title>
              {channels.map((channel) => {
                const count = round.publicMessages.filter(
                  (message) => message.channel === channel,
                ).length;

                heightSoFar += count;

                return count > 0 ? (
                  <rect
                    key={channel}
                    x={center - barWidth / 2}
                    y={countY(heightSoFar)}
                    width={barWidth}
                    height={(count / countMax) * (countBottom - countTop)}
                    fill={channelStyle(channel).color}
                    className="ex-disclosure-bar"
                  />
                ) : null;
              })}
              {round.total > 0 && (
                <circle
                  cx={center}
                  cy={shareY(publicShare(round))}
                  r={highlight ? 4.7 : narrow ? 2 : 3}
                  className={highlight ? "ex-disclosure-dot is-selected" : "ex-disclosure-dot"}
                />
              )}
              {keyRound && (
                <path
                  d={`M${center},${shareBottom + 6} l4,4 l-4,4 l-4,-4 Z`}
                  className="ex-disclosure-key"
                />
              )}
              {(index === 0 || index === rounds.length - 1 || (!narrow && index % 4 === 0)) && (
                <text
                  x={center}
                  y={shareBottom + 30}
                  textAnchor="middle"
                  className="ex-disclosure-tick"
                >
                  {round.id + 1}
                </text>
              )}
              <rect
                x={center - spacing / 2}
                y={countTop - 9}
                width={spacing}
                height={shareBottom - countTop + 43}
                className="ex-disclosure-hit"
              />
            </g>
          );
        })}
        <text
          x={plotRight}
          y={height - 7}
          textAnchor="end"
          className="ex-disclosure-tick"
        >
          轮次
        </text>
        {crisisIndex >= 0 && (
          <text
            x={plotLeft + crisisIndex * spacing + 4}
            y={height - 7}
            className="ex-disclosure-date"
          >
            {compactDay(rounds[crisisIndex].time)}
          </text>
        )}
      </svg>
    </div>
  );
}

export function Disclosure({
  data,
  showRiver,
}: {
  data: DiscoverData;
  showRiver?: (target: RiverTarget) => void;
}) {
  const rounds = groupRounds(data);
  const anchorMessages = data.messages.filter((message) => message.anchor).sort(byTime);
  const confirm = anchorMessages.find((message) => message.public);
  const release = confirm && anchorMessages.find((message) => message.time > confirm.time);

  const channelsInUse = [
    ...new Set(data.messages.filter((message) => message.public).map((message) => message.channel)),
  ];

  const channels = [
    ...channelOrder.filter((channel) => channelsInUse.includes(channel)),
    ...channelsInUse.filter((channel) => !channelOrder.includes(channel)),
  ];

  const [roundIndex, setRoundIndex] = useState(() =>
    Math.max(
      0,
      rounds.findIndex((round) => round.id === confirm?.round),
    ),
  );

  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const selected = Math.min(roundIndex, Math.max(0, rounds.length - 1));
  const currentRound = rounds[selected];
  if (!currentRound) {
    return (
      <div
        className="ex-stage ex-stage-message"
        role="status"
      >
        没有轮次记录
      </div>
    );
  }
  const total = data.messages.filter((message) => message.public).length;
  const roundName = `第 ${currentRound.id + 1} 轮`;

  const timeWindows =
    confirm && release
      ? [
          {
            title: "确认至解禁",
            range: `${clock(confirm.time)}–${clock(release.time)}`,
            ...windowStats(data.messages, confirm.time, release.time),
          },
          {
            title: "解禁后",
            range: `${clock(release.time)} 起`,
            ...windowStats(data.messages, release.time),
          },
        ]
      : [];

  function openRecord(message: Message) {
    const index = rounds.findIndex((round) => round.id === message.round);
    if (index !== -1) {
      setRoundIndex(index);
    }
    setEvidence({ title: message.anchor ?? "消息原文", messages: [], selected: message });
  }

  function followRiver(target: RiverTarget) {
    setEvidence(null);
    showRiver?.(target);
  }

  return (
    <>
      <div className="ex-stage ex-disclosure">
        <div className="ex-stage-top ex-disclosure-top">
          <div className="ex-kpis">
            <span>
              <b>{number(total)}</b> 条公开消息
            </span>
            <span>
              {number(data.messages.length)} 条消息 · {rounds.length} 轮
            </span>
          </div>
          <div
            className="ex-legend"
            aria-label="公开渠道"
          >
            {channels.map((channel) => (
              <Swatch
                key={channel}
                color={channelStyle(channel).color}
              >
                {channelStyle(channel).label}
              </Swatch>
            ))}
          </div>
        </div>
        <div className="ex-disclosure-board">
          <DisclosurePlot
            rounds={rounds}
            channels={channels}
            selected={selected}
            onSelect={setRoundIndex}
            anchors={anchorMessages}
          />
          <div className="ex-disclosure-inspector">
            <div
              className="ex-disclosure-round-nav"
              aria-label="切换轮次"
            >
              <strong>{roundName}</strong>
              <div>
                <button
                  aria-label="上一轮"
                  disabled={selected === 0}
                  onClick={() => setRoundIndex(selected - 1)}
                >
                  <ChevronLeft
                    size={17}
                    aria-hidden="true"
                  />
                </button>
                <button
                  aria-label="下一轮"
                  disabled={selected === rounds.length - 1}
                  onClick={() => setRoundIndex(selected + 1)}
                >
                  <ChevronRight
                    size={17}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
            <div
              className="ex-disclosure-round-data"
              aria-live="polite"
            >
              <time dateTime={currentRound.time}>
                {compactDay(currentRound.time)} · {clock(currentRound.time)} 开始
              </time>
              <p>
                <b>{currentRound.total ? percent(publicShare(currentRound)) : "—"}</b>
                <span>公开占比</span>
              </p>
              <div className="ex-disclosure-counts">
                <span>
                  公开 <strong>{currentRound.publicMessages.length}</strong>
                </span>
                <span>
                  内部 <strong>{currentRound.total - currentRound.publicMessages.length}</strong>
                </span>
              </div>
            </div>
            <button
              className="ex-disclosure-view-records"
              disabled={currentRound.publicMessages.length === 0}
              onClick={() =>
                setEvidence({
                  title: `${roundName}公开消息`,
                  messages: [...currentRound.publicMessages].sort(byTime),
                })
              }
            >
              <FileText
                size={15}
                aria-hidden="true"
              />{" "}
              查看本轮公开消息{" "}
              <ArrowRight
                size={14}
                aria-hidden="true"
              />
            </button>
            {showRiver && (
              <button
                className="ex-disclosure-river-link"
                onClick={() => followRiver({ roundId: currentRound.id })}
              >
                在消息河查看本轮
              </button>
            )}
            {anchorMessages.length > 0 && (
              <div className="ex-disclosure-anchors">
                {anchorMessages.map((message) => (
                  <button
                    key={message.id}
                    onClick={() => openRecord(message)}
                    aria-label={`${clock(message.time)} ${message.anchor}原文`}
                  >
                    <time dateTime={message.time}>{clock(message.time)}</time>
                    <span>
                      {message === confirm
                        ? "公开确认"
                        : message === release
                          ? "正式解禁"
                          : message.anchor}
                    </span>
                    <ArrowRight
                      size={14}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {timeWindows.length > 0 && (
          <div
            className="ex-disclosure-windows"
            aria-label="按消息时间比较"
          >
            {timeWindows.map((window) => (
              <button
                key={window.title}
                disabled={window.publicMessages.length === 0}
                onClick={() =>
                  setEvidence({ title: window.title, messages: window.publicMessages })
                }
              >
                <span>
                  {window.title}
                  <span className="ex-disclosure-window-time">{window.range}</span>
                </span>
                <span className="ex-disclosure-window-total">
                  <b>{window.total ? percent(window.publicMessages.length / window.total) : "—"}</b>
                  {window.publicMessages.length} / {window.total} 条公开
                </span>
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        )}
      </div>
      <Notes>
        横轴按轮次等距排列。公开占比为当轮公开消息数除以全轮消息数。「确认至解禁」以确认时刻为起点、解禁时刻为排除端点。时间沿用原始记录，时区未知。
      </Notes>
      {evidence && (
        <EvidenceDialog
          title={evidence.title}
          close={() => setEvidence(null)}
        >
          {evidence.selected ? (
            <>
              {evidence.messages.length > 0 && (
                <button onClick={() => setEvidence({ ...evidence, selected: undefined })}>
                  返回消息列表
                </button>
              )}
              <p className="ex-evidence-meta">
                {evidence.selected.time.replace("T", " ")} · {roleInfo(evidence.selected.agent)[0]}
                {evidence.selected.public
                  ? ` · ${channelStyle(evidence.selected.channel).label}`
                  : " · 内部"}
              </p>
              <EventRecord
                dataset="MC1"
                id={evidence.selected.id}
              />
              {showRiver && (
                <p>
                  <button
                    onClick={() => {
                      const message = evidence.selected;
                      if (message) {
                        followRiver({ roundId: message.round, messageId: message.id });
                      }
                    }}
                  >
                    在消息河定位此消息
                  </button>
                </p>
              )}
            </>
          ) : (
            <ol className="ex-disclosure-records">
              {evidence.messages.map((message) => (
                <li key={message.id}>
                  <button onClick={() => setEvidence({ ...evidence, selected: message })}>
                    <time dateTime={message.time}>
                      {compactDay(message.time)} {clock(message.time)}
                    </time>
                    <span>{roleInfo(message.agent)[0]}</span>
                    <span>{channelStyle(message.channel).label}</span>
                    <ArrowRight
                      size={15}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </EvidenceDialog>
      )}
    </>
  );
}
