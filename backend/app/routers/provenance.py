"""Read-only evidence for the supported MC2 provenance seed."""
from fastapi import APIRouter, HTTPException

from app.domain.mc2.provenance import ANCHOR, collect
from app.storage.database import get_conn

router = APIRouter(prefix="/api/gallery/provenance", tags=["provenance"])


@router.get("")
def graph(anchor: str = ANCHOR):
    with get_conn() as conn:
        try:
            return collect(conn, anchor)
        except KeyError:
            raise HTTPException(404, "找不到该发布锚点或其明确来源") from None
