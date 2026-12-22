import fs from "node:fs";
import assert from "node:assert/strict";
import {prepare} from "./model.js";
const read=p=>fs.readFileSync(new URL("../../../data/process/"+p,import.meta.url),"utf8");
const data=JSON.parse(read("views/custom/views.json")).runs;
const events=read("custom_dataset/events.jsonl").trim().split("\n").map(e=>JSON.parse(e));
data.forEach(x=>x.events=events.filter(e=>e.run_id===x.run_id).sort((a,b)=>a.timestamp.localeCompare(b.timestamp)));
const {runs,groups}=prepare(data);
for(const [i,r] of runs.entries()){
 assert.equal(r.id,i);
 assert.equal(r.base.group,r.group);
 assert.equal(r.base.kind,0);
 assert.equal(r.read.event_id,r.attempt.d.read_event_id);
 // A denied publication references the attempt directly through its parent.
 assert.equal(r.result.d.attempt_event_id??r.result.parent_event_id,r.attempt.event_id);
 assert.ok(r.list.every(e=>e.a>=0));
}
assert.deepEqual([groups.length,runs.length,events.length,runs.filter(r=>r.success&&r.stale).length],[8,32,1103,5]);
console.log("Verified all MC3 groups, matched baselines, reads and publication links.");
