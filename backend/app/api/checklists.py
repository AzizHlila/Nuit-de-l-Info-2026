"""Checklist endpoints: summaries, detail and item toggling."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.errors import bad_request, not_found
from app.services.store import store
from app.services.timeutil import to_iso, utcnow

router = APIRouter(prefix="/checklists", tags=["checklists"])

CHECKLIST_TYPES = ("pre_departure", "arrival", "daily", "emergency")
CHECKLIST_STATUSES = ("not_started", "in_progress", "completed")


def _load_checklist(checklist_id: str) -> dict[str, Any]:
    key = "checklists/index" if checklist_id == "index" else f"checklists/{checklist_id}"
    checklist = store.get(key)
    if checklist is None:
        raise not_found("checklist", checklist_id)
    return checklist


def _derive_status(checklist: dict[str, Any]) -> None:
    completed = sum(1 for item in checklist["items"] if item["done"])
    total = len(checklist["items"])
    checklist["progress"] = {"completed": completed, "total": total}
    if completed == 0:
        checklist["status"] = "not_started"
    elif completed == total:
        checklist["status"] = "completed"
    else:
        checklist["status"] = "in_progress"
    checklist["updated_at"] = to_iso(utcnow())


def _sync_summary(checklist: dict[str, Any]) -> None:
    listing = store.get("checklists/index")
    listing["items"] = [
        {
            **item,
            "status": checklist["status"],
            "progress": checklist["progress"],
            "updated_at": checklist["updated_at"],
        }
        if item["id"] == checklist["id"]
        else item
        for item in listing["items"]
    ]
    store.set("checklists/index", listing)


@router.get("", summary="Checklists with their items")
def list_checklists(
    type: str | None = Query(None, description="Comma-separated checklist types."),
    status: str | None = Query(None, description="Comma-separated statuses."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    """There is no separate detail endpoint: each item carries its full `items` array."""
    types = params.csv_values(type, CHECKLIST_TYPES, "type")
    statuses = params.csv_values(status, CHECKLIST_STATUSES, "status")

    summaries = store.get("checklists/index")["items"]
    items = []
    for summary in summaries:
        if not (
            params.matches(summary["type"], types)
            and params.matches(summary["status"], statuses)
        ):
            continue
        full = store.get(f"checklists/{summary['id']}") or {}
        items.append({**summary, **{key: full[key] for key in ("items",) if key in full}})

    items, total = params.page(items, limit, offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.patch("/{checklist_id}/items/{item_id}", summary="Check or uncheck an item")
def update_item(checklist_id: str, item_id: str, body: dict[str, Any]) -> Any:
    checklist = _load_checklist(checklist_id)
    if "items" not in checklist:
        raise not_found("checklist", checklist_id)

    item = next((entry for entry in checklist["items"] if entry["id"] == item_id), None)
    if item is None:
        raise not_found("checklist item", item_id)

    if not isinstance(body.get("done"), bool):
        raise bad_request("Field 'done' is required and must be a boolean.", {"loc": ["body", "done"]})
    note = body.get("note")
    if note is not None and (not isinstance(note, str) or len(note) > 2000):
        raise bad_request("Field 'note' must be a string of at most 2000 characters.")

    item["done"] = body["done"]
    item["done_at"] = to_iso(utcnow()) if item["done"] else None
    if "note" in body:
        item["note"] = note

    _derive_status(checklist)
    store.set(f"checklists/{checklist_id}", checklist)
    _sync_summary(checklist)

    return {
        "item": item,
        "checklist": {
            "id": checklist["id"],
            "status": checklist["status"],
            "progress": checklist["progress"],
            "updated_at": checklist["updated_at"],
        },
    }
