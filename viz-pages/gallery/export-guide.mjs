import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const topics = runInNewContext(read("lab/guide.js") + ";investigations");
const links = [
  ...read("index.html").matchAll(
    /data-chart="([^"]+)">\s*<span>(\d+)<\/span>([^<]+)/g,
  ),
];
const used = new Set();
let out =
  "# VAST 2026 · 调查索引\n\n37 张图按 3 个课题、11 个调查问题组织。点击图名进入本地系统。MC3 对应设计挑战，使用小组自建流程。结论依据完整数据或指定案例，不随页面筛选变化。\n";
for (const { code, title, questions } of topics) {
  out += "\n## " + code + " · " + title + "\n";
  questions.forEach(([short, question, result, rows], i) => {
    out +=
      "\n### " +
      (i + 1) +
      "　" +
      question +
      "\n\n" +
      result +
      "\n\n|图表|分析对象|数据与视觉通道|\n|---|---|---|\n";
    for (const [n, goal, encoding] of rows) {
      const [, id, no, name] = links.find(([, , no]) => Number(no) === n);
      used.add(n);
      out +=
        "|[" +
        no +
        " " +
        name +
        "](http://127.0.0.1:8094/?chart=" +
        id +
        "&case=" +
        code +
        "&q=" +
        i +
        ")|" +
        goal +
        "|" +
        encoding +
        "|\n";
    }
  });
}
if (used.size !== links.length || links.length !== 37)
  throw Error("图表未完全覆盖");
writeFileSync(new URL("调查索引.md", import.meta.url), out);
