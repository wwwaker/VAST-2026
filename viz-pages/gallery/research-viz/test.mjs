import p from "../../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import fs from "node:fs";
const b = await p.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
import assert from "node:assert/strict";
const errors = [];
try {
  const page = await b.newPage();
  page.setDefaultTimeout(4500);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.stack.slice(0, 480));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.goto("http://127.0.0.1:8094/?chart=recurrence&case=MC2&q=3");
    const f = await (
      await page.waitForSelector("iframe:not([hidden])")
    ).contentFrame();
    await f.waitForSelector("#matrix g[data-cardinality]");
    await wait(450);
    const snap = async (name) => {
      await wait(240);
      await page.screenshot({ path: "screenshots/" + name + ".png" });
    };
    const count = () => f.$$eval(".seqpath", (a) => a.length);
    assert.equal(await count(), 3);
    console.log(
      width,
      await f.evaluate(() => [
        innerHeight,
        document.body.scrollHeight,
        ...["#matrix", "#scroll"].map((s) => {
          const n = document.querySelector(s);
          return [n.clientHeight, n.scrollHeight, n.clientWidth, n.scrollWidth];
        }),
      ]),
    );
    await snap(width === 1440 ? "08_q3_full_dashboard" : "dashboard-" + width);
    if (width !== 1440) continue;
    for (const [id, name] of [
      ["#sequences", "03_sequence_braiding_mc2"],
      ["#signatures", "04_upset_mc2"],
    ]) {
      await (
        await f.$(id)
      ).screenshot({ path: "screenshots/" + name + ".png" });
    }
    await snap("05_intervention_before");
    await f.click("#after");
    await snap("06_intervention_after");
    assert.match(await f.$eval("#stats", (n) => n.innerText), /100%/);
    const set = '#matrix g[data-cardinality="2"] rect';
    await f.hover(set);
    await wait(160);
    console.log("hover", await f.$eval("#numbers", (n) => n.innerText));
    await f.click(set);
    await wait(250);
    assert.equal(await count(), 2);
    await snap("07_linked_selection");
    await f.click("#reset");
    await f.click("#detail");
    await wait(480);
    const raw = JSON.parse(fs.readFileSync("../lab/recurrence/data.json"));
    assert.equal(
      await f.$$eval(
        ".seqnode",
        (a) => a.filter((e) => e.style.display !== "none").length,
      ),
      raw.rows
        .filter((r) => r.suspect)
        .reduce((n, r) => n + r.events.length, 0),
    );
    await f.click("#detail");
    await wait(160);
    await f.click(".seqnode[data-id]");
    await f.waitForSelector("dialog[open] pre");
    await f.click("#close");
    await f.select("#scope", "仅对照");
    await wait(240);
    assert.equal(await count(), 3);
    await f.click("#reset");
    await f.click("nav button i");
    await f.click("nav button i");
    assert.equal(await count(), 1);
    await f.click("#reset");
    await f.$eval("#start", (e) => {
      e.value = "2050-01-01";
      e.dispatchEvent(new Event("change"));
    });
    assert.equal(await count(), 0);
    await f.click("#reset");
    await wait(240);
    await f.select("#add", String(raw.rows.find((r) => !r.suspect).post.id));
    await wait(200);
    assert.equal(await count(), 4);
    await f.select("#filter", "共同阶段");
    await f.select("#filter", "差异阶段");
  }
  assert.deepEqual(errors, []);
  console.log("passed");
} finally {
  await b.close();
}
