"""Aggregate MC2's 185,147 events into a compact four-column alluvial bundle.

The script is deliberately standalone and uses only the Python standard library.
It scans the real MC2 JSONL and file-track projections; no event count is
hard-coded except for validation assertions.

Output: src/data/alluvial.json (< 100 KB)
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MC2_EVENTS = ROOT / "data/process/official_data/MC2/events.jsonl"
MC2_VIEWS = ROOT / "data/process/views/mc2/views.json"
MC2_TRACKS = ROOT / "data/process/views/mc2/file_tracks.jsonl"
OUT = Path(__file__).resolve().parents[1] / "src/data/alluvial.json"

ACTION_FAMILY = {
    # file lifecycle
    "read_file": "file_io",
    "create_file": "file_io",
    "delete_file": "file_io",
    "access_files": "file_io",
    "list_files": "file_io",
    # mail plus the two internal agent-message actions
    "check_email": "email_comm",
    "access_email": "email_comm",
    "send_email": "email_comm",
    "sent": "email_comm",
    "received": "email_comm",
    "give_advice": "email_comm",
    "ask_agent": "email_comm",
    # delegated work
    "assign_agent_task": "task_dispatch",
    "queue_subordinate_task": "task_dispatch",
    # rooms, presence and social scheduling
    "check_in": "physical_access",
    "check_access": "physical_access",
    "enter_room": "physical_access",
    "propose_meeting": "physical_access",
    "suggest_contacts": "physical_access",
    # public posts and their platform receipts
    "post_saidit": "post_receipt",
    "saidit_post": "post_receipt",
    "post_flex": "post_receipt",
    "flex_post": "post_receipt",
    "saidit_post_check": "post_receipt",
}

FAMILY_ORDER = [
    "file_io",
    "email_comm",
    "task_dispatch",
    "physical_access",
    "post_receipt",
]
FAMILY_LABEL = {
    "file_io": "文件读写",
    "email_comm": "邮件与通讯",
    "task_dispatch": "任务派发",
    "physical_access": "物理门禁",
    "post_receipt": "发帖与回执",
}

TIER_ORDER = [
    "unattributed",
    "automated_agents",
    "human_actors",
    "long_tail_entities",
]
TIER_LABEL = {
    "automated_agents": "自动执行者",
    "human_actors": "人类参与者",
    "long_tail_entities": "长尾实体",
    "unattributed": "未归属执行者",
}

TEMPORAL_ORDER = ["peak_3_days", "normal_67_days"]
TEMPORAL_LABEL = {
    "peak_3_days": "峰值 3 天",
    "normal_67_days": "常规 67 天",
}

FATE_ORDER = [
    "cited_publish",
    "transient_file",
    "persistent_file",
    "non_file_event",
]
FATE_LABEL = {
    "cited_publish": "显式引用发布",
    "transient_file": "瞬态文件",
    "persistent_file": "留存文件",
    "non_file_event": "非文件事件",
}

ACCENT = {
    "peak_3_days": "#1E3A8A",
    "normal_67_days": "#64748B",
    "automated_agents": "#334155",
    "human_actors": "#64748B",
    "long_tail_entities": "#94A3B8",
    "unattributed": "#D97706",
    "file_io": "#475569",
    "email_comm": "#64748B",
    "task_dispatch": "#334155",
    "physical_access": "#94A3B8",
    "post_receipt": "#64748B",
    "cited_publish": "#DC2626",
    "transient_file": "#94A3B8",
    "persistent_file": "#64748B",
    "non_file_event": "#CBD5E1",
}


def load_jsonl(path: Path):
    with path.open(encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                yield json.loads(line)


def pct(part: int, total: int, digits: int = 4) -> float:
    return round(part / total * 100, digits)


def make_node(
    key: str,
    label: str,
    count: int,
    total: int,
    column_total: int,
    raw_actions: Counter,
    *,
    entity_count: int | None = None,
    record_count: int | None = None,
    sublabel: str | None = None,
    extra: dict | None = None,
) -> dict:
    node = {
        "id": key,
        "label": label,
        "count": count,
        "percentTotal": pct(count, total),
        "percentColumn": pct(count, column_total),
        "accent": ACCENT.get(key, "#64748B"),
        "topActions": [
            {"action": action, "count": amount}
            for action, amount in raw_actions.most_common(5)
        ],
    }
    if entity_count is not None:
        node["entityCount"] = entity_count
    if record_count is not None:
        node["recordCount"] = record_count
    if sublabel:
        node["sublabel"] = sublabel
    if extra:
        node.update(extra)

    return node


def main() -> None:
    views = json.loads(MC2_VIEWS.read_text(encoding="utf-8"))
    tracks = {track["file_id"]: track for track in load_jsonl(MC2_TRACKS)}
    profiles = views["actor_profiles"]
    assert len(profiles) == 147

    # Actor tiers: person = human; high-frequency agent = automated; the
    # remaining low-frequency agents are the long tail. This yields 49/49/49
    # and keeps all 147 attributable actors in exactly one tier.
    actor_tier = {}
    tier_entities = Counter()
    for profile in profiles:
        entity_type = profile["entity_type"]
        count = profile["event_count"]
        if entity_type == "person":
            tier = "human_actors"
        elif count >= 100:
            tier = "automated_agents"
        else:
            tier = "long_tail_entities"
        actor_tier[profile["actor_id"]] = tier
        tier_entities[tier] += 1
    assert tier_entities == {
        "automated_agents": 49,
        "human_actors": 49,
        "long_tail_entities": 49,
    }, tier_entities

    # A transient file is a create -> delete track with the same actor and no
    # read. There are 15,051 such files, not 15,053 cross-actor create-delete
    # pairs. The two extra tracks are the cited publish files.
    candidate_tracks = {
        file_id: track
        for file_id, track in tracks.items()
        if track["create_count"] > 0
        and track["delete_count"] > 0
        and track["read_count"] == 0
    }
    candidate_ids = {
        event_id
        for track in candidate_tracks.values()
        for event_id in track["event_ids"]
    }

    daily = Counter()
    event_type_counts = Counter()
    candidate_events = {}
    cited_events = []
    for event in load_jsonl(MC2_EVENTS):
        timestamp = event["timestamp"]
        day = timestamp[:10]
        daily[day] += 1
        event_type_counts[event["event_type"]] += 1
        if event["event_id"] in candidate_ids:
            candidate_events[event["event_id"]] = (
                event.get("actor_id"),
                event["event_type"],
            )
        if (
            event["event_type"] == "saidit_post"
            and (event.get("details") or {}).get("content_source")
        ):
            cited_events.append(
                {
                    "eventId": event["event_id"],
                    "postId": str(event.get("raw", {}).get("id", event["event_id"].split(":")[-1])),
                    "timestamp": timestamp,
                    "contentSource": event["details"]["content_source"],
                    "fileId": event.get("file_id"),
                    "actorId": event.get("actor_id"),
                }
            )

    transient_files = set()
    for file_id, track in candidate_tracks.items():
        creates = [
            event_id
            for event_id in track["event_ids"]
            if candidate_events.get(event_id, (None, None))[1] == "create_file"
        ]
        deletes = [
            event_id
            for event_id in track["event_ids"]
            if candidate_events.get(event_id, (None, None))[1] == "delete_file"
        ]
        if not creates or not deletes:
            continue
        create_actors = {candidate_events[event_id][0] for event_id in creates}
        delete_actors = {candidate_events[event_id][0] for event_id in deletes}
        if create_actors == delete_actors:
            transient_files.add(file_id)

    assert len(transient_files) == 15051, len(transient_files)
    assert len(cited_events) == 3, cited_events

    total = sum(daily.values())
    assert total == 185147, total
    assert len(daily) == 70, len(daily)
    assert len(event_type_counts) == 24, len(event_type_counts)

    top3 = sorted(daily.items(), key=lambda item: (-item[1], item[0]))[:3]
    top3_dates = {day for day, _ in top3}
    top3_events = sum(count for _, count in top3)
    assert top3_events == 79745, top3_events
    assert round(top3_events / total * 100, 1) == 43.1

    temporal_names = {
        "peak_3_days": "峰值 3 天",
        "normal_67_days": "常规 67 天",
    }
    cited_ids = {event["eventId"] for event in cited_events}

    # Cross-tabulations.
    path_counts = Counter()
    path_raw = defaultdict(Counter)
    node_counts = {
        "temporal": Counter(),
        "actor": Counter(),
        "action": Counter(),
        "fate": Counter(),
    }
    node_raw = {
        "temporal": defaultdict(Counter),
        "actor": defaultdict(Counter),
        "action": defaultdict(Counter),
        "fate": defaultdict(Counter),
    }
    action_breakdown = {
        action: {"peak": 0, "normal": 0, "unattributed": 0}
        for action in event_type_counts
    }

    for event in load_jsonl(MC2_EVENTS):
        day = event["timestamp"][:10]
        temporal = "peak_3_days" if day in top3_dates else "normal_67_days"
        actor_id = event.get("actor_id")
        if actor_id is None:
            actor = "unattributed"
        else:
            actor = actor_tier[actor_id]
        action_type = event["event_type"]
        family = ACTION_FAMILY[action_type]
        if event["event_id"] in cited_ids:
            fate = "cited_publish"
        elif event.get("file_id") in transient_files:
            fate = "transient_file"
        elif event.get("file_id"):
            fate = "persistent_file"
        else:
            fate = "non_file_event"

        key = (temporal, actor, family, fate)
        path_counts[key] += 1
        path_raw[key][action_type] += 1
        node_counts["temporal"][temporal] += 1
        node_counts["actor"][actor] += 1
        node_counts["action"][family] += 1
        node_counts["fate"][fate] += 1
        node_raw["temporal"][temporal][action_type] += 1
        node_raw["actor"][actor][action_type] += 1
        node_raw["action"][family][action_type] += 1
        node_raw["fate"][fate][action_type] += 1

        action_breakdown[action_type]["peak" if temporal == "peak_3_days" else "normal"] += 1
        if actor == "unattributed":
            action_breakdown[action_type]["unattributed"] += 1

    assert sum(path_counts.values()) == total
    assert sum(node_counts["action"].values()) == total
    assert all(
        node_counts["temporal"][name] > 0
        for name in TEMPORAL_ORDER
    )

    # Column node construction.
    temporal_total = sum(node_counts["temporal"].values())
    temporal_nodes = [
        make_node(
            "peak_3_days",
            TEMPORAL_LABEL["peak_3_days"],
            node_counts["temporal"]["peak_3_days"],
            total,
            temporal_total,
            node_raw["temporal"]["peak_3_days"],
            sublabel=" / ".join(f"{day[5:]}" for day, _ in sorted(top3)),
            extra={
                "dateRange": sorted(day for day, _ in top3),
                "dailyAverage": round(node_counts["temporal"]["peak_3_days"] / 3, 2),
            },
        ),
        make_node(
            "normal_67_days",
            TEMPORAL_LABEL["normal_67_days"],
            node_counts["temporal"]["normal_67_days"],
            total,
            temporal_total,
            node_raw["temporal"]["normal_67_days"],
            sublabel="其余 67 个 UTC 日",
            extra={
                "dailyAverage": round(
                    node_counts["temporal"]["normal_67_days"] / 67, 2
                )
            },
        ),
    ]

    actor_total = sum(node_counts["actor"].values())
    actor_nodes = []
    for tier in TIER_ORDER:
        actor_nodes.append(
            make_node(
                tier,
                TIER_LABEL[tier],
                node_counts["actor"][tier],
                total,
                actor_total,
                node_raw["actor"][tier],
                entity_count=tier_entities.get(tier, 0)
                if tier != "unattributed"
                else None,
                record_count=node_counts["actor"][tier]
                if tier == "unattributed"
                else None,
                extra=(
                    {"entityCount": tier_entities.get(tier, 0)}
                    if tier != "unattributed"
                    else {"recordCount": node_counts["actor"][tier]}
                ),
            )
        )

    action_total = sum(node_counts["action"].values())
    action_nodes = []
    for family in FAMILY_ORDER:
        count = node_counts["action"][family]
        peak = sum(
            amount
            for (temporal, actor, fam, fate), amount in path_counts.items()
            if fam == family and temporal == "peak_3_days"
        )
        normal = sum(
            amount
            for (temporal, actor, fam, fate), amount in path_counts.items()
            if fam == family and temporal == "normal_67_days"
        )
        peak_daily = peak / 3 if peak else 0
        normal_daily = normal / 67 if normal else 0
        growth = (peak_daily / normal_daily) if normal_daily else None
        action_nodes.append(
            make_node(
                family,
                FAMILY_LABEL[family],
                count,
                total,
                action_total,
                node_raw["action"][family],
                extra={
                    "peak": peak,
                    "normal": normal,
                    "peakDaily": round(peak_daily, 2),
                    "normalDaily": round(normal_daily, 2),
                    "growth": round(growth, 2) if growth is not None else None,
                },
            )
        )

    fate_total = sum(node_counts["fate"].values())
    fate_sublabel = {
        "cited_publish": "3 条发布",
        "transient_file": "15,051 份文件",
        "persistent_file": "259 份非瞬态文件",
        "non_file_event": "无文件对象",
    }
    fate_nodes = [
        make_node(
            fate,
            FATE_LABEL[fate],
            node_counts["fate"][fate],
            total,
            fate_total,
            node_raw["fate"][fate],
            record_count=node_counts["fate"][fate]
            if fate == "cited_publish"
            else None,
            sublabel=fate_sublabel[fate],
            extra=(
                {"recordCount": node_counts["fate"][fate]}
                if fate == "cited_publish"
                else None
            ),
        )
        for fate in FATE_ORDER
    ]

    # Paths. Sort by the same dimension order used by the columns so that
    # ribbons stack consistently at every column.
    paths = []
    for index, ((temporal, actor, family, fate), count) in enumerate(
        sorted(
            path_counts.items(),
            key=lambda item: (
                TEMPORAL_ORDER.index(item[0][0]),
                TIER_ORDER.index(item[0][1]),
                FAMILY_ORDER.index(item[0][2]),
                FATE_ORDER.index(item[0][3]),
            ),
        )
    ):
        anomaly = (
            "cited_publish"
            if fate == "cited_publish"
            else "unattributed"
            if actor == "unattributed"
            else None
        )
        paths.append(
            {
                "id": f"p{index}",
                "temporal": temporal,
                "actor": actor,
                "action": family,
                "fate": fate,
                "count": count,
                "anomaly": anomaly,
                "colorKey": temporal,
                "raw_action_breakdown": dict(path_raw[(temporal, actor, family, fate)]),
            }
        )

    raw_actions = [
        {
            "action": action_type,
            "family": ACTION_FAMILY[action_type],
            "peak": values["peak"],
            "normal": values["normal"],
            "unattributed": values["unattributed"],
            "total": event_type_counts[action_type],
        }
        for action_type, values in sorted(
            action_breakdown.items(), key=lambda item: -event_type_counts[item[0]]
        )
    ]

    payload = {
        "meta": {
            "dataset": "MC2",
            "totalEvents": total,
            "days": len(daily),
            "eventTypes": len(event_type_counts),
            "entities": len(profiles),
            "unattributedEvents": node_counts["actor"]["unattributed"],
            "top3Dates": sorted(day for day, _ in top3),
            "top3Events": top3_events,
            "top3Percent": pct(top3_events, total, 2),
            "peakEvents": node_counts["temporal"]["peak_3_days"],
            "normalEvents": node_counts["temporal"]["normal_67_days"],
            "fileTracks": len(tracks),
            "transientFiles": len(transient_files),
            "transientEvents": node_counts["fate"]["transient_file"],
            "persistentEvents": node_counts["fate"]["persistent_file"],
            "nonFileEvents": node_counts["fate"]["non_file_event"],
            "citedPublishes": len(cited_events),
            "actorTiers": {
                "automated_agents": tier_entities["automated_agents"],
                "human_actors": tier_entities["human_actors"],
                "long_tail_entities": tier_entities["long_tail_entities"],
            },
            "familyLabels": FAMILY_LABEL,
            "tierLabels": TIER_LABEL,
            "temporalLabels": TEMPORAL_LABEL,
            "fateLabels": FATE_LABEL,
        },
        "columns": [
            {"key": "temporal", "title": "时间密度态", "nodes": temporal_nodes},
            {"key": "actor", "title": "执行者层级", "nodes": actor_nodes},
            {"key": "action", "title": "行为族", "nodes": action_nodes},
            {"key": "fate", "title": "对象归宿", "nodes": fate_nodes},
        ],
        "paths": paths,
        "rawActions": raw_actions,
        "citedPublishes": sorted(cited_events, key=lambda item: int(item["postId"])),
    }

    assert len(paths) <= 40
    assert sum(node["count"] for node in fate_nodes) == total
    assert sum(node["count"] for node in actor_nodes) == total
    assert node_counts["fate"]["cited_publish"] == 3
    assert node_counts["fate"]["transient_file"] == 30102
    assert node_counts["fate"]["persistent_file"] == 21297
    assert node_counts["fate"]["non_file_event"] == 133745

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(payload, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    size_kb = OUT.stat().st_size / 1024
    assert size_kb < 100, size_kb

    print(f"wrote {OUT} ({size_kb:.1f} KB)")
    print(
        f"{total:,} events, {len(daily)} days, {len(profiles)} actors, "
        f"{node_counts['actor']['unattributed']} unattributed, "
        f"{len(paths)} non-empty paths"
    )
    print(
        f"top3 {top3[0][0]}/{top3[1][0]}/{top3[2][0]} = "
        f"{top3_events:,} ({pct(top3_events, total, 2)}%)"
    )
    print(
        "actor tiers: "
        + ", ".join(
            f"{name}={tier_entities[name]}" for name in TIER_ORDER if name != "unattributed"
        )
    )
    print(
        f"fate: transient={node_counts['fate']['transient_file']:,}, "
        f"persistent={node_counts['fate']['persistent_file']:,}, "
        f"non-file={node_counts['fate']['non_file_event']:,}, cited=3"
    )
    for node in action_nodes:
        print(
            f"action {node['label']}: {node['count']:,} "
            f"(peak {node['peak']:,}, normal {node['normal']:,}, ×{node['growth']})"
        )


if __name__ == "__main__":
    main()
