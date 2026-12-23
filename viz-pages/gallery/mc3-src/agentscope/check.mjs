import p from "../../../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import fs from "node:fs";
const b = await p.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
import assert from "node:assert/strict";
const page = await b.newPage(),
  errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.stack.slice(0, 360));
});
const wait = () => new Promise((r) => setTimeout(r, 280));
try {
  await page.setOfflineMode(true);
  for (const width of process.env.Q ? [1440] : [1440, 1920]) {
    await page.setViewport({
      width,
      height: width === 1440 ? 900 : 1080,
      deviceScaleFactor: process.env.Q ? 0.67 : 1,
    });
    await page.goto(
      new URL("../../../../MC3-Submission/AgentScope.html", import.meta.url)
        .href,
    );
    await wait();
    console.log(
      await page.evaluate(() =>
        [...document.querySelectorAll("article>svg")].map((x) => [
          x.id,
          x.querySelectorAll("path").length,
        ]),
      ),
    );
    await page.screenshot({
      path: process.env.Q
        ? "/private/tmp/quick.png"
        : "figures/" + width + ".png",
      fullPage: true,
    });
  }

  if (process.env.Q) {
    await page
      .locator("#divergence")
      .map((el) => el.id)
      .wait();
    await page.screenshot({
      path: "/private/tmp/detail.png",
      clip: { x: 0, y: 1340, width: 1440, height: 1600 },
    });
  }
  for (let g = 0; g < 8; g++) {
    await page.select("#group", String(g));
    for (const index of [0, 1, 2, 3]) {
      await page.evaluate(
        (i) => document.querySelector("#cases").children[i].click(),
        index,
      );
      const mismatch = await page.evaluate(() => {
        const { expected, count } = document.querySelector("#braid").dataset;
        return expected !== count ? [expected, count] : null;
      });
      assert.equal(mismatch, null);
    }
  }
  await page.click("#reset");
  await page.click("#storyMode");
  await page.click("#storyMode");
  await page.click("#compare");
  await page.click("#mode");
  await page.select("#relation", "1");
  await page.select("#role", "3");
  await page.select("#direction", "Downstream");
  await page.select("#certainty", "Logged only");
  await page.select("#gate", "Check both at attempt");
  await page.click("#simulation");
  await page.click("#simulation");
  await page.$eval("#words",n=>n.scrollIntoView({block:"center"}));await page.click("#words");await page.waitForSelector("dialog[open]");
  await page.click("dialog button");
  await page.click("#appearance");
  assert.equal(await page.$eval("body", b => b.classList.contains("night")), true);
  await page.click("#appearance");
  await page.select("#unit", "Characters");
  await page.select("#fragments", "Matches");
  assert.ok(await page.$("g[data-token]"));
  await page.select("#unit", "Words");
  await page.select("#fragments", "All tokens");
  await page.click("#figure");
  await page.click("#figure");
  await page.click("#reset");
  await wait();
  const box = await (await page.$("#timeline")).boundingBox();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + 30, { steps: 5 });
  await page.mouse.up();
  console.log("Brush", await page.$eval("#range", (x) => x.textContent));
  await page.click("#clear");
  await page.evaluate(() => {
    window.files = [];
    HTMLAnchorElement.prototype.click = async function () {
      const b = await (await fetch(this.href)).blob();
      const file = await new Promise((ok) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result);
        reader.readAsDataURL(b);
      });
      window.files.push([this.download, file.split(",")[1]]);
    };
    document.querySelectorAll(".export").forEach((n) => n.click());
  });
  await page.waitForFunction(() => window.files.length === 14, {
    timeout: 5000,
  });
  for (const [name, file] of await page.evaluate(() => window.files))
    fs.writeFileSync("figures/" + name, Buffer.from(file, "base64"));
  assert.deepEqual(errors, []);
  console.log("All runs, controls and exports passed");
} finally {
  await b.close();
}
