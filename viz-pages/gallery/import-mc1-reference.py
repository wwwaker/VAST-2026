"""Prepare the local, attributed reading view from UniKonstanz's answer sheet."""
import html
import json
import re
import shutil
import sys
from pathlib import Path

source = Path(sys.argv[1]).resolve() / "submission"
dest = Path(__file__).resolve().parent / "lab/references/local"
dest.mkdir(exist_ok=True)
document = (source / "index.htm").read_text(encoding="utf-8")


def plain(s):
    return " ".join(html.unescape(re.sub("<[^>]+>", "", s)).split())


for n in (1, 2, 3):
    section = document.split(f"<h2>Question {n}</h2>")[1].split("<h2>")[0]
    paragraphs = [plain(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", section, re.S)]
    figures = []
    for filename, caption in re.findall(
        r'<img src="images/([\w.-]+\.jpeg)"[^>]*>\s*<div class="caption">(.*?)</div>',
        section, re.S
    ):
        image = (source / "images" / filename).resolve()
        if image.parent != source / "images":
            raise ValueError(filename)
        shutil.copyfile(image, dest / filename)
        figures.append({"image": filename, "caption": plain(caption)})
    if len(figures) != 2 or len(paragraphs) < 2:
        raise ValueError(f"Unexpected answer format for Q{n}")
    (dest / f"q{n}.json").write_text(json.dumps({
        "question": paragraphs[0], "answer": paragraphs[1:], "figures": figures
    }, ensure_ascii=False), encoding="utf-8")
