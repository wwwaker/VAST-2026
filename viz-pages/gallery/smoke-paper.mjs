import p from "../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import assert from "node:assert/strict";
const b = await p.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
import fs from "node:fs";
try {
  const page = await b.newPage();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 0.58 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:8094/?chart=lineage&case=MC1&q=2");
  if (process.env.INVENTORY)
    await Promise.all([page.waitForNavigation(), page.click("#paper")]);
  else assert.equal(await page.$eval("html", (n) => n.lang), "en");
  if (!process.env.INVENTORY) {
    await page.click("#analysis");
    await wait(150);
    assert.match(await page.$eval("#report", (n) => n.innerText), /35 minutes/);
    await page.keyboard.press("Escape");
  }
  const links = await page.$$eval("#overview nav a", (a) =>
    a.map((n) => n.dataset.chart),
  );
  for (const k of links) {
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(k)) continue;
    await page.evaluate(
      (k) =>
        document.querySelector('#overview a[data-chart="' + k + '"]').click(),
      k,
    );
    const f = await (
      await page.waitForSelector("iframe:not([hidden])")
    ).contentFrame();
    await f.waitForSelector("body");
    await f.waitForFunction(
      () =>
        document.querySelector("svg,canvas") ||
        document
          .querySelector('[data-testid$="-reference"]')
          ?.shadowRoot?.querySelector("svg,canvas"),
    );
    if (["agent-heatmap", "public-signals", "intern-signals"].includes(k)) {
      await f.waitForSelector(".heatmap-grid .cell:not(:empty)", {visible:true});
      await f.waitForFunction(() => new Set([...document.querySelectorAll(".heatmap-grid .cell")]
        .map(n => getComputedStyle(n).backgroundColor)).size > 1);
    }
    if (k === "agent-replies") {
      await f.waitForSelector(".net-svg .net-node", {visible:true});
      await f.waitForSelector(".net-svg .edge-path");
    }
    await wait(650);
    if (!process.env.INVENTORY) {
      if (["silence", "oversight", "agent-replies"].includes(k)) {
        await f.waitForSelector(".net-node .n-icon", { visible: true });
        assert.ok(await f.evaluate(() => [...document.querySelectorAll(".net-node")].every(node => {
          const disk = node.querySelector(".n-circle");
          return !node.querySelector(".n-ring, .n-glow, .n-inner, .n-icon-bg, .n-silent-ring") &&
            disk.getAttribute("fill") === "#ffffff" &&
            getComputedStyle(disk).fill === "rgb(255, 255, 255)";
        })), k);
      }
      const surfaces = await f.evaluate(() => {
        const root =
          document.querySelector('[data-testid$="-reference"]')?.shadowRoot ||
          document;
        return [
          ...root.querySelectorAll(
            ".net-svg,.alluvial-svg,.alluvial-shell,.ex-plot-scroll,#graph",
          ),
        ].map((el) => getComputedStyle(el).backgroundColor);
      });
      for (const color of surfaces)
        assert.equal(color, "rgb(255, 255, 255)", k);
    }
    const zh = await f.evaluate(() => {
      let words = [];
      function walk(n) {
        if (n.nodeType === 3 && /[\u4e00-\u9fff]/.test(n.data))
          words.push(n.data.trim());
        if (["SCRIPT", "STYLE", "PRE", "TITLE", "title"].includes(n.tagName))
          return;
        if (n.shadowRoot) walk(n.shadowRoot);
        for (const c of n.childNodes) walk(c);
      }
      walk(document.body);
      return [...new Set(words)];
    });
    console.log(k, zh.length);
    if (!process.env.INVENTORY) assert.equal(zh.length, 0, k);
    if (process.env.INVENTORY || process.env.SHOTS)
      fs.writeFileSync(
        "/private/tmp/" +
          (process.env.INVENTORY ? "orig-" : "en-") +
          k +
          ".json",
        JSON.stringify(zh),
      );
    if (process.env.SHOTS)
      await page.screenshot({ path: "/private/tmp/paper-" + k + ".png" });
  }
  if (!process.env.INVENTORY) {
    const solo = await b.newPage();
    await solo.goto(await page.$eval("#standalone", (a) => a.href));
    await solo.waitForSelector("body.reading iframe");
    assert.equal(await solo.$eval("html", (n) => n.lang), "en");
    await solo.close();
    await Promise.all([page.waitForNavigation(), page.click("#paper")]);
    await wait(700);
    assert.equal(await page.$eval("html", (n) => n.lang), "zh-CN");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
