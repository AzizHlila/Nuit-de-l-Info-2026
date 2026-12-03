"""Mission and task endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.errors import bad_request, conflict, not_found
from app.services.store import store
from app.services.timeutil import to_iso, utcnow

router = APIRouter(prefix="/missions", tags=["missions"])

TASK_STATUSES = ("pending", "in_progress", "blocked", "completed", "cancelled")
TASK_PRIORITIES = ("low", "medium", "high", "critical")


def _find_task(task_id: str) -> dict[str, Any]:
    listing = store.get("missions/tasks")
    for item in listing["items"]:
        if item["id"] == task_id:
            return item
    raise not_found("task", task_id)


def _persist_task(task: dict[str, Any]) -> None:
    listing = store.get("missions/tasks")
    listing["items"] = [task if item["id"] == task["id"] else item for item in listing["items"]]
    store.set("missions/tasks", listing)


@router.get("/current", summary="Active mission")
def get_current() -> Any:
    return store.get("missions/current")


@router.get("/tasks", summary="Mission tasks")
def list_tasks(
    status: str | None = Query(None, description="Comma-separated task statuses."),
    priority: str | None = Query(None, description="Comma-separated priorities."),
    overdue: bool | None = Query(None, description="Only tasks past their due date."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    statuses = params.csv_values(status, TASK_STATUSES, "status")
    priorities = params.csv_values(priority, TASK_PRIORITIES, "priority")
    now = to_iso(utcnow())

    payload = store.get("missions/tasks")
    items = [
        item
        for item in payload["items"]
        if params.matches(item["status"], statuses)
        and params.matches(item["priority"], priorities)
        and (
            overdue is None
            or (
                item["due_at"] is not None
                and item["due_at"] < now
                and item["status"] not in ("completed", "cancelled")
            )
            == overdue
        )
    ]
    payload["items"], payload["total"] = params.page(items, limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/tasks/{task_id}", summary="Task details")
def get_task(task_id: str) -> Any:
    task = _find_task(task_id)
    history = (store.get("missions/tasks/history") or {}).get(task_id, [])
    return {**task, "history": history}


@router.patch("/tasks/{task_id}", summary="Update a task")
def update_task(task_id: str, body: dict[str, Any]) -> Any:
    task = _find_task(task_id)
    if task["status"] == "cancelled":
        raise conflict(
            f"Task '{task_id}' is cancelled and cannot be updated.",
            {"task_id": task_id, "status": task["status"]},
        )

    allowed = ("status", "priority", "progress", "due_at", "notes")
    unknown = sorted(set(body) - set(allowed))
    if unknown:
        raise bad_request(
            f"Unsupported field(s): {', '.join(unknown)}.",
            {"allowed": list(allowed)},
        )
    if not body:
        raise bad_request("Request body must contain at least one field.")

    if "status" in body and body["status"] not in TASK_STATUSES:
        raise bad_request(
            f"Field 'status' must be one of: {', '.join(TASK_STATUSES)}.",
            {"loc": ["body", "status"]},
        )
    if "priority" in body and body["priority"] not in TASK_PRIORITIES:
        raise bad_request(
            f"Field 'priority' must be one of: {', '.join(TASK_PRIORITIES)}.",
            {"loc": ["body", "priority"]},
        )
    if "progress" in body and (
        not isinstance(body["progress"], int) or not 0 <= body["progress"] <= 100
    ):
        raise bad_request("Field 'progress' must be an integer between 0 and 100.")
    if "notes" in body and (
        body["notes"] is not None
        and (not isinstance(body["notes"], str) or len(body["notes"]) > 2000)
    ):
        raise bad_request("Field 'notes' must be a string of at most 2000 characters.")

    history = (store.get("missions/tasks/history") or {}).get(task_id, [])
    now = to_iso(utcnow())

    for field, value in body.items():
        previous = task.get(field)
        if field == "status":
            history.append(
                {"at": now, "event": "status_changed", "from": previous, "to": value, "by": "explorer"}
            )
        task[field] = value

    if task["status"] == "completed":
        task["progress"] = 100
    task["updated_at"] = now

    _persist_task(task)
    if history:
        timelines = store.get("missions/tasks/history") or {}
        timelines[task_id] = history
        store.set("missions/tasks/history", timelines)

    return task
