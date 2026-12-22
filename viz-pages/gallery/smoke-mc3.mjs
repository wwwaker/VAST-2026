import p from "../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import assert from "node:assert/strict";
const b = await p.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const url = "http://127.0.0.1:" + (process.argv[2] || 8094);
const errors = [];
try {
  const page = await b.newPage();
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.setViewport({ width: 1440, height: 920, deviceScaleFactor: 0.62 });
  const keys = ["crew", "path-diff", "run-map", "version-trace"];
  const selectors = [
    ".react-flow__node",
    ".DiffNode",
    ".heat canvas",
    ".elk [role=button]",
  ];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const [i, k] of keys.entries()) {
    await page.goto(url + "/?chart=" + k);
    const frame = await (
      await page.waitForSelector("iframe:not([hidden])")
    ).contentFrame();
    await frame
      .waitForSelector(selectors[i], { timeout: 4500, visible: true })
      .catch(async (e) => {
        console.log(
          e.message,
          await frame.$eval("body", (x) => x.innerText.slice(0, 150)),
        );
        errors.push(k);
      });
    await sleep(600);
    console.log(k, await frame.$$eval(selectors[i], (els) => els.length));
    if (k === "version-trace") {
      assert.equal(
        await frame.$eval(
          ".actions .ant-segmented-item-selected",
          (el) => el.innerText,
        ),
        "横向",
      );
    }
    if (process.env.SCREENSHOT_DIR)
      await page.screenshot({
        path: process.env.SCREENSHOT_DIR + "/mc3-" + k + ".png",
      });
    if (i === 0) {
      const fit = await frame.$$eval(".react-flow__node", (els) =>
        els.every((e) => {
          const b = e.getBoundingClientRect();
          return (
            b.left >= 0 &&
            b.right <= innerWidth &&
            b.top >= 0 &&
            b.bottom <= innerHeight
          );
        }),
      );
      if (!fit) errors.push("Nodes outside viewport");
    }
    if (i !== 2) {
      const node = i === 1 ? ".DiffNode.is-removed" : selectors[i];
      await frame.click(node);
      await frame.waitForSelector(".ant-drawer-open pre", { timeout: 3000 });
      assert.match(await frame.$eval("pre", (e) => e.innerText), /event_id/);
      await sleep(380);
      await frame.click(".ant-drawer-close");
    }
    if (i === 2) {
      const c = await frame.$(".heat canvas");
      const rect = await c.boundingBox();
      await page.mouse.click(rect.x + 190, rect.y + 46);
      await frame.waitForSelector(".ant-drawer-open pre", { timeout: 3000 });
      await sleep(380);
      await frame.click(".ant-drawer-close");
      await sleep(400);
      for (const n of [0, 1, 3, 2]) {
        await frame.click(
          "footer .ant-space-item:nth-child(" + (n + 1) + ") button",
        );
        await frame.waitForSelector(
          'main[data-view="' + keys[n] + '"] ' + selectors[n],
          { timeout: 5000 },
        );
        assert.equal(new URL(page.url()).searchParams.get("chart"), keys[n]);
        assert.equal(
          await frame.$eval(
            "header .ant-segmented-item-selected",
            (e) => e.innerText,
          ),
          "正常",
        );
      }
    }
  }
  await page.setViewport({ width: 640, height: 920, deviceScaleFactor: 0.62 });
  await page.goto(url + "/?chart=version-trace");
  const narrowFrame = await (
    await page.waitForSelector("iframe:not([hidden])")
  ).contentFrame();
  await narrowFrame.waitForSelector(".elk [role=button]", { visible: true });
  assert.equal(
    await narrowFrame.$eval(
      ".actions .ant-segmented-item-selected",
      (el) => el.innerText,
    ),
    "纵向",
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
