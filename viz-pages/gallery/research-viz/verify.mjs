import assert from "node:assert/strict";
import fs from "node:fs";
import { flag, replay, stages } from "../lab/recurrence/analysis.mjs";
const { total, rows } = JSON.parse(
  fs.readFileSync("../lab/recurrence/data.json"),
);
const sample = rows.filter((r) => r.suspect);
for (const r of rows) {
  assert.deepEqual(
    stages(r, false).flatMap((d) => d.label),
    r.events,
  );
  assert.equal(stages(r, true).length, r.events.length);
}
assert.ok(sample.some((r) => r.dispatch > 1));
assert.ok(
  sample.some((r) => !r.events.some((e) => e.short_name === "create_file")),
);
assert.equal(replay([], true).load, 0);
assert.equal(replay(rows, false).load, 0);
// Counterfactual labels only. Never modify or append to the historical records.
const file = rows.find((r) => flag(r.post));
const text = rows.find((r) => !r.post.details.content_source);
assert.equal(replay([{ ...file, suspect: false }], true).fp, 1);
assert.equal(replay([{ ...text, suspect: true }], true).miss, 1);
console.log(total, replay(rows, true));
