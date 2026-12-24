"""Serve the chart gallery using the existing VAST build and data API."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
DIST = REPO / "frontend/dist"
STANDALONE = REPO / "viz-pages"
MAREY = HERE / "evidence/marey"
sys.path.insert(0, str(REPO / "backend"))

from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from functools import lru_cache
from fastapi.staticfiles import StaticFiles
from app.main import app as exhibit_app
from fastapi import FastAPI, HTTPException
from app.ingest import artifacts
from app.routers.exhibit import reproduce
from app.storage.database import get_conn, require_dataset

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/", include_in_schema=False)
def gallery():
    return FileResponse(HERE / "index.html", headers={"Cache-Control": "no-store"})


@app.get("/gallery.css", include_in_schema=False)
def styles():
    return FileResponse(HERE / "gallery.css", media_type="text/css")


@app.get("/gallery.js", include_in_schema=False)
def script():
    return FileResponse(HERE / "gallery.js", media_type="text/javascript")


@app.get("/workspace-embed.js", include_in_schema=False)
def workspace_embed():
    return FileResponse(HERE / "workspace-embed.js", media_type="text/javascript")


@app.get("/embedded/exhibit", include_in_schema=False)
def embedded_exhibit():
    trim = """<link rel="stylesheet" href="/lab/theme.css?rev=atlas1"><style>
        .exhibit .ex-masthead, .exhibit .ex-chapter-label,
        .exhibit .ex-heading, .exhibit .ex-view-tabs, .exhibit .ex-footer,
        .exhibit .ex-notes, .exhibit .ex-stage-top .ex-kpis { display:none }
        .exhibit .ex-stage-top:not(:has(.ex-toggle)) { display:none }
        .exhibit .ex-stage-top:has(.ex-toggle) { justify-content:flex-end }
        .exhibit .ex-main { width:auto; max-width:none; }
    </style><script src="/workspace-embed.js" defer></script>"""
    return HTMLResponse((DIST / "index.html").read_text(encoding="utf-8").replace("</head>", trim + "</head>"))


@app.get("/alluvial-copy.js", include_in_schema=False)
def alluvial_copy():
    return FileResponse(HERE / "alluvial-copy.js", media_type="text/javascript")


@app.get("/embedded/{chart}", include_in_schema=False)
def embedded_standalone(chart: str, paper: bool = False):
    if chart == "storyline":
        index = STANDALONE / "mc1-storyline/index.html"
        trim = """<base href="/charts/storyline/">
            <style>.topbar .brand { display:none } .topbar { justify-content:flex-end }</style>"""
    elif chart == "alluvial":
        index = STANDALONE / "mc2-alluvial/dist/index.html"
        trim = """<base href="/charts/alluvial/">
            <style>.alluvial-topbar :is(.alluvial-brand,.kpi-row) { display:none }
            .alluvial-app .alluvial-topbar { justify-content:flex-end; min-height:0 }
            </style>"""
        if not paper:
            trim += '<script src="/alluvial-copy.js?rev=home49" defer></script>'
    else:
        raise HTTPException(404, "图表不存在")
    return HTMLResponse(index.read_text(encoding="utf-8").replace("<head>", "<head>" + trim, 1).replace("</head>", '<link rel="stylesheet" href="/lab/theme.css?rev=atlas1"></head>', 1))


@app.get("/api/gallery/custom-comparison", include_in_schema=False)
def custom_comparison():
    with get_conn() as connection:
        try:
            entry = require_dataset(connection, "CUSTOM")
        except KeyError:
            raise HTTPException(404, "尚未导入 CUSTOM 数据") from None
        bundle = artifacts.load_bundle("CUSTOM", entry["data_version"])
    if bundle.status != "ok" or not bundle.views:
        raise HTTPException(503, bundle.detail)
    payload = reproduce(bundle.views)
    fields = (
        "valid_review_recomputed", "published_without_valid_review",
        "publisher_read_version", "expected_version", "stale_version_attempt",
        "stale_version_published", "publish_status",
    )
    originals = {row["run_id"]: row for row in bundle.views["runs"]}
    for run in payload["runs"]:
        run["outcome"] = {field: originals[run["id"]].get(field) for field in fields}
    return payload


@app.get("/api/gallery/signals/{scene}")
def signal_scene(scene: str):
    # Delay the one-time aggregation until the first of the six views opens.
    from signal_scenes import scenes

    if scene not in scenes:
        raise HTTPException(404, "未知视图")
    return scenes[scene]


from investigation import bundle, custom_runs, sample


@app.get("/api/investigation")
def lab_data(scope: str = "all"):
    if scope not in ("all", "mc3"):
        raise HTTPException(400, "Unsupported dataset")
    return cached_data(scope)


@lru_cache(maxsize=2)
def cached_data(scope):
    # Read only custom experiment files for MC3. Serialize each snapshot once.
    return JSONResponse({"runs": custom_runs()} if scope == "mc3" else bundle())


@app.get("/api/investigation/sample")
def lab_sample(actor: str, start: str, end: str, column: int):
    return sample(actor,start,end,column)


@app.get("/lab/d3.js")
def lab_d3():
    return FileResponse(REPO / "frontend/node_modules/d3/dist/d3.min.js")


app.mount("/MC3-Submission", StaticFiles(directory=REPO / "MC3-Submission"))
app.mount("/lab", StaticFiles(directory=HERE / "lab", html=True))
app.mount("/signals", StaticFiles(directory=HERE / "signals", html=True))
app.mount("/comparison", StaticFiles(directory=HERE / "comparison", html=True))
app.mount("/charts/storyline", StaticFiles(directory=STANDALONE / "mc1-storyline", html=True))
app.mount("/charts/alluvial", StaticFiles(directory=STANDALONE / "mc2-alluvial/dist", html=True))
app.mount("/evidence/marey", StaticFiles(directory=MAREY, html=True))
app.mount("/", exhibit_app)
