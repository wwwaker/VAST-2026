import { ArrowUpRight } from "lucide-react";
import { scenarioNames } from "../custom/api";
import { PetalPlot, petalColors } from "./PetalPlot";
import { Notes, number } from "./primitives";
import type { View } from "./Exhibit";
import {
  metricDelta,
  metricValue,
  runGroup,
  runMetrics,
  type ReproduceData,
  type Run,
  type RunPair,
  type RunSelection,
} from "./run-comparison";

export function Reproduce({
  data,
  pairs,
  pair,
  axis,
  view,
  onSelect,
  showEvidence,
}: {
  data: ReproduceData;
  pairs: RunPair[];
  pair: RunPair;
  axis: number;
  view: View;
  onSelect: (selection: RunSelection) => void;
  showEvidence: () => void;
}) {
  const group = runGroup(pair.current);
  const groups = [...new Set(pairs.map(({ current }) => runGroup(current)))].sort();
  const choices = pairs.filter(({ current }) => runGroup(current) === group);

  const maxima = runMetrics.map((_, index) =>
    Math.max(0, ...data.runs.map((run) => run.metrics[index] ?? 0)),
  );

  function normalized(run: Run) {
    return run.metrics.map((value, index) =>
      value == null ? null : maxima[index] === 0 ? 0 : value / maxima[index],
    );
  }

  const current = pair.current.metrics[axis];
  const normal = pair.normal.metrics[axis];
  const delta = metricDelta(pair, axis);
  const relative = delta === null || normal == null || normal === 0 ? null : (delta / normal) * 100;

  function selectGroup(nextGroup: string) {
    const candidates = pairs.filter(({ current }) => runGroup(current) === nextGroup);

    const next =
      candidates.find(({ current }) => current.scenario === pair.current.scenario) ?? candidates[0];

    if (next) {
      onSelect({ pairId: next.current.id, axis });
    }
  }

  return (
    <>
      <div className="ex-stage">
        <div className="ex-stage-top">
          <div className="ex-kpis">
            <span>
              <b>{groups.length}</b> 个组合
            </span>
            <span>
              <b>{pairs.length}</b> 对运行
            </span>
          </div>
          <div className="ex-compare-controls">
            <label>
              模型与任务
              <select
                value={group}
                onChange={(event) => selectGroup(event.target.value)}
                aria-label="模型与任务"
              >
                {groups.map((key) => (
                  <option
                    key={key}
                    value={key}
                  >
                    {key.replace("fixtures/", "")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              变体
              <select
                value={pair.current.id}
                onChange={(event) => onSelect({ pairId: event.target.value, axis })}
                aria-label="变体"
              >
                {choices.map(({ current }) => (
                  <option
                    key={current.id}
                    value={current.id}
                  >
                    {scenarioNames[current.scenario] ?? current.scenario}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="ex-compare-plot">
          <PetalPlot
            values={normalized(pair.current)}
            baseline={normalized(pair.normal)}
            labels={runMetrics.map((metric) => metric.label)}
            describeAxis={(index) =>
              `Normal ${metricValue(pair.normal.metrics[index], index)} · 变体 ${metricValue(pair.current.metrics[index], index)} · 差值 ${metricValue(metricDelta(pair, index), index, true)}`
            }
            active={axis}
            onSelect={(index) => onSelect({ pairId: pair.current.id, axis: index })}
            radar={view === "radar"}
          />
          <aside
            className="ex-compare-inspector"
            aria-label="指标原值"
          >
            <div
              className="ex-axis-label"
              style={{ color: petalColors[axis] }}
            >
              {runMetrics[axis].name}
            </div>
            <dl>
              <div>
                <dt>Normal</dt>
                <dd>{metricValue(normal, axis)}</dd>
              </div>
              <div>
                <dt>{scenarioNames[pair.current.scenario] ?? pair.current.scenario}</dt>
                <dd>{metricValue(current, axis)}</dd>
              </div>
              <div>
                <dt>差值</dt>
                <dd>{metricValue(delta, axis, true)}</dd>
              </div>
              <div>
                <dt>相对变化</dt>
                <dd>
                  {delta === null
                    ? "未知"
                    : relative === null
                      ? "不适用"
                      : `${relative > 0 ? "+" : ""}${number(relative)}%`}
                </dd>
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
          </aside>
        </div>
        <div className="ex-stage-bottom">
          <div className="ex-legend">
            <span className="ex-swatch">
              <i className="ex-solid-key" />
              变体
            </span>
            <span className="ex-swatch">
              <i className="ex-dash-key" />
              Normal
            </span>
          </div>
          <span>同模型 · 同任务</span>
        </div>
      </div>
      <Notes>
        每轴的半径按同一指标在全部 {data.runs.length}{" "}
        次运行中的最大值线性归一。花瓣与雷达共用原值和尺度。点击轴标签查看两次运行的实际计数。
      </Notes>
    </>
  );
}
