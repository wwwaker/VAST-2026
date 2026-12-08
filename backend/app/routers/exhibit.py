"""Small chart projections from the verified VAST exhibit datasets."""

from collections import Counter, defaultdict
from typing import Literal

from fastapi import APIRouter, HTTPException

from app.ingest import artifacts
from app.ingest.manifest import MC1
from app.storage.database import get_conn, require_dataset

router = APIRouter(prefix="/api/exhibit", tags=["exhibit"])

AGENT_ACTIONS = (
    "read_file",
    "create_file",
    "queue_subordinate_task",
    "propose_meeting",
    "give_advice",
)


def discover(views):
    phases = views["additional_stats"]["phases"]
    messages = []
    anchor_times = {anchor.time_raw for anchor in MC1.anchor_list}
    markers = [marker for marker in views["event_markers"] if marker["timestamp"] in anchor_times]
    anchors = {message_id: marker["label"] for marker in markers for message_id in marker["message_ids"]}
    for row in sorted(
        views["messages_by_id"].values(),
        key=lambda row: (row["round_index"], row["timestamp"], row["message_id"]),
    ):
        time = row["timestamp"]
        phase = next((
            index for index, window in enumerate(phases)
            if (window["start_inclusive"] is None or window["start_inclusive"] <= time)
            and (window["end_exclusive"] is None or time < window["end_exclusive"])
        ), None)
        messages.append({
            "id": row["message_id"], "agent": row["agent_id"], "time": time,
            "round": row["round_index"], "channel": row["channel"], "phase": phase,
            "public": row["visibility"] == "external", "anchor": anchors.get(row["message_id"]),
        })
    return {
        "messages": messages,
        "rounds": [
            {"id": row["round_index"], "time": row["timestamp"]}
            for row in views["timeline"]
        ],
        "phases": [
            {"id": row["phase"], "start": row["start_inclusive"], "end": row["end_exclusive"]}
            for row in phases
        ],
    }


def trace(views, labels):
    profiles = views["actor_profiles"]
    person_ids = {row["actor_id"] for row in profiles if row["entity_type"] == "person"}
    parents = defaultdict(set)
    for edge in views["organization_edges"]:
        if edge["relation"] == "contains":
            parents[edge["target"]].add(edge["source"])

    people = []
    for person in sorted(person_ids):
        memberships = set()
        for parent in parents[person]:
            if ":department:" in parent:
                memberships.add((parent, parent))
            elif ":team:" in parent:
                memberships.update(
                    (department, parent) for department in parents[parent]
                    if ":department:" in department
                )
        departments = {department for department, _ in memberships}
        teams = {team for _, team in memberships}
        people.append({
            "id": person,
            "name": labels.get(person) or person,
            "department": next(iter(departments)) if len(departments) == 1 else "",
            "team": next(iter(teams)) if len(departments) == len(teams) == 1 else "",
        })

    edges = [
        {"source": row["source"], "target": row["target"], "count": row["count"],
         "samples": row.get("sample_event_ids", [])}
        for row in views["network_edges"]
        if (row["relation"] == "mail_recipient" and row["source"] in person_ids
            and row["target"] in person_ids)
    ]

    daily = defaultdict(list)
    for cell in views["activity"]["daily"]["activity_cells"]:
        if cell["count"]:
            daily[cell["actor_id"]].append([
                cell["bucket"], *[cell["type_counts"].get(action, 0) for action in AGENT_ACTIONS]
            ])

    agents = [
        {"id": row["actor_id"], "name": labels.get(row["actor_id"]) or row["actor_id"],
         "total": row["event_count"], "daily": daily[row["actor_id"]]}
        for row in profiles if row["entity_type"] == "agent"
    ]
    return {"people": people, "edges": edges, "agents": agents}


def reproduce(views):
    calls = Counter(row["run_id"] for row in views["model_calls"])
    runs = {}
    for row in views["runs"]:
        counts = row.get("type_counts")
        runs[row["run_id"]] = {
            "id": row["run_id"], "model": row["model"], "fixture": row["fixture"],
            "scenario": row["scenario"],
            "metrics": [
                row.get("duration_seconds"), row.get("event_count"), calls[row["run_id"]],
                counts.get("file_write", 0) if counts is not None else None,
                counts.get("review_decision", 0) if counts is not None else None,
                row.get("duplicate_handoff_count"),
            ],
        }
    pairs = []
    for row in views["matched_comparisons"]:
        current = runs[row["run_id"]]
        normal = runs[row["normal_run_id"]]
        if (
            (current["model"], current["fixture"]) == (normal["model"], normal["fixture"])
            and normal["scenario"] == "normal" and current["scenario"] != "normal"
        ):
            pairs.append({"current": current["id"], "normal": normal["id"]})
    return {"runs": list(runs.values()), "pairs": pairs}


@router.get("/{chapter}")
def chapter_data(chapter: Literal["discover", "trace", "reproduce"]):
    dataset = {"discover": "MC1", "trace": "MC2", "reproduce": "CUSTOM"}[chapter]
    with get_conn() as conn:
        try:
            entry = require_dataset(conn, dataset)
        except KeyError:
            raise HTTPException(404, f"尚未导入 {dataset} 数据") from None
        bundle = artifacts.load_bundle(dataset, entry["data_version"])
        if bundle.status != "ok" or not bundle.views:
            raise HTTPException(503, bundle.detail)
        if chapter == "discover":
            return discover(bundle.views)
        if chapter == "reproduce":
            return reproduce(bundle.views)
        labels = dict(conn.execute(
            "SELECT entity_id, label FROM entities WHERE dataset_id=? AND entity_type IN ('person','agent')",
            (dataset,),
        ).fetchall())
        return trace(bundle.views, labels)
