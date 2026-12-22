"""Evidence-backed projection for the MC2 SwiftWren case."""
from __future__ import annotations

import json

ANCHOR = "MC2:event:373902"
MINUTE = 60_000_000
DAY = 24 * 60 * MINUTE

EVENT = """
SELECT e.*, a.label AS actor_label, raw.raw_json AS original
FROM events e
LEFT JOIN entities a ON a.dataset_id=e.dataset_id AND a.entity_id=e.actor_id
LEFT JOIN event_raw raw ON raw.dataset_id=e.dataset_id AND raw.event_id=e.event_id
"""
OPERATIONS = {"create_file": "create", "read_file": "read", "delete_file": "delete"}


def _links(conn, event_id):
    return {r["relation"]: r["dst_id"] for r in conn.execute(
        """SELECT relation,dst_id FROM relations
           WHERE dataset_id='MC2' AND event_id=? AND derivation='source:relationships'
           ORDER BY relation,dst_id""", (event_id,))}


def _evidence(row, links, file_id):
    return {
        "eventId": row["event_id"], "recordId": row["source_record_id"],
        "dataset": "MC2", "timestamp": row["timestamp_raw"], "timeUs": row["time_sort_us"],
        "sourceFile": row["source_file"], "pointer": row["source_json_pointer"],
        "actorId": row["actor_id"], "actor": row["actor_label"] or row["actor_id"],
        "eventType": row["event_type"], "fileId": file_id, "relations": links,
        "raw": json.loads(row["original"] or "{}"),
    }


def collect(conn, anchor=ANCHOR):
    if anchor != ANCHOR:
        raise KeyError(anchor)
    seed = conn.execute(EVENT + " WHERE e.dataset_id='MC2' AND e.event_id=?", (anchor,)).fetchone()
    if seed is None or seed["event_type"] != "saidit_post":
        raise KeyError(anchor)
    links = _links(conn, anchor)
    source = links.get("post_content_source")
    if not source:
        raise KeyError(anchor)

    t0 = seed["time_sort_us"]
    requests = conn.execute(EVENT + """
      JOIN relations r ON r.dataset_id=e.dataset_id AND r.event_id=e.event_id
      WHERE e.dataset_id='MC2' AND r.relation='queue_target_agent'
        AND r.derivation='source:relationships' AND r.dst_id=?
        AND e.event_type='queue_subordinate_task' AND e.time_sort_us BETWEEN ? AND ?
      ORDER BY e.time_sort_us DESC,e.event_id LIMIT 8
    """, (seed["actor_id"], t0 - 10_000_000, t0)).fetchall()
    queue = side = queue_links = None
    for candidate in requests:
        q = _links(conn, candidate["event_id"])
        details = json.loads(candidate["details_json"] or "{}")
        if q.get("queued_file_path") and q["queued_file_path"] != source and details.get("task") == "read_file":
            queue, side, queue_links = candidate, q["queued_file_path"], q
            break

    nodes, edges, evidence = {}, [], {}

    def record(row, event_links, object_id):
        event_id = row["event_id"]
        evidence[event_id] = _evidence(row, event_links, object_id)
        return event_id

    def node(key, kind, label, lane, event_id, hop, *, entity=None, slot=None):
        if key not in nodes:
            nodes[key] = {
                "id": key, "kind": kind, "label": label, "lane": lane,
                "entityKey": entity or key, "evidenceIds": [], "hop": hop,
                "slot": slot, "timeUs": evidence[event_id]["timeUs"],
            }
        refs = nodes[key]["evidenceIds"]
        if event_id not in refs:
            refs.append(event_id)

    def edge(start, end, relation, event_id, field):
        edges.append({
            "edgeId": f"{start}|{relation}|{end}", "source": start, "target": end,
            "relation": relation, "evidenceLevel": "explicit",
            "evidenceRefs": [{"eventId": event_id, "field": field}],
            "timestamp": evidence[event_id]["timestamp"],
        })

    def actor(row, to, lane, event_id, hop, slot):
        key = row["actor_id"]
        if key:
            occurrence = key + "@" + event_id
            node(occurrence, "agent", row["actor_label"] or key, lane, event_id, hop, entity=key, slot=slot)
            edge(occurrence, to, "actor", event_id, "actor_id / raw.parties")

    def file_node(key, lane, event_id):
        node(key, "file", key.split(":", 2)[-1], lane, event_id, 1, slot=2)

    event_id = record(seed, links, source)
    node(anchor, "public", "#" + str(seed["source_record_id"]), "source", event_id, 0, slot=3)
    file_node(source, "source", event_id)
    edge(source, anchor, "cite", event_id, "raw.details.content_source / relationships.post_content_source")
    actor(seed, anchor, "source", event_id, 1, 2)
    if platform := links.get("system_party"):
        node(platform, "channel", "SaidIt · " + json.loads(seed["details_json"]).get("forum", "general"), "source", event_id, 1, slot=4)
        edge(anchor, platform, "publish", event_id, "raw.parties / relationships.system_party")

    if queue and side and queue_links:
        qid = record(queue, queue_links, side)
        node(qid, "event", "排队读取", "context", qid, 2, slot=1)
        file_node(side, "context", qid)
        actor(queue, qid, "context", qid, 2, 0)
        edge(qid, side, "queue_file", qid, "raw.details.args.path / relationships.queued_file_path")
        target = queue_links["queue_target_agent"]
        target_id = target + "@target:" + qid
        label_row = conn.execute("SELECT label FROM entities WHERE dataset_id='MC2' AND entity_id=?", (target,)).fetchone()
        node(target_id, "agent", label_row["label"] if label_row and label_row["label"] else target,
             "context", qid, 2, entity=target, slot=2)
        edge(qid, target_id, "queue_target", qid, "raw.details.target_agent / relationships.queue_target_agent")

    for file_id, lane in ((source, "source"), (side, "context")):
        if file_id is None:
            continue
        records = conn.execute("""
          SELECT e.event_id FROM relations r JOIN events e ON e.dataset_id=r.dataset_id AND e.event_id=r.event_id
          WHERE r.dataset_id='MC2' AND r.dst_id=? AND r.relation='file_path'
            AND r.derivation='source:relationships' AND e.time_sort_us BETWEEN ? AND ?
            AND e.event_type IN ('create_file','read_file','delete_file')
          ORDER BY e.time_sort_us DESC,e.event_id LIMIT 12
        """, (file_id, t0 - 14 * DAY, t0 + MINUTE)).fetchall()
        for item in reversed(records):
            row = conn.execute(EVENT + " WHERE e.dataset_id='MC2' AND e.event_id=?", (item["event_id"],)).fetchone()
            event_links = _links(conn, row["event_id"])
            aid = record(row, event_links, file_id)
            verb = OPERATIONS[row["event_type"]]
            historical = abs(row["time_sort_us"] - t0) > MINUTE
            label = {"create": "创建文件", "read": "读取文件", "delete": "删除文件"}[verb]
            slot = 1 if verb == "create" else 3
            node(aid, "event", label, lane, aid, 3 if historical else 2, slot=slot)
            file_node(file_id, lane, aid)
            start, end = (aid, file_id) if verb == "create" else (file_id, aid)
            edge(start, end, verb, aid, "raw.details.target / relationships.file_path")
            if verb == "create":
                actor(row, aid, lane, aid, 3, 0)

    return {
        "dataset": "MC2", "anchorId": anchor, "sourceFileId": source, "relatedFileId": side,
        "nodes": list(nodes.values()), "edges": edges,
        "events": sorted(evidence.values(), key=lambda item: (item["timeUs"], item["eventId"])),
        "windows": {"nearby": [t0 - MINUTE, t0 + MINUTE], "history": [t0 - 14 * DAY, t0 + MINUTE]},
    }
