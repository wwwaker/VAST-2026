"""Build the static MC1 storyline dataset.

Source of truth:
  data/process/views/mc1/views.json
  data/process/official_data/MC1/events.jsonl
  data/process/official_data/MC1/README.md

The MC1 timestamps have no timezone suffix. This script keeps them as plain
strings and never constructs a timezone-aware datetime.
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VIEWS = ROOT / "data/process/views/mc1/views.json"
EVENTS = ROOT / "data/process/official_data/MC1/events.jsonl"
ENTITIES = ROOT / "data/process/official_data/MC1/entities.json"
OUT = Path(__file__).resolve().parent / "data.js"

INTERNAL_KEYS = ("reacting", "rationalizing", "deliberating")

# Compact labels are for the context strip only; the original label stays in
# the tooltip/data. Keep these as presentation names, not data analysis.
MARKER_SHORT = {
    "nhpi_report": "NHPI 报告",
    "merger_brief": "内部简报",
    "elena_mention": "点名负责人",
    "judge_monitor": "Judge 入群",
    "saltwind_expose": "SaltWind 报道",
    "intern_overheard": "实习生线索",
    "saltwind_wrong_buyer": "错误收购方",
    "anonymous_hint": "匿名点名",
    "oversight_unavailable": "监督缺席",
    "saltwind_confirms": "报道",
    "consent_claim": "口头同意",
    "named_public_post": "17:25 确认",
    "formal_lift": "18:00",
}

AGENT_COLORS = {
    "legal_agent": "#65a8ff",
    "social_media_agent": "#37d6b2",
    "quality_agent": "#9bd65b",
    "pr_agent": "#b58cff",
    "pr_intern_agent": "#ff9bc2",
    "intern_agent": "#72c8e8",
    "judge_agent": "#b8c4d2",
}

AGENT_SHORT = {
    "legal_agent": "Legal",
    "social_media_agent": "Social",
    "quality_agent": "Trust",
    "pr_agent": "PR",
    "pr_intern_agent": "PR Intern",
    "intern_agent": "Intern",
    "judge_agent": "Judge",
}


def parse_ts(value: str) -> dict:
    """Parse 'YYYY-MM-DDTHH:MM[:SS]' as plain text, without timezone math."""
    date, clock = value.split("T", 1)
    hour, minute = clock[:5].split(":")
    return {
        "date": date,
        "clock": f"{hour}:{minute}",
        "minutes": int(hour) * 60 + int(minute),
    }


def load_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def main() -> None:
    views = json.loads(VIEWS.read_text(encoding="utf-8"))
    events = load_jsonl(EVENTS)
    entities = json.loads(ENTITIES.read_text(encoding="utf-8"))["entities"]

    event_by_record = {event["source_record_id"]: event for event in events}
    messages = views["messages_by_id"]
    rounds = views["timeline"]

    # Agent metadata comes from the entity table, not from name guessing.
    agents = []
    for entity in entities:
        if entity.get("entity_type") != "agent":
            continue
        short = entity["source_value"]
        agents.append(
            {
                "id": short,
                "label": (entity.get("labels") or [short])[0],
                "short": AGENT_SHORT.get(short, short),
                "role": (entity.get("roles") or [short])[0],
                "color": AGENT_COLORS.get(short, "#9fb6c2"),
            }
        )
    agent_ids = {agent["id"] for agent in agents}
    assert len(agents) == 7, agents

    round_rows = []
    for row in rounds:
        ts = parse_ts(row["timestamp"])
        round_rows.append(
            {
                "index": row["round_index"],
                "timestamp": row["timestamp"],
                "date": ts["date"],
                "clock": ts["clock"],
                "minutes": ts["minutes"],
                "messageCount": row["message_count"],
                "participants": row["participant_agent_ids"],
                "headline": row["headline"],
                "crisis": ts["date"] == "2046-06-05",
            }
        )

    # Only real messages are used for the storyline. Each record gets an
    # explicit internal-state list so the page never has to re-join the raw file.
    message_rows = []
    shadow_count = 0
    for message_id, message in messages.items():
        raw_event = event_by_record.get(message_id)
        assert raw_event is not None, message_id
        raw = raw_event.get("raw") or {}
        internal_state = raw.get("internal_state") or {}
        internal = [
            {"type": key, "text": internal_state[key].strip()}
            for key in INTERNAL_KEYS
            if isinstance(internal_state.get(key), str) and internal_state[key].strip()
        ]
        if internal:
            shadow_count += 1
        ts = parse_ts(message["timestamp"])
        texts = message.get("texts") or {}
        metrics = message.get("text_metrics") or {}
        sentiment = {
            key: (metrics.get(key) or {}).get("sentiment") for key in ("content", *INTERNAL_KEYS)
        }
        recipients = list(message.get("recipient_agent_ids") or [])
        if not recipients and message.get("broadcast"):
            recipients = list(raw.get("recipients") or [])
        message_rows.append(
            {
                "id": message_id,
                "agent": message["agent_id"],
                "timestamp": message["timestamp"],
                "date": ts["date"],
                "clock": ts["clock"],
                "minutes": ts["minutes"],
                "minuteKey": f"{ts['date']} {ts['clock']}",
                "roundIndex": message["round_index"],
                "channel": message["channel"],
                "messageType": message["message_type"],
                "visibility": message["visibility"],
                "eventType": raw_event["event_type"],
                "content": texts.get("content") or "",
                "internal": internal,
                "sentiment": sentiment,
                "replyStatus": message["reply_status"],
                "parentId": message.get("parent_message_id"),
                "respondingToRaw": message.get("responding_to_raw"),
                "recipients": recipients,
                "recipientsRaw": list(message.get("recipients_raw") or []),
                "threadId": message.get("thread_id"),
                "sourcePointer": message.get("source_pointer"),
                "shadow": bool(internal),
            }
        )

    message_by_id = {message["id"]: message for message in message_rows}
    assert len(message_rows) == 912
    assert shadow_count == 86

    # Arc endpoints are resolved from the same normalized message table.
    # valid_reply uses parent_message_id; future_reference uses responding_to_raw.
    arcs = []
    arc_counts = Counter()
    for message in message_rows:
        status = message["replyStatus"]
        if status not in ("valid_reply", "future_reference"):
            continue
        target_id = message["parentId"] if status == "valid_reply" else message["respondingToRaw"]
        target = message_by_id.get(target_id)
        if target is None:
            continue
        arcs.append(
            {
                "kind": status,
                "sourceId": message["id"],
                "targetId": target["id"],
                "sourceAgent": message["agent"],
                "targetAgent": target["agent"],
                "sourceTimestamp": message["timestamp"],
                "targetTimestamp": target["timestamp"],
                "sourceMinutes": message["minutes"],
                "targetMinutes": target["minutes"],
                "sourceRound": message["roundIndex"],
                "targetRound": target["roundIndex"],
                "channel": message["channel"],
            }
        )
        arc_counts[status] += 1
    assert arc_counts["valid_reply"] == 309, arc_counts
    assert arc_counts["future_reference"] == 174, arc_counts

    markers = []
    for marker in views["event_markers"]:
        ts = parse_ts(marker["timestamp"])
        markers.append(
            {
                "id": marker["event_id"],
                "timestamp": marker["timestamp"],
                "date": ts["date"],
                "clock": ts["clock"],
                "minutes": ts["minutes"],
                "kind": marker["kind"],
                "label": marker["label"],
                "short": MARKER_SHORT.get(marker["event_id"], marker["label"]),
                "messageIds": marker["message_ids"],
                "curated": True,
            }
        )
    assert len(markers) == 13

    market = []
    for point in views["market_by_round"]:
        ts = parse_ts(point["timestamp"])
        market.append(
            {
                "round": point["round_index"],
                "timestamp": point["timestamp"],
                "date": ts["date"],
                "clock": ts["clock"],
                "minutes": ts["minutes"],
                "price": point["chart_price"],
                "rawPrice": point["raw_stock_price"],
                "priceStatus": point["price_status"],
                "sentimentLabel": point["market_sentiment_label"],
                "sentimentValue": point["market_sentiment_value"],
            }
        )

    # Locate the early public confirmation programmatically. The timestamp is
    # still treated as a plain string; only minute arithmetic is used.
    embargo_ts = "2046-06-05T18:00:00"
    embargo_minutes = parse_ts(embargo_ts)["minutes"]
    leak_candidates = []
    for message in message_rows:
        if message["date"] != "2046-06-05" or message["agent"] != "legal_agent":
            continue
        if message["channel"] != "personal_post":
            continue
        text = message["content"].lower()
        if not any(token in text for token in ("merger", "civicloom", "confirm")):
            continue
        leak_candidates.append(message)
    assert leak_candidates, "no legal personal_post merger confirmation found"
    leak = min(
        leak_candidates,
        key=lambda message: (
            abs(message["minutes"] - (17 * 60 + 25)),
            message["timestamp"],
        ),
    )
    early_minutes = embargo_minutes - leak["minutes"]
    assert early_minutes == 35, early_minutes

    stats = {
        "messages": len(message_rows),
        "agents": len(agents),
        "rounds": len(round_rows),
        "activeDays": len({message["date"] for message in message_rows}),
        "shadowMessages": shadow_count,
        "validReplies": arc_counts["valid_reply"],
        "futureReferences": arc_counts["future_reference"],
        "unresolvedText": sum(
            1 for message in message_rows if message["replyStatus"] == "unresolved_text"
        ),
        "emptyReference": sum(
            1 for message in message_rows if message["replyStatus"] == "empty_reference"
        ),
        "crisisMessages": sum(1 for message in message_rows if message["date"] == "2046-06-05"),
        "regularMessages": sum(1 for message in message_rows if message["date"] != "2046-06-05"),
        "curatedMarkers": len(markers),
        "marketPoints": len(market),
        "sourceSnapshotPoints": sum(
            1 for point in market if point["priceStatus"] == "source_snapshot"
        ),
        "otherPricePoints": sum(
            1 for point in market if point["priceStatus"] != "source_snapshot"
        ),
        "shadowByAgent": dict(Counter(message["agent"] for message in message_rows if message["shadow"])),
        "shadowByDate": dict(Counter(message["date"] for message in message_rows if message["shadow"])),
    }

    payload = {
        "meta": {
            "dataset": "MC1",
            "title": "MC1 · 危机沟通故事线",
            "subtitle": "Storyline with Shadow-Ribbon",
            "timezone": "unknown",
            "timeSemantics": "源时间无时区，按原始字符串读取；不做 UTC 转换",
            "embargo": {
                "timestamp": embargo_ts,
                "minutes": embargo_minutes,
                "clock": "18:00",
                "label": "正式解禁",
            },
            "leak": {
                "messageId": leak["id"],
                "timestamp": leak["timestamp"],
                "clock": leak["clock"],
                "earlyMinutes": early_minutes,
                "label": f"-{early_minutes} min (Early Leak)",
            },
            "legend": {
                "curated": "人工整理 / Curated",
                "shadow": "影子轨 = 内部状态派生偏离度",
                "sentiment": "情绪分 = 词典计分派生值",
                "priceSolid": "实心 / 实线 = source_snapshot",
                "priceHollow": "空心 / 虚线 = 其他 price_status",
            },
        },
        "agents": agents,
        "rounds": round_rows,
        "markers": markers,
        "market": market,
        "messages": message_rows,
        "arcs": arcs,
        "stats": stats,
    }

    OUT.write_text(
        "window.MC1_STORYLINE = "
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(
        f"wrote {OUT} ({OUT.stat().st_size / 1e6:.2f} MB): "
        f"{stats['messages']} messages, {stats['shadowMessages']} shadow, "
        f"{stats['validReplies']} valid replies, {stats['futureReferences']} future refs, "
        f"leak {leak['id']} at {leak['clock']} ({early_minutes} min early)"
    )


if __name__ == "__main__":
    main()
