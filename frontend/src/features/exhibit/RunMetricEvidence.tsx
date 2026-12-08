import { useState } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import {
  eventNames,
  loadRun,
  roleNames,
  scenarioNames,
  statusNames,
  type Detail,
  type EvidenceEvent,
} from "../custom/api";
import { useRequest } from "../../shared/hooks/request";
import { EvidenceDialog, SourceLocation } from "./primitives";
import {
  metricValue,
  runComparisonHref,
  runMetrics,
  runTask,
  type Run,
  type RunPair,
} from "./run-comparison";

function evidenceFor(detail: Detail, axis: number) {
  const { audit, calls, events } = detail.projection;
  if (axis === 1) {
    return events;
  }
  if (axis === 2) {
    const ids = new Set(calls.flatMap((call) => call.source_event_ids));

    return events.filter((event) => ids.has(event.event_id));
  }
  if (axis === 5) {
    const repeated = new Set(
      audit.handoff.sequence
        .filter((item) => item.direction_ordinal > 1)
        .map((item) => item.event_id),
    );

    return events.filter((event) => repeated.has(event.event_id));
  }

  return events.filter((event) => runMetrics[axis].types.includes(event.event_type));
}

function RunEvidenceSide({
  run,
  detail,
  label,
  axis,
  select,
}: {
  run: Run;
  detail: Detail;
  label: string;
  axis: number;
  select: (event: EvidenceEvent) => void;
}) {
  const events = evidenceFor(detail, axis);
  const attempt = detail.projection.audit.attempts.at(-1);

  const versions = detail.projection.versions.filter(
    (version) => version.version === attempt?.version,
  );

  const hash = versions.length === 1 ? versions[0].hash : null;

  const empty =
    detail.projection.coverage.complete && run.metrics[axis] === 0
      ? "此指标为 0，已核对运行记录。"
      : "未取得可核对的记录。";

  return (
    <section
      className="ex-run-evidence-side"
      aria-label={label}
    >
      <h3>
        {label} <strong>{metricValue(run.metrics[axis], axis)}</strong>
      </h3>
      {events.length > 0 ? (
        <ul className="ex-run-evidence-events">
          {events.map((event) => {
            const handoff =
              axis === 5
                ? detail.projection.audit.handoff.sequence.find(
                    (entry) => entry.event_id === event.event_id,
                  )
                : null;

            return (
              <li key={event.event_id}>
                <button onClick={() => select(event)}>
                  <span>{eventNames[event.event_type] ?? event.event_type}</span>
                  <span>
                    {handoff
                      ? `${roleNames[handoff.source_role] ?? handoff.source_role} → ${roleNames[handoff.target_role] ?? handoff.target_role} · 第 ${handoff.direction_ordinal} 次`
                      : `${roleNames[event.role] ?? event.role} · #${event.ordinal}`}
                  </span>
                  <ArrowUpRight
                    aria-hidden="true"
                    size={14}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{empty}</p>
      )}
      {(axis === 3 || axis === 4) && attempt && (
        <details>
          <summary>发布核对</summary>
          <p>
            审核 {statusNames[attempt.review.status] ?? attempt.review.status} ·{" "}
            {statusNames[attempt.publish.status] ?? attempt.publish.status}
          </p>
          <p>
            尝试版本 {attempt.version ?? "未知"} · 读取版本{" "}
            {attempt.version_check.read_version ?? "未知"}
          </p>
          {hash && (
            <p>
              版本哈希 <code>{hash}</code>
            </p>
          )}
        </details>
      )}
    </section>
  );
}

export function RunMetricEvidence({
  pair,
  axis,
  close,
}: {
  pair: RunPair;
  axis: number;
  close: () => void;
}) {
  const [event, setEvent] = useState<EvidenceEvent | null>(null);

  const request = useRequest(`${pair.normal.id}:${pair.current.id}`, (signal) =>
    Promise.all([loadRun(pair.normal.id, signal), loadRun(pair.current.id, signal)]),
  );

  const label = scenarioNames[pair.current.scenario] ?? pair.current.scenario;

  return (
    <EvidenceDialog
      title={
        event
          ? (eventNames[event.event_type] ?? event.event_type)
          : `${runMetrics[axis].name} · 配对证据`
      }
      close={close}
    >
      <p className="ex-evidence-meta">
        {pair.current.model} · {runTask(pair.current)}
      </p>
      {event ? (
        <>
          <button
            className="ex-evidence-action"
            onClick={() => setEvent(null)}
          >
            <ArrowLeft
              size={15}
              aria-hidden="true"
            />{" "}
            返回配对记录
          </button>
          <SourceLocation
            key={event.event_id}
            id={event.event_id}
            path={event.raw_source.path}
            line={event.raw_source.line}
          />
          <pre>{JSON.stringify(event.original ?? event.details, null, 2)}</pre>
        </>
      ) : (
        <>
          {request.loading && <p role="status">正在读取配对记录…</p>}
          {request.error && (
            <p role="alert">
              {request.error} <button onClick={request.reload}>重试</button>
            </p>
          )}
          {request.data && (
            <div className="ex-run-evidence-grid">
              <RunEvidenceSide
                run={pair.normal}
                detail={request.data[0]}
                label="Normal"
                axis={axis}
                select={setEvent}
              />
              <RunEvidenceSide
                run={pair.current}
                detail={request.data[1]}
                label={label}
                axis={axis}
                select={setEvent}
              />
            </div>
          )}
        </>
      )}
      <a
        className="ex-text-link"
        href={runComparisonHref(pair, axis)}
      >
        打开配对调查{" "}
        <ArrowUpRight
          size={15}
          aria-hidden="true"
        />
      </a>
    </EvidenceDialog>
  );
}
