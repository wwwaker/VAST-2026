import p from "../../../frontend/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
import fs from "node:fs";
const b = await p.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await b.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  page.on("pageerror", (e) => console.log(e.message.slice(0, 150)));
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    const u = new URL(r.url());
    let file = decodeURIComponent(u.pathname.slice(1));
    if (u.host === "d3js.org") file = "node_modules/d3/build/d3.min.js";
    else if (u.host !== "demo.local") return r.abort();
    if (file.endsWith("upsetjs.umd.development.js"))
      file = "node_modules/@upsetjs/bundle/dist/upsetjs.umd.development.js";
    if (!fs.existsSync(file) || file.includes("..")) return r.abort();
    return r.respond({
      contentType:
        {
          js: "application/javascript",
          json: "application/json",
          css: "text/css",
          html: "text/html",
        }[file.split(".").pop()] || "application/octet-stream",
      body: fs.readFileSync(file),
    });
  });
  for (const [file, selector, name] of [
    [
      "sequence-braiding/index.html",
      "#braids-container1 .seqpath",
      "01_sequence_braiding_original_demo",
    ],
    [
      "upsetjs/packages/bundle/example/test.html",
      "svg rect",
      "02_upset_original_demo",
    ],
  ]) {
    await page.goto("http://demo.local/" + file);
    await page.waitForSelector(selector, { timeout: 6000 });
    await new Promise((r) => setTimeout(r, 1200));
    await page.$eval(selector, (e) =>
      e.closest("svg").scrollIntoView({ block: "center" }),
    );
    console.log(name, await page.$$eval(selector, (a) => a.length));
    await page.screenshot({ path: "screenshots/" + name + ".png" });
  }
} finally {
  await b.close();
}
