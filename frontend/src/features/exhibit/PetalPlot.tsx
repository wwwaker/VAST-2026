import { activate } from "./primitives";

export const petalColors = [
  "light-dark(#137060, #85e4c8)",
  "light-dark(#285d91, #88b9f9)",
  "light-dark(#784b96, #c4a9ee)",
  "light-dark(#46559c, #6b9ce8)",
  "light-dark(#176c82, #63d1d9)",
  "light-dark(#85551c, #f0c17e)",
];

function point(axis: number, radius: number) {
  const angle = (axis * Math.PI) / 3 - Math.PI / 2;

  return [240 + Math.cos(angle) * radius, 240 + Math.sin(angle) * radius];
}

function petal(axis: number, radius: number) {
  const tip = point(axis, radius);
  const left = point(axis - 0.46, radius * 0.67);
  const right = point(axis + 0.46, radius * 0.67);

  return `M240,240 Q${left} ${tip} Q${right} 240,240Z`;
}

function RadarOutline({ radii, baseline }: { radii: (number | null)[]; baseline?: boolean }) {
  const className = baseline ? "ex-baseline-shape" : "ex-radar-shape";

  if (radii.every((radius) => radius !== null)) {
    return (
      <polygon
        className={className}
        points={radii.map((radius, index) => point(index, radius ?? 0).join(",")).join(" ")}
      />
    );
  }

  return radii.map((radius, index) => {
    const next = radii[(index + 1) % radii.length];
    if (next === null || radius === null) {
      return null;
    }
    const [x1, y1] = point(index, radius);
    const [x2, y2] = point(index + 1, next);

    return (
      <line
        key={index}
        className={className}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
      />
    );
  });
}

export function PetalPlot({
  values,
  baseline,
  labels,
  describeAxis,
  active,
  onSelect,
  radar = false,
}: {
  values: (number | null)[];
  baseline?: (number | null)[];
  labels?: readonly string[];
  describeAxis?: (index: number) => string;
  active?: number | null;
  onSelect?: (index: number) => void;
  radar?: boolean;
}) {
  const radius = 156;
  const radii = values.map((value) => (value === null ? null : value * radius));
  const base = baseline?.map((value) => (value === null ? null : value * radius));

  return (
    <svg
      className={`ex-petal${labels ? " ex-petal-large" : ""}`}
      viewBox={labels ? "0 0 480 480" : "65 65 350 350"}
      role={labels ? "group" : undefined}
      aria-label={labels ? "六个指标的共轴对照" : undefined}
      aria-hidden={!labels || undefined}
    >
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <circle
          key={ratio}
          cx="240"
          cy="240"
          r={radius * ratio}
          className="ex-petal-grid"
        />
      ))}
      {radii.map((_, index) => {
        const [x, y] = point(index, radius);

        return (
          <line
            key={index}
            className={active === index ? "ex-petal-axis is-selected" : "ex-petal-axis"}
            x1="240"
            y1="240"
            x2={x}
            y2={y}
          />
        );
      })}
      {radar && <RadarOutline radii={radii} />}
      {radar && base && (
        <RadarOutline
          radii={base}
          baseline
        />
      )}
      {!radar &&
        radii.map((value, index) => (
          <g
            key={index}
            opacity={active == null || active === index ? 1 : 0.62}
            onClick={onSelect ? () => onSelect(index) : undefined}
            className={onSelect ? "ex-petal-selectable" : undefined}
          >
            {describeAxis && <title>{describeAxis(index)}</title>}
            {value !== null && value > 0 && (
              <path
                className="ex-petal-shape"
                d={petal(index, value)}
                fill={petalColors[index]}
                stroke={petalColors[index]}
              />
            )}
            {base?.[index] != null && base[index] > 0 && (
              <path
                className="ex-baseline-shape"
                d={petal(index, base[index])}
              />
            )}
          </g>
        ))}
      {radar &&
        base?.map((value, index) => {
          if (value === null) {
            return null;
          }
          const [x, y] = point(index, value);

          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r="4"
              className="ex-radar-baseline-node"
            />
          );
        })}
      {radii.map((value, index) => {
        const [x, y] = point(index, value ?? 0);

        const unknown = [
          value === null ? "变体未知" : "",
          base?.[index] === null ? "Normal 未知" : "",
        ].filter(Boolean);

        const [markX, markY] = point(index, radius + 13);

        return (
          <g key={index}>
            {unknown.length > 0 && (
              <text
                x={markX}
                y={markY + 4}
                textAnchor="middle"
                fill="var(--ex-warning)"
              >
                <title>{unknown.join("，")}</title>×
              </text>
            )}
            {radar && value !== null && (
              <circle
                cx={x}
                cy={y}
                r={active === index ? 5 : 3.5}
                fill={petalColors[index]}
                onClick={onSelect ? () => onSelect(index) : undefined}
                className={onSelect ? "ex-petal-selectable" : undefined}
              >
                {describeAxis && <title>{describeAxis(index)}</title>}
              </circle>
            )}
          </g>
        );
      })}
      {labels?.map((label, index) => {
        const [x, y] = point(index, radius + 34);
        const [labelX, labelY] = point(index, radius + 45);
        const choose = () => onSelect?.(index);

        return (
          <g
            key={label}
            role="button"
            tabIndex={0}
            aria-label={`查看${label}`}
            aria-description={describeAxis?.(index)}
            aria-pressed={active === index}
            onClick={choose}
            onKeyDown={(event) => activate(event, choose)}
          >
            {describeAxis && <title>{describeAxis(index)}</title>}
            <circle
              cx={x}
              cy={y}
              r="34"
              className="ex-hit"
            />
            <text
              x={labelX}
              y={labelY + 6}
              textAnchor="middle"
              className="ex-chart-label"
              style={{ fill: active === index ? petalColors[index] : undefined }}
            >
              {label}
            </text>
          </g>
        );
      })}
      <circle
        cx="240"
        cy="240"
        r="2.5"
        fill="var(--ex-muted)"
      />
    </svg>
  );
}
