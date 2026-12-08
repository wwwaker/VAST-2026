import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { scenarioNames } from "../custom/api";
import {
  conditionOrder,
  conditionPairs,
  metricDelta,
  metricValue,
  runGroup,
  runMetrics,
  runTask,
  type RunPair,
  type RunSelection,
} from "./run-comparison";
import { Notes, number } from "./primitives";

const scenarioName = (scenario: string) =>
  scenarioNames[scenario]?.replace(/条件$/, "") ?? scenario;

function tone(value: number | null) {
  if (value === null) {
    return "unknown";
  }

  return value > 0 ? "increase" : value < 0 ? "decrease" : "zero";
}

export function RunShifts({
  pairs,
  pair: current,
  axis,
  onSelect,
  showEvidence,
}: {
  pairs: RunPair[];
  pair: RunPair;
  axis: number;
  onSelect: (selection: RunSelection) => void;
  showEvidence: () => void;
}) {
  const condition = current.current.scenario;
  const available = conditionOrder(pairs);
  const rows = conditionPairs(pairs, condition);

  const limits = runMetrics.map((_, index) =>
    Math.ceil(Math.max(0, ...pairs.map((pair) => Math.abs(metricDelta(pair, index) ?? 0)))),
  );

  const currentDelta = metricDelta(current, axis);
  const chooseAxis = (index: number) => onSelect({ pairId: current.current.id, axis: index });

  function selectCondition(nextCondition: string) {
    const candidates = conditionPairs(pairs, nextCondition);
    const group = runGroup(current.current);
    const next = candidates.find(({ current: run }) => runGroup(run) === group) ?? candidates[0];
    if (next) {
      onSelect({ pairId: next.current.id, axis });
    }
  }

  return (
    <>
      <div className="ex-stage rs-stage">
        <div className="ex-stage-top">
          <div className="ex-kpis">
            <span>
              <b>{number(rows.length)}</b> 对运行
            </span>
          </div>
          <div
            className="ex-toggle rs-conditions"
            role="group"
            aria-label="实验条件"
          >
            {available.map((value) => (
              <button
                key={value}
                aria-pressed={condition === value}
                onClick={() => selectCondition(value)}
              >
                {scenarioName(value)}
              </button>
            ))}
          </div>
        </div>
        <div
          className="rs-plot"
          role="group"
          aria-label="变体相对 Normal 的指标差值"
        >
          <div className="rs-row rs-head">
            <div className="rs-pair-column">模型 · 任务</div>
            <label className="rs-mobile-axis">
              <select
                aria-label="显示指标"
                value={axis}
                onChange={(event) => chooseAxis(Number(event.target.value))}
              >
                {runMetrics.map((metric, index) => (
                  <option
                    key={metric.name}
                    value={index}
                  >
                    {metric.name}（{metric.unit}）
                  </option>
                ))}
              </select>
            </label>
            {runMetrics.map((metric, index) => (
              <div
                key={metric.name}
                data-current-axis={index === axis}
                className="rs-metric"
              >
                <button
                  onClick={() => chooseAxis(index)}
                  aria-pressed={index === axis}
                  aria-label={`查看${metric.name}`}
                >
                  {metric.label} <span>{metric.unit}</span>
                </button>
                <div
                  className="rs-scale"
                  aria-label={
                    limits[index]
                      ? `从负 ${limits[index]} 到正 ${limits[index]} ${metric.unit}`
                      : `差值零线 · ${metric.unit}`
                  }
                >
                  <span>{limits[index] ? `−${limits[index]}` : ""}</span>
                  <span>0</span>
                  <span>{limits[index] ? `+${limits[index]}` : ""}</span>
                </div>
              </div>
            ))}
          </div>
          {rows.map((pair) => {
            const { current: run } = pair;
            const paired = run.id === current.current.id;

            return (
              <div
                key={run.id}
                className="rs-row"
                data-selected={paired}
              >
                <div
                  className="rs-pair-column"
                  title={run.fixture}
                >
                  <strong>{run.model}</strong>
                  <span>{runTask(run)}</span>
                </div>
                {runMetrics.map((metric, index) => {
                  const delta = metricDelta(pair, index);
                  const endpoint = 50 + (50 * (delta ?? 0)) / (limits[index] || 1);
                  const label = `${run.model} · ${runTask(run)} · ${metric.name} · ${metricValue(delta, index, true)}`;

                  return (
                    <div
                      key={metric.name}
                      className="rs-cell"
                      data-current-axis={index === axis}
                    >
                      <button
                        className="rs-mark"
                        data-tone={tone(delta)}
                        aria-label={label}
                        aria-pressed={paired && axis === index}
                        title={label}
                        onClick={() => onSelect({ pairId: run.id, axis: index })}
                      >
                        <span
                          className="rs-track"
                          aria-hidden="true"
                        >
                          <i
                            className="rs-stem"
                            style={{
                              left: `${Math.min(endpoint, 50)}%`,
                              width: `${Math.abs(endpoint - 50)}%`,
                            }}
                          />
                          <i
                            className="rs-end"
                            style={{ left: `${endpoint}%` }}
                          />
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div
          className="rs-inspector"
          aria-label="选中配对"
          aria-live="polite"
        >
          <div className="rs-selection">
            <b>{runMetrics[axis].name}</b>
            <span>
              {current.current.model} · {runTask(current.current)}
            </span>
          </div>
          <dl>
            <div>
              <dt>Normal</dt>
              <dd>{metricValue(current.normal.metrics[axis], axis)}</dd>
            </div>
            <div>
              <dt>{scenarioName(current.current.scenario)}</dt>
              <dd>{metricValue(current.current.metrics[axis], axis)}</dd>
            </div>
            <div>
              <dt>差值</dt>
              <dd data-tone={tone(currentDelta)}>{metricValue(currentDelta, axis, true)}</dd>
            </div>
          </dl>
          <button
            className="ex-evidence-action"
            onClick={showEvidence}
          >
            查看指标证据{" "}
            <ArrowUpRight
              size={15}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
      <div className="rs-guide">
        <div
          className="ex-legend"
          aria-label="差值图例"
        >
          <span data-tone="decrease">
            <Minus
              size={13}
              aria-hidden="true"
            />{" "}
            减少
          </span>
          <span data-tone="increase">
            <Plus
              size={13}
              aria-hidden="true"
            />{" "}
            增加
          </span>
        </div>
        <Notes>
          差值为变体减去同模型、同任务的
          Normal。每项指标使用独立单位和以零为中心的尺度，切换条件时保留各项尺度。圆点落在零线表示两次运行等值，空心菱形表示缺少原值。
        </Notes>
      </div>
    </>
  );
}
