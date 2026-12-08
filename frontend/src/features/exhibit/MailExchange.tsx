import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Equal } from "lucide-react";
import { useMemo, useState } from "react";
import {
  aggregateMail,
  mailDirection,
  type Direction,
  type MailGrouping,
  type MailViewState,
} from "./mailData";
import { MailEvidence } from "./MailEvidence";
import { Notes, number, Swatch } from "./primitives";
import type { TraceData } from "./Trace";

const pageSize = 7;
const allGroups = "*";
const colors = { forward: "var(--exchange-forward)", reverse: "var(--exchange-reverse)" };

export function MailExchange({
  data,
  state,
  onChange,
}: {
  data: TraceData;
  state: MailViewState;
  onChange: (state: MailViewState) => void;
}) {
  const { mode } = state;
  const [group, setGroup] = useState(allGroups);
  const [sort, setSort] = useState<"total" | "gap">("total");
  const [page, setPage] = useState(0);
  const [showEvidence, setShowEvidence] = useState(false);
  const mail = useMemo(() => aggregateMail(data, mode), [data, mode]);
  const direction = mailDirection(mail, state.direction);

  const allPairs = mail.groups.flatMap((left, source) =>
    mail.groups
      .slice(source + 1)
      .map((right, rightIndex) => {
        const target = source + rightIndex + 1;
        const forward = mail.matrix[source][target];
        const reverse = mail.matrix[target][source];

        return {
          left,
          right,
          source,
          target,
          forward,
          reverse,
          total: forward + reverse,
          gap: forward - reverse,
        };
      })
      .filter((pair) => pair.total > 0),
  );

  const max = Math.max(1, ...allPairs.map((pair) => Math.max(pair.forward, pair.reverse)));
  const step = max >= 200 ? 100 : max >= 20 ? 10 : 1;
  const scaleMax = Math.ceil(max / step) * step;

  const focusGroup = mail.groups.some(({ id }) => id === group) ? group : allGroups;

  const pairs = allPairs.filter(
    (pair) =>
      focusGroup === allGroups || pair.left.id === focusGroup || pair.right.id === focusGroup,
  );

  const total = pairs.reduce((sum, pair) => sum + pair.total, 0);
  const pages = Math.max(1, Math.ceil(pairs.length / pageSize));
  const position = Math.min(page, pages - 1);

  const shown = pairs
    .sort(
      (first, second) =>
        (sort === "gap"
          ? Math.abs(second.gap) - Math.abs(first.gap)
          : second.total - first.total) ||
        second.total - first.total ||
        first.source - second.source ||
        first.target - second.target,
    )
    .slice(position * pageSize, (position + 1) * pageSize);

  function selectDirection({ source, target }: Direction) {
    onChange({
      mode,
      direction: { source: mail.groups[source].id, target: mail.groups[target].id },
    });
    setShowEvidence(true);
  }

  function changeMode(next: MailGrouping) {
    if (next === mode) {
      return;
    }
    onChange({ mode: next, direction: null });
    setGroup(allGroups);
    setPage(0);
    setShowEvidence(false);
  }

  return (
    <>
      <div className="ex-stage ex-exchange">
        <div className="ex-stage-top">
          <div className="ex-kpis">
            <span>
              <b>{number(total)}</b> 条跨组收件关系
            </span>
            <span>
              <b>{pairs.length}</b> 组往来
            </span>
          </div>
          <div className="ex-exchange-controls">
            <div
              className="ex-toggle"
              role="group"
              aria-label="组织分组"
            >
              <button
                aria-pressed={mode === "department"}
                onClick={() => changeMode("department")}
              >
                部门
              </button>
              <button
                aria-pressed={mode === "team"}
                onClick={() => changeMode("team")}
              >
                团队
              </button>
            </div>
            <select
              value={focusGroup}
              aria-label="聚焦组织"
              onChange={(event) => {
                setGroup(event.target.value);
                setPage(0);
              }}
            >
              <option value={allGroups}>全部{mode === "department" ? "部门" : "团队"}</option>
              {mail.groups.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item.label}
                </option>
              ))}
            </select>
            <select
              value={sort}
              aria-label="往来排序"
              onChange={(event) => {
                setSort(event.target.value === "gap" ? "gap" : "total");
                setPage(0);
              }}
            >
              <option value="total">按双向总数</option>
              <option value="gap">按方向差</option>
            </select>
          </div>
        </div>
        <div
          className="ex-exchange-chart"
          role="group"
          aria-label="跨组往来，双向收件关系数共用刻度"
        >
          <div
            className="ex-exchange-axis"
            aria-hidden="true"
          >
            <div className="ex-exchange-pair">
              <span className="ex-exchange-label ex-exchange-legend">
                <Swatch color={colors.forward}>左组发出</Swatch>
              </span>
              <div className="ex-exchange-ticks">
                <span>{scaleMax}</span>
                <span>{scaleMax / 2}</span>
                <span>0</span>
                <span>{scaleMax / 2}</span>
                <span>{scaleMax}</span>
              </div>
              <span className="ex-exchange-label ex-exchange-legend">
                <Swatch color={colors.reverse}>右组发出</Swatch>
              </span>
            </div>
            <span className="ex-exchange-difference">方向差</span>
          </div>
          <ol className="ex-exchange-rows">
            {shown.map((pair) => {
              const net = Math.abs(pair.gap);
              const Icon = pair.gap === 0 ? Equal : pair.gap > 0 ? ArrowRight : ArrowLeft;

              const netLabel =
                pair.gap === 0
                  ? "双向相等"
                  : `多 ${net} 条发往${pair.gap > 0 ? pair.right.label : pair.left.label}`;

              return (
                <li
                  className="ex-exchange-row"
                  key={`${pair.source}:${pair.target}`}
                >
                  <div className="ex-exchange-pair">
                    <span
                      className="ex-exchange-label"
                      title={pair.left.label}
                    >
                      {pair.left.label}
                    </span>
                    <div className="ex-exchange-bars">
                      <div className="ex-exchange-half ex-exchange-forward">
                        <DirectionBar
                          value={pair.forward}
                          max={scaleMax}
                          label={`${pair.left.label} → ${pair.right.label}`}
                          active={
                            direction?.source === pair.source && direction.target === pair.target
                          }
                          select={() =>
                            selectDirection({ source: pair.source, target: pair.target })
                          }
                        />
                      </div>
                      <div className="ex-exchange-half ex-exchange-reverse">
                        <DirectionBar
                          value={pair.reverse}
                          max={scaleMax}
                          label={`${pair.right.label} → ${pair.left.label}`}
                          active={
                            direction?.source === pair.target && direction.target === pair.source
                          }
                          select={() =>
                            selectDirection({ source: pair.target, target: pair.source })
                          }
                        />
                      </div>
                    </div>
                    <span
                      className="ex-exchange-label"
                      title={pair.right.label}
                    >
                      {pair.right.label}
                    </span>
                  </div>
                  <span
                    className="ex-exchange-difference"
                    role="img"
                    title={netLabel}
                    aria-label={netLabel}
                    data-direction={pair.gap > 0 ? "forward" : pair.gap < 0 ? "reverse" : "equal"}
                  >
                    <Icon
                      size={15}
                      aria-hidden="true"
                    />
                    {number(net)}
                  </span>
                </li>
              );
            })}
          </ol>
          {shown.length === 0 && <p className="ex-exchange-empty">没有跨组收件关系。</p>}
        </div>
        <div className="ex-stage-bottom ex-exchange-bottom">
          <span>
            {shown.length > 0
              ? `${position * pageSize + 1}–${position * pageSize + shown.length} / ${pairs.length} 组`
              : "0 组"}
          </span>
          <div className="ex-pagination">
            <button
              disabled={position === 0}
              onClick={() => setPage(position - 1)}
              aria-label="上一页往来"
            >
              <ChevronLeft
                size={17}
                aria-hidden="true"
              />
            </button>
            <span aria-live="polite">
              {position + 1} / {pages}
            </span>
            <button
              disabled={position + 1 >= pages}
              onClick={() => setPage(position + 1)}
              aria-label="下一页往来"
            >
              <ChevronRight
                size={17}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
      <Notes>
        每行是一对组织。两侧条长度使用同一刻度，分别表示左组和右组发出的收件关系。方向差为两侧相减的绝对值，箭头指向净接收方。组内关系可在邮件弦图查看。
      </Notes>
      {showEvidence && direction && (
        <MailEvidence
          mail={mail}
          direction={direction}
          reverse={selectDirection}
          close={() => setShowEvidence(false)}
        />
      )}
    </>
  );
}

function DirectionBar({
  value,
  max,
  label,
  active,
  select,
}: {
  value: number;
  max: number;
  label: string;
  active: boolean;
  select: () => void;
}) {
  return value > 0 ? (
    <button
      className="ex-exchange-bar"
      aria-label={`${label} · ${value} 条`}
      aria-pressed={active}
      title={`${label} · ${value} 条`}
      onClick={select}
    >
      <i
        aria-hidden="true"
        style={{ width: `${(value / max) * 100}%` }}
      />
      <b>{number(value)}</b>
    </button>
  ) : (
    <span className="ex-exchange-zero">0</span>
  );
}
