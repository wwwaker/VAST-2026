import p from "../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import assert from "node:assert/strict";
const b = await p.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await b.newPage();
  await page.setViewport({ width: 1440, height: 860 });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().endsWith("favicon.ico"))
      errors.push(r.url());
  });
  await page.goto("http://127.0.0.1:" + (process.argv[2] || 8094) + "/");
  const links = await page.$$eval("nav a", (els) =>
    els.map((a) => a.dataset.chart),
  );
  assert.equal(links.length, 14);
  for (const k of links) {
    await page.click('nav [data-chart="' + k + '"]');
    const f = await (await page.$("iframe:not([hidden])")).contentFrame();
    await f.waitForFunction(() => {
      const root =
        document.querySelector('[data-testid$="-reference"]')?.shadowRoot ||
        document;
      return !!root.querySelector("svg,canvas");
    });
    await new Promise((r) => setTimeout(r, 350));
    console.log("Rendered", k);
    if (links.indexOf(k) < 8) continue;

    if (k === "plumes") {
      await f.click('[data-agent="0"]');
      assert.match(
        await f.$eval('[data-panel="0"]', (el) => el.innerHTML),
        /Zoey/,
      );
    }
    if (k === "river") {
      assert.equal((await f.$$("[data-msg]")).length, 912);
      await f.click("[data-role]");
      await f.click("[data-role]");
      await f.click('[data-msg="39"]');
      await f.waitForSelector("aside:not([hidden])");
    }
    if (k === "week") {
      await f.focus("input");
      await page.keyboard.press("End");
      assert.match(
        await f.$eval("[data-field=time]", (n) => n.textContent),
        /23:00/,
      );
    }
    if (k === "terrain") {
      await f.click(".tools button:nth-child(2)");
      await f.waitForSelector("#cursor");
      await f.click(".tools button:nth-child(3)");
      await f.click(".tools button:first-child");
    }
    if (k === "rings") {
      await f.click("[data-node]");
      await f.waitForSelector("aside:not([hidden])");
      assert.ok((await f.$$(".dim")).length);
    }
    if (k === "rain") {
      const old = await f.$("select");
      await f.select("select", "2");
      await f.waitForFunction((el) => !el.isConnected, {}, old);
      await f.waitForFunction(
        () =>
          document.querySelector("select").value === "2" &&
          document.querySelector("svg text:nth-of-type(1)"),
      );
      await new Promise((r) => setTimeout(r, 350));
      console.log(await f.$eval("select", (s) => s.value));
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
