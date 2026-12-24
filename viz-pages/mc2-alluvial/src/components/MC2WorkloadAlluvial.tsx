import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import * as d3 from "d3";
import rawData from "../data/alluvial.json";
import type {
  AlluvialData,
  AlluvialPath,
  ColumnKey,
  LensMode,
  PathBand,
  PositionedNode,
  PositionedPath,
} from "../types/alluvial";
import { layoutAlluvial } from "../utils/alluvialFloorLayout";
import {
  actionLabel,
  formatNumber,
  formatPercent,
} from "../utils/labels";
import { ActionBreakdownDrawer } from "./ActionBreakdownDrawer";

const DATA = rawData as unknown as AlluvialData;

type Props = {
  data?: AlluvialData;
  onDrillDownToMarey?: (postId: string) => void;
};

type HoverState =
  | { kind: "node"; node: PositionedNode; x: number; y: number }
  | { kind: "path"; path: PositionedPath; x: number; y: number }
  | null;

const COLUMN_KEYS: ColumnKey[] = ["temporal", "actor", "action", "fate"];
const COLUMN_ORDER = ["temporal", "actor", "action", "fate"] as const;
const NODE_WIDTH = 18;
const TOP = 90;
const BOTTOM = 34;

function formatPct(value: number): string {
  return formatPercent(value);
}

function dimensionPathLabel(
  path: AlluvialPath,
  data: AlluvialData,
): string {
  return [
    data.meta.temporalLabels[path.temporal] ?? path.temporal,
    data.meta.tierLabels[path.actor] ?? path.actor,
    data.meta.familyLabels[path.action] ?? path.action,
    data.meta.fateLabels[path.fate] ?? path.fate,
  ].join(" → ");
}

function pathPaint(
  path: PositionedPath,
  lens: LensMode,
): { fill: string; opacity: number; stroke?: string } {
  const anomaly = path.anomaly;
  const fill =
    anomaly === "cited_publish"
      ? "#DC2626"
      : anomaly === "unattributed"
        ? "#D97706"
        : path.temporal === "peak_3_days"
          ? "#1E3A8A"
          : "#64748B";

  let opacity = 0.35;
  if (lens === "unattributed") {
    opacity = anomaly ? 0.88 : 0.08;
  } else if (lens === "peak") {
    if (anomaly) {
      opacity = path.temporal === "peak_3_days" ? 0.82 : 0.18;
    } else {
      opacity = path.temporal === "peak_3_days" ? 0.72 : 0.08;
    }
  } else {
    opacity = anomaly
      ? 0.78
      : path.temporal === "peak_3_days"
        ? 0.35
        : 0.25;
  }

  return {
    fill,
    opacity,
    stroke: anomaly ? "#FFFFFF" : undefined,
  };
}

function ribbonPath(
  source: PathBand,
  target: PathBand,
  x1: number,
  x2: number,
  top: number,
): string {
  const area = d3
    .area<{ x: number; top: number; bottom: number }>()
    .x((point) => point.x)
    .y0((point) => point.top)
    .y1((point) => point.bottom)
    .curve(d3.curveBumpX);
  return (
    area([
      {
        x: x1,
        top: top + source.y0,
        bottom: top + source.y1,
      },
      {
        x: x2,
        top: top + target.y0,
        bottom: top + target.y1,
      },
    ]) ?? ""
  );
}

function pathRibbon(
  path: PositionedPath,
  from: ColumnKey,
  to: ColumnKey,
  x1: number,
  x2: number,
): string {
  const source = path.bands[from];
  const target = path.bands[to];

  return ribbonPath(source, target, x1, x2, TOP);
}

function MiniBars({
  node,
  maxDaily,
  x,
  y,
  width,
}: {
  node: PositionedNode;
  maxDaily: number;
  x: number;
  y: number;
  width: number;
}) {
  if (!node.peakDaily && !node.normalDaily) {
    return null;
  }
  const peak = node.peakDaily ?? 0;
  const normal = node.normalDaily ?? 0;
  const peakWidth = maxDaily > 0 ? (peak / maxDaily) * width : 0;
  const normalWidth = maxDaily > 0 ? (normal / maxDaily) * width : 0;

  return (
    <g className="mini-bars">
      <rect
        x={x}
        y={y}
        width={width}
        height={4}
        rx={2}
        fill="#E2E8F0"
      />
      <rect
        x={x}
        y={y}
        width={peakWidth}
        height={4}
        rx={2}
        fill="#1E3A8A"
      />
      <rect
        x={x}
        y={y + 5}
        width={width}
        height={4}
        rx={2}
        fill="#E2E8F0"
      />
      <rect
        x={x}
        y={y + 5}
        width={normalWidth}
        height={4}
        rx={2}
        fill="#64748B"
      />
      {node.growth != null && (
        <text
          x={x + width + 6}
          y={y + 8}
          fill="#475569"
          fontSize={10}
          fontWeight={700}
        >
          ×{node.growth.toFixed(1)}
        </text>
      )}
    </g>
  );
}

function KpiPill({ value, label }: { value: string; label: string }) {
  return (
    <span
      className="kpi-pill"
      title={label}
      aria-label={`${label}: ${value}`}
    >
      <b>{value}</b>
    </span>
  );
}

export function MC2WorkloadAlluvial({
  data = DATA,
  onDrillDownToMarey,
}: Props) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1280, height: 720 });
  const [lens, setLens] = useState<LensMode>("unattributed");
  const [hover, setHover] = useState<HoverState>(null);
  const [actionFamily, setActionFamily] = useState<string | null>(null);
  const [citedOpen, setCitedOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const element = shellRef.current;
    if (!element) {
      return;
    }
    const update = () => {
      const rect = element.getBoundingClientRect();
      setSize({
        width: Math.max(720, Math.round(rect.width)),
        height: Math.max(520, Math.round(rect.height)),
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActionFamily(null);
        setCitedOpen(false);
        setHover(null);
      }
    };
    document.addEventListener("keydown", onKey);

    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const compact = size.width < 1000;
  const left = compact ? 150 : 210;
  const right = compact ? 176 : 228;
  const plotLeft = left;
  const plotRight = Math.max(plotLeft + 420, size.width - right);
  const plotWidth = plotRight - plotLeft;
  const columnGap = plotWidth / 3;
  const columnX = COLUMN_KEYS.map((_, index) => plotLeft + index * columnGap);
  const availableHeight = Math.max(360, size.height - TOP - BOTTOM);
  const layout = useMemo(
    () =>
      layoutAlluvial(data.columns, data.paths, {
        availableHeight,
        minNodeHeight: 14,
        nodeGap: 12,
      }),
    [availableHeight, data.columns, data.paths],
  );
  const orderedPaths = useMemo(
    () =>
      [...layout.paths].sort((a, b) => {
        const anomalyRank = (path: PositionedPath) =>
          path.anomaly ? 2 : path.temporal === "peak_3_days" ? 1 : 0;

        return (
          anomalyRank(a) - anomalyRank(b) ||
          a.temporal.localeCompare(b.temporal) ||
          a.id.localeCompare(b.id)
        );
      }),
    [layout.paths],
  );
  const actionNodes = layout.columns.action;
  const maxDaily = Math.max(
    1,
    ...actionNodes.flatMap((node) => [
      node.peakDaily ?? 0,
      node.normalDaily ?? 0,
    ]),
  );

  const metrics = useMemo(
    () => [
      { value: formatNumber(data.meta.totalEvents), label: "事件" },
      { value: String(data.meta.days), label: "UTC 日" },
      {
        value: `${data.meta.entities} + ${data.meta.unattributedEvents}`,
        label: "实体 + 未归属",
      },
      {
        value: `${data.meta.top3Percent.toFixed(1)}%`,
        label: "Top 3 日",
      },
    ],
    [data.meta],
  );

  const updateHover = (
    event: ReactMouseEvent<SVGElement>,
    next: HoverState,
  ) => {
    if (!next) {
      setHover(null);

      return;
    }
    const rect = shellRef.current?.getBoundingClientRect();
    const x = event.clientX - (rect?.left ?? 0);
    const y = event.clientY - (rect?.top ?? 0);
    // Moving within a ribbon should only reposition the tooltip.
    const same = (next.kind === "path" && hover?.kind === "path" && hover.path === next.path)
      || (next.kind === "node" && hover?.kind === "node" && hover.node === next.node);
    if (same && tooltipRef.current) {
      tooltipRef.current.style.left = Math.min(Math.max(12, x + 16), size.width - 292) + "px";
      tooltipRef.current.style.top = Math.min(Math.max(12, y + 16), size.height - 220) + "px";
      return;
    }
    setHover({ ...next, x, y });
  };

  const openCited = () => {
    setCitedOpen(true);
    setActionFamily(null);
    setHover(null);
  };

  const selectLens = (next: LensMode) => {
    setLens(next);
    setCitedOpen(false);
    setActionFamily(null);
    setHover(null);
  };

  const handleDrillDown = (postId: string) => {
    onDrillDownToMarey?.(postId);
    setToast(`已请求在微观对象铁路图中核对 post ${postId}`);
    setCitedOpen(false);
    window.setTimeout(() => setToast(""), 2600);
  };

  const tooltipNode = hover?.kind === "node" ? hover.node : null;
  const tooltipPath = hover?.kind === "path" ? hover.path : null;
  const tooltipActions = tooltipNode
    ? tooltipNode.topActions
    : tooltipPath
      ? Object.entries(tooltipPath.raw_action_breakdown)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([action, count]) => ({ action, count }))
      : [];
  const tooltipMax = Math.max(1, ...tooltipActions.map((item) => item.count));
  const sourceNode =
    tooltipPath &&
    layout.columns.temporal.find((node) => node.id === tooltipPath.temporal);
  const targetNode =
    tooltipPath &&
    layout.columns.fate.find((node) => node.id === tooltipPath.fate);

  return (
    <div className="alluvial-app">
      <header className="alluvial-topbar">
        <div className="alluvial-brand">
          <span className="brand-mark">MC2</span>
          <div>
            <h1>全量日志行为生态与无归属异常归因</h1>
          </div>
        </div>
        <div className="kpi-row">
          {metrics.map((metric) => (
            <KpiPill
              key={metric.label}
              value={metric.value}
              label={metric.label}
            />
          ))}
        </div>
        <div
          className="lens-switch"
          role="group"
          aria-label="透镜模式"
        >
          <button
            type="button"
            className={lens === "ecology" ? "is-active" : ""}
            aria-pressed={lens === "ecology"}
            onClick={() => selectLens("ecology")}
          >
            全量生态概览
          </button>
          <button
            type="button"
            className={lens === "unattributed" ? "is-active" : ""}
            aria-pressed={lens === "unattributed"}
            onClick={() => selectLens("unattributed")}
          >
            聚焦 322 条未归属
          </button>
          <button
            type="button"
            className={lens === "peak" ? "is-active" : ""}
            aria-pressed={lens === "peak"}
            onClick={() => selectLens("peak")}
          >
            峰值 3 天结构偏移
          </button>
        </div>
      </header>

      <main
        className="alluvial-shell"
        ref={shellRef}
      >
        <svg
          className="alluvial-svg"
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="img"
          aria-label="MC2 四列行为生态冲积图"
          onMouseLeave={() => setHover(null)}
        >
          <rect
            width={size.width}
            height={size.height}
            fill="#FFFFFF"
          />

          {data.columns.map((column, columnIndex) => {
            return (
              <g key={column.key}>
                <text
                  x={columnX[columnIndex]}
                  y={32}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize={compact ? 12 : 14}
                  fontWeight={700}
                >
                  {column.title}
                </text>
                <line
                  x1={columnX[columnIndex]}
                  x2={columnX[columnIndex]}
                  y1={62}
                  y2={size.height - BOTTOM}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
              </g>
            );
          })}

          {orderedPaths.map((path) => {
            const paint = pathPaint(path, lens);
            const hoveredNode = hover?.kind === "node" ? hover.node : null;
            const hoveredPath = hover?.kind === "path" ? hover.path : null;
            const related = hoveredNode
              ? path[hoveredNode.columnKey] === hoveredNode.id
              : false;
            let opacity = paint.opacity;
            let stroke = paint.stroke ?? paint.fill;
            let strokeWidth = paint.stroke ? 1 : 0.55;
            let strokeOpacity = paint.stroke ? 0.85 : 0.2;
            if (hoveredPath) {
              const active = hoveredPath.id === path.id;
              opacity = active
                ? Math.min(1, Math.max(paint.opacity, 0.92))
                : Math.max(0.025, paint.opacity * 0.16);
              if (active) {
                stroke = paint.fill;
                strokeWidth = 1.5;
                strokeOpacity = 0.9;
              }
            } else if (hoveredNode) {
              opacity = related
                ? Math.min(1, Math.max(paint.opacity, 0.62))
                : Math.max(0.02, paint.opacity * 0.12);
              if (related) {
                stroke = hoveredNode.accent;
                strokeWidth = 1.15;
                strokeOpacity = 0.7;
              }
            }
            const segments = COLUMN_ORDER.slice(0, -1).map(
              (from, columnIndex) => {
                const to = COLUMN_ORDER[columnIndex + 1];
                const d = pathRibbon(
                  path,
                  from,
                  to,
                  columnX[columnIndex] + NODE_WIDTH / 2,
                  columnX[columnIndex + 1] - NODE_WIDTH / 2,
                );

                return (
                  <path
                    key={`${path.id}-${from}`}
                    data-path-id={path.id}
                    data-path-fate={path.fate}
                    d={d}
                    fill={paint.fill}
                    fillOpacity={opacity}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeOpacity={strokeOpacity}
                    style={{ cursor: "pointer" }}
                    onMouseEnter={(event) =>
                      updateHover(event, {
                        kind: "path",
                        path,
                        x: 0,
                        y: 0,
                      })
                    }
                    onMouseMove={(event) =>
                      updateHover(event, {
                        kind: "path",
                        path,
                        x: 0,
                        y: 0,
                      })
                    }
                    onMouseLeave={() => setHover(null)}
                    onClick={() => {
                      setHover(null);
                      if (path.fate === "cited_publish") {
                        openCited();
                      }
                    }}
                  />
                );
              },
            );

            return <g key={path.id}>{segments}</g>;
          })}

          {data.columns.map((column, columnIndex) => {
            const nodes = layout.columns[column.key];
            const isAction = column.key === "action";
            const isFate = column.key === "fate";
            const labelLeft = columnIndex === 0;

            return (
              <g key={`nodes-${column.key}`}>
                {nodes.map((node) => {
                  const y0 = TOP + node.y0;
                  const y1 = TOP + node.y1;
                  const center = (y0 + y1) / 2;
                  const tiny = node.height < 24;
                  const lines = tiny
                    ? [`${node.label} · ${formatNumber(node.count)}`]
                    : [node.label, formatNumber(node.count)];
                  const labelX = labelLeft
                    ? columnX[columnIndex] - 14
                    : columnX[columnIndex] + 14;
                  const labelAnchor = labelLeft ? "end" : "start";
                  const lineHeight = tiny ? 10 : 12;
                  const labelTop =
                    center - ((lines.length - 1) * lineHeight) / 2;
                  const isNodeHovered =
                    hover?.kind === "node" &&
                    hover.node.columnKey === column.key &&
                    hover.node.id === node.id;
                  const showBars =
                    lens === "peak" && isAction && node.growth != null;

                  return (
                    <g key={node.id}>
                      <rect
                        data-node-id={node.id}
                        data-column-key={column.key}
                        x={columnX[columnIndex] - NODE_WIDTH / 2}
                        y={y0}
                        width={NODE_WIDTH}
                        height={Math.max(1, y1 - y0)}
                        rx={3}
                        fill={isNodeHovered ? "#E2E8F0" : "#F8FAFC"}
                        stroke={isNodeHovered ? "#0F172A" : "#CBD5E1"}
                        strokeWidth={isNodeHovered ? 1.4 : 1}
                        style={{
                          transition:
                            "fill 140ms ease, stroke 140ms ease, stroke-width 140ms ease",
                        }}
                        onMouseEnter={(event) =>
                          updateHover(event, {
                            kind: "node",
                            node,
                            x: 0,
                            y: 0,
                          })
                        }
                        onMouseMove={(event) =>
                          updateHover(event, {
                            kind: "node",
                            node,
                            x: 0,
                            y: 0,
                          })
                        }
                        onMouseLeave={() => setHover(null)}
                        onClick={() => {
                          setHover(null);
                          if (isAction) {
                            setActionFamily(node.id);
                            setCitedOpen(false);
                          } else if (isFate && node.id === "cited_publish") {
                            openCited();
                          }
                        }}
                      />
                      <rect
                        x={columnX[columnIndex] - NODE_WIDTH / 2}
                        y={y0}
                        width={3}
                        height={Math.max(1, y1 - y0)}
                        rx={1.5}
                        fill={node.accent}
                        pointerEvents="none"
                      />
                      <g pointerEvents="none">
                        {lines.map((line, lineIndex) => (
                          <text
                            key={line}
                            x={labelX}
                            y={labelTop + lineIndex * lineHeight}
                            textAnchor={labelAnchor}
                            fill={
                              lineIndex === 0
                                ? isNodeHovered
                                  ? node.accent
                                  : node.id === "unattributed" ||
                                      node.id === "cited_publish"
                                    ? node.accent
                                    : "#0F172A"
                                : "#64748B"
                            }
                            fontSize={
                              lineIndex === 0
                                ? tiny
                                  ? 9
                                  : compact
                                    ? 10.5
                                    : 12
                                : tiny
                                  ? 8.5
                                  : compact
                                    ? 9
                                    : 10
                            }
                            fontWeight={lineIndex === 0 ? 650 : 400}
                            paintOrder="stroke"
                            stroke="#FFFFFF"
                            strokeWidth={4}
                          >
                            {line}
                          </text>
                        ))}
                        {showBars && (
                          <MiniBars
                            node={node}
                            maxDaily={maxDaily}
                            x={columnX[columnIndex] + 14}
                            y={center + (node.height < 32 ? 8 : 10)}
                            width={compact ? 42 : 54}
                          />
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          })}

          <g className="legend">
            <rect
              x={plotLeft}
              y={size.height - 22}
              width={10}
              height={10}
              rx={2}
              fill="#1E3A8A"
              opacity={0.75}
            />
            <text
              x={plotLeft + 15}
              y={size.height - 13}
              fill="#475569"
              fontSize={10}
            >
              峰值 3 天
            </text>
            <rect
              x={plotLeft + 72}
              y={size.height - 22}
              width={10}
              height={10}
              rx={2}
              fill="#64748B"
              opacity={0.6}
            />
            <text
              x={plotLeft + 87}
              y={size.height - 13}
              fill="#475569"
              fontSize={10}
            >
              常规 67 天
            </text>
            <rect
              x={plotLeft + 160}
              y={size.height - 22}
              width={10}
              height={10}
              rx={2}
              fill="#D97706"
            />
            <text
              x={plotLeft + 175}
              y={size.height - 13}
              fill="#475569"
              fontSize={10}
            >
              未归属异常
            </text>
            <rect
              x={plotLeft + 246}
              y={size.height - 22}
              width={10}
              height={10}
              rx={2}
              fill="#DC2626"
            />
            <text
              x={plotLeft + 261}
              y={size.height - 13}
              fill="#475569"
              fontSize={10}
            >
              显式引用发布
            </text>
          </g>
        </svg>

        {hover && (
          <div
            ref={tooltipRef}
            className="alluvial-tooltip"
            style={{
              left: Math.min(
                Math.max(12, hover.x + 16),
                size.width - 292,
              ),
              top: Math.min(
                Math.max(12, hover.y + 16),
                size.height - 220,
              ),
            }}
          >
            <div className="tooltip-kicker">
              {tooltipNode ? "NODE" : "FLOW PATH"}
            </div>
            <h3>
              {tooltipNode
                ? tooltipNode.label
                : dimensionPathLabel(tooltipPath!, data)}
            </h3>
            <div className="tooltip-metrics">
              <span>
                事件 <b>{formatNumber(tooltipNode?.count ?? tooltipPath!.count)}</b>
              </span>
              <span>
                全量{" "}
                <b>
                  {formatPct(
                    tooltipNode?.percentTotal ??
                      (tooltipPath!.count / data.meta.totalEvents) * 100,
                  )}
                </b>
              </span>
              {tooltipNode ? (
                <span>
                  当前列 <b>{formatPct(tooltipNode.percentColumn)}</b>
                </span>
              ) : (
                <span>
                  源列{" "}
                  <b>
                    {formatPct(
                      (tooltipPath!.count / (sourceNode?.count ?? 1)) * 100,
                    )}
                  </b>
                </span>
              )}
              {tooltipPath && (
                <span>
                  目标列{" "}
                  <b>
                    {formatPct(
                      (tooltipPath.count / (targetNode?.count ?? 1)) * 100,
                    )}
                  </b>
                </span>
              )}
            </div>
            {tooltipNode &&
              (tooltipNode.entityCount != null ||
                tooltipNode.recordCount != null ||
                tooltipNode.sublabel) && (
                <div className="tooltip-detail">
                  {[
                    tooltipNode.entityCount != null
                      ? `${tooltipNode.entityCount} 实体`
                      : null,
                    tooltipNode.recordCount != null
                      ? `${formatNumber(tooltipNode.recordCount)} 条记录`
                      : null,
                    tooltipNode.sublabel,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
            <div className="tooltip-sub">
              {tooltipPath
                ? "Top 5 原始操作 · 24 类口径"
                : "Top 5 原始操作 · 当前节点"}
            </div>
            <div className="tooltip-bars">
              {tooltipActions.map((item) => (
                <div
                  className="tooltip-bar-row"
                  key={item.action}
                >
                  <span>{actionLabel(item.action)}</span>
                  <i
                    style={{
                      width: `${(item.count / tooltipMax) * 100}%`,
                    }}
                  />
                  <b>{formatNumber(item.count)}</b>
                </div>
              ))}
            </div>
            {tooltipNode?.id === "unattributed" && (
              <p className="tooltip-note">
                actor_id 为空的 322 条记录；全部落在任务派发→非文件事件路径。
              </p>
            )}
          </div>
        )}

        {citedOpen && (
          <section
            className="cited-card"
            role="dialog"
            aria-label="显式引用发布记录"
          >
            <header>
              <div>
                <h3>显式引用发布 · 3 条</h3>
                <p>post_content_source 指向内容来源文件</p>
              </div>
              <button
                type="button"
                className="drill-close"
                onClick={() => setCitedOpen(false)}
                aria-label="关闭显式引用发布卡片"
              >
                ×
              </button>
            </header>
            <div className="cited-list">
              {data.citedPublishes.map((post) => (
                <article key={post.postId}>
                  <div>
                    <b>post {post.postId}</b>
                    <span>{post.timestamp.replace("T", " ").replace("Z", " UTC")}</span>
                  </div>
                  <code>{post.contentSource}</code>
                  <button
                    type="button"
                    onClick={() => handleDrillDown(post.postId)}
                  >
                    在微观对象铁路图中核对 1 秒双删细节 →
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}

        <ActionBreakdownDrawer
          family={actionFamily}
          data={data}
          onClose={() => setActionFamily(null)}
        />

        {toast && <div className="toast">{toast}</div>}
      </main>
    </div>
  );
}
