"""Per-request context and the mock-data response headers (API_SPEC.md §1.2)."""

from __future__ import annotations

import uuid

from fastapi import FastAPI, Request, Response


def install_middleware(app: FastAPI) -> None:
    @app.middleware("http")
    async def _request_context(request: Request, call_next) -> Response:
        request.state.request_id = str(uuid.uuid4())
        response = await call_next(request)
        response.headers["X-Request-Id"] = request.state.request_id
        response.headers["X-Data-Source"] = "mock"
        return response
