"""Per-request context, the mock-data response headers (API_SPEC.md §1.2), and CORS.

The frontend runs on its own origin (Vite dev server on :3000, preview on :4173),
so the browser needs CORS on every API route. Origins come from ``FRONTEND_ORIGINS``
(comma-separated) and default to the local Vite ports.
"""

from __future__ import annotations

import os
import uuid

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

DEFAULT_ORIGINS = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
)


def _origins() -> list[str]:
    raw = os.getenv("FRONTEND_ORIGINS", "").strip()
    if not raw:
        return list(DEFAULT_ORIGINS)
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def install_middleware(app: FastAPI) -> None:
    # Registered first so it wraps the request-context middleware added below.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["X-Request-Id", "X-Data-Source"],
    )

    @app.middleware("http")
    async def _request_context(request: Request, call_next) -> Response:
        request.state.request_id = str(uuid.uuid4())
        response = await call_next(request)
        response.headers["X-Request-Id"] = request.state.request_id
        response.headers["X-Data-Source"] = "mock"
        return response
