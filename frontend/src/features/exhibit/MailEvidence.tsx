import { useState } from "react";
import type { Direction, MailAggregation } from "./mailData";
import { EventRecord, EvidenceDialog, number } from "./primitives";

export function MailEvidence({
  mail,
  direction,
  reverse,
  close,
}: {
  mail: MailAggregation;
  direction: Direction;
  reverse: (direction: Direction) => void;
  close: () => void;
}) {
  const [sample, setSample] = useState<string | null>(null);
  const { source, target } = direction;
  const count = mail.matrix[source][target];
  const reverseCount = source === target ? 0 : mail.matrix[target][source];
  const pairs = [...mail.edges(source, target)].sort((a, b) => b.count - a.count);

  return (
    <EvidenceDialog
      title={`${mail.groups[source].label} → ${mail.groups[target].label}`}
      close={close}
    >
      <p className="ex-evidence-meta">
        {number(count)} 条收件关系 · {pairs.length} 个人物对
        {mail.total > 0 && ` · 全量的 ${number((count / mail.total) * 100)}%`}
        {mail.outgoing[source] > 0 &&
          ` · 源组发出的 ${number((count / mail.outgoing[source]) * 100)}%`}
      </p>
      {!sample && reverseCount > 0 && (
        <button
          className="ex-evidence-action ex-mail-reverse"
          onClick={() => reverse({ source: target, target: source })}
        >
          查看反向 · {number(reverseCount)} 条
        </button>
      )}
      {sample ? (
        <>
          <button onClick={() => setSample(null)}>返回人物对</button>
          <EventRecord
            dataset="MC2"
            id={sample}
          />
        </>
      ) : (
        <ul className="ex-pair-list">
          {pairs.map((pair) => (
            <li key={`${pair.source}:${pair.target}`}>
              <strong>
                {mail.personName(pair.source)} → {mail.personName(pair.target)}
              </strong>
              <span>{pair.count} 条</span>
              {pair.samples.length > 0 && (
                <div>
                  {pair.samples.map((id) => (
                    <button
                      key={id}
                      onClick={() => setSample(id)}
                    >
                      样例 {id.split(":").at(-1)}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </EvidenceDialog>
  );
}
