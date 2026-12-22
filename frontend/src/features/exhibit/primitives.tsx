import { Copy, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getJson } from "../../shared/api/http";
import { useRequest } from "../../shared/hooks/request";

export const number = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format;

export function activate(event: KeyboardEvent<SVGElement>, action: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

export function Notes({ children }: { children: ReactNode }) {
  return (
    <details className="ex-notes">
      <summary aria-label="读图说明">ⓘ</summary>
      <p>{children}</p>
    </details>
  );
}

export function Swatch({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="ex-swatch">
      <i style={{ background: color }} />
      {children}
    </span>
  );
}

export function EvidenceDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const node = dialog.current;
    const trigger = document.activeElement;
    node?.showModal();

    return () => {
      node?.close();
      if (
        (trigger instanceof HTMLElement || trigger instanceof SVGElement) &&
        trigger.isConnected &&
        trigger.getClientRects().length > 0
      ) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="ex-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="ex-dialog-head">
        <h2>{title}</h2>
        <button
          onClick={close}
          aria-label="关闭证据"
        >
          <X size={21} />
        </button>
      </div>
      <div className="ex-dialog-body">{children}</div>
    </dialog>
  );
}

export function SourceLocation({
  id,
  path,
  pointer,
  line,
}: {
  id: string;
  path?: string | null;
  pointer?: string | null;
  line?: number | null;
}) {
  const [status, setStatus] = useState("");
  const file = path && line != null ? `${path} · 第 ${line} 行` : path;

  async function copyId() {
    try {
      await navigator.clipboard.writeText(id);
      setStatus("已复制");
    } catch {
      setStatus("可选中编号复制");
    }
  }

  return (
    <div className="ex-source-location">
      <div>
        <span>记录编号</span>
        <code>{id}</code>
        <button
          onClick={copyId}
          aria-label="复制记录编号"
        >
          <Copy
            size={14}
            aria-hidden="true"
          />
        </button>
        <span role="status">{status}</span>
      </div>
      {file && (
        <div>
          <span>来源</span>
          <code>{file}</code>
        </div>
      )}
      {pointer && (
        <div>
          <span>定位</span>
          <code>{pointer}</code>
        </div>
      )}
    </div>
  );
}

interface RecordPayload {
  raw: Record<string, unknown> | null;
  source_record_id: string | null;
  source_file: string | null;
  source_json_pointer: string | null;
}

export function EventRecord({ dataset, id }: { dataset: "MC1" | "MC2"; id: string }) {
  const endpoint = `/api/events/${encodeURIComponent(id)}`;

  const request = useRequest(`${dataset}:${id}`, (signal) =>
    getJson<RecordPayload>(endpoint, { dataset }, signal),
  );

  if (request.loading) {
    return <p role="status">正在读取记录…</p>;
  }
  if (request.error) {
    return (
      <p role="alert">
        {request.error} <button onClick={request.reload}>重试</button>
      </p>
    );
  }
  const record = request.data;
  const raw = record?.raw;
  const content = typeof raw?.content === "string" ? raw.content : null;

  return (
    <>
      {record && (
        <SourceLocation
          key={id}
          id={record.source_record_id ?? id}
          path={record.source_file}
          pointer={record.source_json_pointer}
        />
      )}
      {content && <blockquote>{content}</blockquote>}
      {raw &&
        (content ? (
          <details>
            <summary>原始字段</summary>
            <pre>{JSON.stringify(raw, null, 2)}</pre>
          </details>
        ) : (
          <pre>{JSON.stringify(raw, null, 2)}</pre>
        ))}
      <a
        className="ex-text-link"
        href={`${endpoint}?dataset=${dataset}`}
        target="_blank"
        rel="noreferrer"
      >
        查看源记录 ↗
      </a>
    </>
  );
}
