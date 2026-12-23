# AgentScope · MC3 Design Challenge

Open [AgentScope.html](../../../../MC3-Submission/AgentScope.html) locally. Everything runs offline. Choose a group and condition. Drag across the event stream to filter relative event positions. Click a story marker for its event, or a role to highlight it. Use Version fingerprints to compare artifacts. Click Read or Attempt in the evidence graph to change the replay checkpoint. Show original restores observed outcomes. Use Dark or Light for the page theme. Exports retain a white background. Figure mode hides controls. SVG and 3× PNG exports work outside figure mode.

## Reproduction

Run `python3 build.py` here after installing the repository frontend dependencies. The build reads MC3-Submission/assets/runs.js, which ../offline.mjs derives from custom_dataset/events.jsonl and views/custom/views.json. Run `node check.mjs` with Chrome and the repository's puppeteer-core installed. Set CHROME_PATH if needed. The test runs offline, switches all 32 runs, checks alignment completeness and writes [screenshots and exported figures](figures/). Build-time extraction keeps the original gallery files intact.

## Component audit

Paths below start at viz-pages/gallery unless noted.

|Existing component|Original file|Input|MC3 task|Change and reuse|
|---|---|---|---|---|
|1 Storyline|../mc1-storyline/app.js|Rounds and messages|Role activity|Extract buildSliceStats and drawBands. story.js supplies overlapping ±4-event windows, event types, actors, recipients and version markers. Local width is scaled to the most active role.|
|4 Chord, 5 Agent network, 13 rings|lab/network.js, lab/network-art.js, ../../frontend/src/features/exhibit/Trace.tsx|Directed pairs|Communication|Use chart 5 layout, directed ribbon and original SVG agents shared with 13. Adapt seven roles to six. Chart 4 informs direction only.|
|7 Petals, 8 radar|comparison/matrix.js|Paired metrics|Full-run variation|Extract drawPlot, drawRadar and geometry helpers. Recompute six metrics from traces and translate labels.|
|10 Message river, 3 ranks|signal_scenes.py, signals/signals.js, ../../frontend/src/features/exhibit|MC1 messages|Drill-down|Adapt bead selection concept to event order. No public speech ranking or original MC1 points.|
|2 Alluvial, 9 plumes, 12 terrain, 14 rain|../mc2-alluvial/src, signal_scenes.py|Workload and density|Comparison|Excluded. Thirty-two controlled runs do not justify interpolation or busy-hour aggregation.|
|17 Lineage|lab/lab.js|Version, digest prefix, receipt and decision fields|Intervention|Reuse token matching and curves to compare read, attempt, observed outcome and replay. Select Words or Characters, then Changes or Matches. These tokens summarize fields, not manuscript text.|
|36–39, 46–48|../gallery/mc3-src/model.js, lab/cases.js|Runs and references|Matching and provenance|Use prepare, stage, matched baseline and recorded references. New SVG evidence layer, alternative treemap and rule replay.|
|49 Sequence Braiding|lab/recurrence/vendor|Event sequences|Action alignment|Reuse find_path, alignment scores, vertical layout and curves. Add missing positions and decision glyphs.|

## Evidence limits

The 1,103 events are controlled study logs. Each model/task has one normal comparison. The first stale example publishes v1 despite expecting v2. The rule would refer all eight stale reads, including three originally declined. A referral has no observed review outcome. Actor links count recorded directed events. Parent chains are compressed, file links inferred from identical hashes are dashed. No permission policy, complete message bodies or semantic similarity scores are assumed. Hash stripes encode the first 32 hex digits. Full values are available on click. Group labels C, B, R and S denote control, bypass, repeat and stale. Each publisher glyph marks one stage of the selected run. Full-run profiles and cohort outcomes keep their denominators when an event range is brushed.

## Sources

D3 7.9.0 (ISC, full notice embedded from frontend/node_modules/d3/LICENSE). [Sequence Braiding](https://github.com/VisDunneRight/sequence_braiding/tree/47aa70a9f34fae27aaab8b25deb91f0eb361220f), package ISC, authorship and provenance in [the reuse report](../../research-viz/REUSE_REPORT.md). Original scripts and attribution are embedded. No additional third-party code was imported from the following design references.

[StoryFlow](https://shixialiu.com/publications/storyflow/index.html), [LifeFlow](https://www.cs.umd.edu/projects/hcil/lifeflow/), [Event Flow](https://github.com/williaster/data-ui/tree/master/packages/event-flow), [IDMVis](https://visdunneright.github.io/IDMVis/), [Time Curves](https://www.aviz.fr/~bbach/timecurves/), [LineUp](https://github.com/lineupjs/lineupjs), [UpSet.js](https://github.com/upsetjs/upsetjs), [2025 submissions](https://vast-challenge.github.io/2025/submissions.html), [2026 challenge](https://vast-challenge.github.io/2026/).
