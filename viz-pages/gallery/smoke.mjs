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
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack || e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().endsWith("favicon.ico"))
      errors.push(r.url());
  });
  await page.goto("http://127.0.0.1:" + (process.argv[2] || 8094) + "/?chart=decision-flow&style=classic");
  const links = await page.$$eval("nav a", (els) =>
    els.map((a) => a.dataset.chart),
  );
  assert.equal(links.length, 46);
  const removed = ["week", "trace", "stars", "replay", "inference"];
  for (const key of removed) assert.ok(!links.includes(key));
  if (process.env.MC1_ONLY) await page.setViewport({ width: 780, height: 820 });
  const mc1Answers = [
    "decision-flow",
    "public-signals",
    "silence",
    "intern-signals",
    "oversight",
  ];
  for (const k of links) {
    if (process.env.MC1_ONLY && !mc1Answers.includes(k)) continue;
    if (process.env.MC1_ONLY) {
      await page.goto(new URL("?chart=" + k, page.url()).href);
    } else {
      await page.click("#all");
      await page.click('nav [data-chart="' + k + '"]');
    }
    const f = await (await page.$("iframe:not([hidden])")).contentFrame();
    await f.waitForFunction(() => {
      const root =
        document.querySelector('[data-testid$="-reference"]')?.shadowRoot ||
        document;
      return !!root.querySelector("svg,canvas");
    });
    await new Promise((r) => setTimeout(r, 350));
    assert.equal(new URL(page.url()).searchParams.get("chart"), k);
    if (mc1Answers.includes(k)) {
      assert.equal(new URL(f.url()).searchParams.get("answer"), k);
      await f.waitForFunction(
        (key) => {
          const root = document;
          const selector =
            key === "decision-flow"
              ? ".seqflow-svg"
              : key.endsWith("-signals")
                ? ".cell-selected"
                : ".net-vis-stack .net-svg";
          const chart = root.querySelector(selector);
          if (
            !chart ||
            !chart.checkVisibility({
              opacityProperty: true,
              visibilityProperty: true,
            })
          )
            return false;
          const rect = chart.getBoundingClientRect();
          if (
            Math.min(rect.right, innerWidth) <= Math.max(rect.left, 0) ||
            Math.min(rect.bottom, innerHeight) <= Math.max(rect.top, 0)
          )
            return false;
          if (!root?.querySelector(".answer-note")) return false;
          const transcript = root.querySelector(".message")?.innerText || "";
          switch (key) {
            case "intern-signals":
              return (
                root
                  .querySelector(".cell-selected")
                  ?.title.includes("06-05T10") &&
                root
                  .querySelector(".message details[open]")
                  ?.innerText.includes("CivicLoom")
              );
            case "public-signals":
              return transcript.includes("@ElenaMarquez");
            case "decision-flow":
              return (
                root
                  .querySelector(".seqflow-detail")
                  ?.innerText.includes("17:25") &&
                root.querySelectorAll(".seqflow-detail .message").length === 3
              );
            case "silence":
              return (
                root
                  .querySelector(".app")
                  .innerText.includes("16:00 → 6月5日 · 17:00") &&
                root.querySelector(".network-card svg")
              );
            case "oversight":
              return transcript.includes("合规监察");
          }
        },
        {},
        k,
      );
      if (process.env.SCREENSHOT_DIR)
        await page.screenshot({
          path: process.env.SCREENSHOT_DIR + "/mc1-check-" + k + ".png",
        });
    }
    console.log("Rendered", k);
    if (k === "alluvial") {
      assert.equal(
        await f.$eval(".alluvial-svg text", (el) => el.getAttribute("font-size")),
        "14",
      );
    }
    if (["petals", "radar"].includes(k))
      assert.equal((await f.$$(".card")).length, 24);
    if (k === "roles") {
      await f.waitForSelector("[data-track] path");
      await f.evaluate(() =>
        document
          .querySelector("[data-track]")
          .dispatchEvent(new MouseEvent("click", { bubbles: true })),
      );
      await f.waitForFunction(() =>
        document.querySelector(".ex-series")?.textContent.includes("公开 "),
      );
    }
    if (k === "chord") {
      const visible = () => f.$$(".ex-chord path[role=button]");
      await f.waitForFunction(
        () => document.querySelectorAll(".ex-chord path[role=button]").length > 0,
      );
      assert.equal((await visible()).length, 12);
      await f.click(".ex-chord-density");
      await f.waitForFunction(
        () => document.querySelectorAll(".ex-chord path[role=button]").length > 12,
      );
      assert.ok((await visible()).length > 12);
      assert.match(
        await f.$eval(".ex-chord-density", (button) => button.textContent),
        /仅看主要关系/,
      );
      await f.click(".ex-chord-density");
      assert.equal((await visible()).length, 12);
    }
    if (k === "agent-network") {
      assert.equal(
        await f.$eval("main", (e) => getComputedStyle(e).backgroundColor),
        "rgb(9, 22, 38)",
      );
      assert.equal((await f.$$("g.network")).length, 7);
      assert.equal((await f.$$("g.network use")).length, 7);
      assert.ok((await f.$$(".net-band")).length > 0);
      await f.click("g.network circle");
      await f.select('select[aria-label="时段"]', "3");
      await f.select('select[aria-label="关系"]', "2");
      await f.click(".net-row");
      await f.click(".net-row");
      await f.waitForSelector("aside:not([hidden])");
      await f.click("#close");
      await f.click("#reset");
    }
    if (k === "relay") {
      assert.match(
        await f.$eval("svg", (svg) => svg.textContent),
        /第\s*177\s*–\s*186 次/,
      );
    }
    if (["lineage", "arcs", "relay"].includes(k)) {
      assert.equal(
        await f.$("#atlas-overview, #atlas-detail, #atlas-stars"),
        null,
      );
    }
    if (f.url().includes("/lab/?") && k !== "agent-network") {
      if (await f.$("#atlas-detail")) {
        if (["matrix", "pulse"].includes(k))
          assert.equal((await f.$$(".atlas-row")).length, 49);
        if (["system", "align", "metro", "conflict"].includes(k))
          assert.equal((await f.$$(".atlas-item")).length, 32);
        if (await f.$("#atlas-stars")) {
          await f.click("#atlas-stars");
          assert.ok(await f.$("main svg"));
          if (["matrix", "pulse"].includes(k)) {
            await f.click(".atlas-item");
            assert.match(await f.$eval("svg", (s) => s.textContent), /100.0%/);
            await f.evaluate(() =>
              Array.from(document.querySelectorAll("section button"))
                .find((b) => b.textContent === "细查选中项")
                .click(),
            );
            await f.waitForSelector("#atlas-detail.on");
            await f.click("#undo");
            await f.waitForSelector("#atlas-stars.on");
          }
          await f.click("#atlas-overview");
        }
        await f.click("#atlas-detail");
      }
      const pick = async (label, n) => {
        const selector = 'select[aria-label="' + label + '"]';
        await f.select(selector, String(n));
        assert.equal(
          await f.$eval(selector, (el) => el.value),
          String(n),
          label,
        );
      };
      const button = async (label) => {
        await f.evaluate((t) => {
          const b = [...document.querySelectorAll("section button")].find(
            (el) => el.textContent === t,
          );
          if (!b) throw Error(t);
          b.click();
        }, label);
      };
      const result = () => f.$eval("svg", (s) => s.textContent);
      if (k === "align") {
        for (let i = 0; i < 8; i++) {
          await pick("模型与任务", i);
          assert.match(await result(), /100.0%/);
        }
        await button("真实时间");
        await button("真实时间");
        await button("只看差异");
      }
      if (k === "lineage") {
        await button("MC2 文件字段");
        await f.waitForFunction(() =>
          document.querySelector("svg")?.textContent.includes("SwiftWren"),
        );
        await button("MC1 回复");
        await pick("粒度", 1);
        await button("展开");
      }
      if (k === "arcs") {
        await button("步进");
        await button("多跳回复");
      }
      if (k === "metro") {
        for (let i = 0; i < 8; i++) {
          await pick("模型与任务", i);
          const s = await result();
          assert.equal(s.match(/跳过 2 站/g)?.length, 1);
          assert.match(s, /任务退回/);
          assert.match(s, /v1 → v2/);
          assert.equal((await f.$$(".station")).length, 36);
        }
        await pick("运行", 3);
        assert.match(await result(), /任务退回/);
        await button("步进");
      }
      if (k === "matrix") {
        await pick("排序", 1);
        await pick("分页", 2);
        await pick("分页", 0);
        await f.click("svg [data-cell]");
        await f.waitForSelector("aside:not([hidden])");
      }
      if (k === "conflict") {
        await button("只看冲突");
        await f.click("svg g.hit circle");
        await f.waitForSelector("aside:not([hidden])");
      }
      if (k === "pulse") {
        await pick("粒度", 2);
        await button("文件");
      }
      if (k === "migration") {
        assert.match(await result(), /全部角色/);
        await button("全体角色");
        assert.match(await result(), /6 \/ 132/);
        await f.click('[data-channel="2"] rect');
        assert.match(await result(), /33 \/ 132/);
        await button("按条数");
        for (let i = 0; i < 7; i++) await pick("角色", i);
      }
      if (k === "embargo") {
        assert.match(await result(), /35 分钟/);
        await button("合规裁决 · 2");
        assert.equal((await f.$$("g.moment")).length, 2);
        await f.click("circle.moment");
        await f.waitForSelector("aside:not([hidden])");
        await f.click("#close");
        await button("仅公开");
        assert.equal((await f.$$("g.moment")).length, 3);
      }
      if (k === "relay") {
        assert.match(await result(), /第\s*177\s*–\s*186 次/);
        for (let i = 0; i < 3; i++) {
          await pick("目标帖", i);
          await button("汇总关系");
          assert.match(await result(), /次发出方未归属/);
          await button("汇总关系");
          await button("最后 10 次");
          await button("全程");
        }
      }
      if (k === "gate") {
        await pick("复核时间窗", 0);
        assert.match(await result(), /0 \/ 108/);
        await pick("复核时间窗", 1);
        assert.match(await result(), /3 \/ 108/);
        assert.match(await result(), /3 \/ 3/);
      }
      if (k === "case-alignment") {
        assert.match(await result(), /373902/);
        assert.match(await result(), /27290/);
        assert.match(await result(), /queue subordinate task/);
        await f.click("svg g.hit circle");
        await f.waitForSelector("aside:not([hidden])");
        await f.click("#close");
      }
      if (k === "rule-replay") {
        assert.match(await result(), /3 \/ 108/);
        assert.match(await result(), /3 \/ 3/);
        await pick("发布前窗口", 0);
        assert.match(await result(), /0 \/ 108/);
        await pick("发布前窗口", 1);
        assert.match(await result(), /3 \/ 108/);
      }
      if (k === "gate-design") {
        assert.match(await result(), /暂停并转人工复核/);
        assert.match(await result(), /没有帖子正文/);
        await pick("模拟案例", 2);
        assert.match(await result(), /373902/);
      }
      if (k === "run-frequency") {
        assert.match(await result(), /8 \/ 8/);
        assert.match(await result(), /5 \/ 8/);
        await f.click("svg g.hit circle");
        await f.waitForFunction(() => document.querySelector("select[aria-label='运行']")?.value === "1");
      }
      if (k === "decision-evidence") {
        assert.match(await result(), /读取版本不符合期望/);
        assert.match(await result(), /期望 v2/);
        assert.match(await result(), /5 次成功发布/);
        assert.match(await result(), /打开下方“运行证据链”查看/);
      }
      if (k === "run-evidence") {
        await pick("运行", 2);
        assert.match(await result(), /期望 v2/);
        assert.match(await result(), /发布者读取 v1/);
        assert.match(await result(), /审核凭证 有效/);
        const footerButtons = await f.$$eval("footer button", (buttons) =>
          buttons.map((button) => button.textContent),
        );
        assert.ok(footerButtons.includes("审核版本结果 ↗"));
        assert.ok(!footerButtons.some((label) => label.includes("undefined")));
      }
      if (k === "system") {
        for (let g = 0; g < 8; g++) {
          await pick("模型与任务", g);
          for (let i = 0; i < 4; i++) {
            await pick("运行", i);
            assert.match(await result(), /选定/);
          }
        }
      }
      await f.click("#reset");
    }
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
      assert.equal((await f.$$(".public-bead")).length, 77);
      await f.click("[data-role]");
      await f.click("[data-role]");
      await f.click('[data-msg="39"]');
      await f.waitForSelector("aside:not([hidden])");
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
  for (const c of ["MC1", "MC2", "MC3"]) {
    await page.click('#cases a[href*="case=' + c + '"]');
    await page.click("#analysis");
    const reportKeys = await page.$$eval("#report article a", (els) =>
      els.map((a) => new URL(a.href).searchParams.get("chart")),
    );
    assert.ok(reportKeys.length && reportKeys.every((k) => links.includes(k)));
    await page.click("#report button");
    const count = (await page.$$("#questions a")).length;
    for (let i = 1; i <= count; i++) {
      await page.click("#questions a:nth-child(" + i + ")");
      assert.equal(
        await page.$eval("#choices [aria-current] .evidence-role", (el) => el.innerText),
        "主证据",
      );
      assert.equal(await page.$eval("#primary-evidence", (el) => el.hidden), true);
      const active = await page.$eval("#choices [aria-current]", (a) =>
        new URL(a.href).searchParams.get("chart"),
      );
      assert.equal(new URL(page.url()).searchParams.get("chart"), active);
    }
  }
  await page.goto(
    "http://127.0.0.1:" +
      (process.argv[2] || 8094) +
      "/?chart=storyline&case=MC1&q=0",
  );
  await page.waitForFunction(
    () => document.querySelector("#choices [aria-current] .evidence-role")?.textContent === "辅助证据",
  );
  assert.equal(await page.$eval("#primary-evidence", (el) => el.hidden), false);
  assert.equal(
    new URL(await page.$eval("#primary-evidence", (el) => el.href)).searchParams.get("chart"),
    "decision-flow",
  );
  await page.goto(
    "http://127.0.0.1:" +
      (process.argv[2] || 8094) +
      "/?chart=crew&case=MC3&q=0",
  );
  await page.waitForFunction(
    () => document.querySelector("#dataset-note")?.hidden === false,
  );
  assert.match(
    await page.$eval("#dataset-note", (el) => el.textContent),
    /MC3 项目自建实验数据/,
  );
  await page.goto(
    "http://127.0.0.1:" +
      (process.argv[2] || 8094) +
      "/?chart=storyline&case=MC1&q=0",
  );
  await page.waitForFunction(
    () => document.querySelector("#dataset-note")?.hidden === true,
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
