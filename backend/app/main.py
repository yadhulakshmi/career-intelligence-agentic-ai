import asyncio
import contextlib
import json
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.api.accounts import router as accounts
from app.api.automation45 import router as automation45
from app.api.career import router as career
from app.api.guide import router as guide
from app.api.intelligence import router as intelligence
from app.api.interview44 import router as interview44
from app.api.personal import router as personal
from app.api.studio import router as studio
from app.api.v1 import router
from app.core.config import Settings
from app.db.client import connect
from app.repositories.accounts import prepare
from app.services.tasks import schedule
from app.services.worker import Worker

logger = logging.getLogger("uvicorn.error")


def event(name, **fields):
    logger.info(json.dumps({"event": name, **fields}))


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = config
    client = connect(settings)
    app.state.worker = Worker()
    scheduler = None
    try:
        app.state.db = client[settings.db_name]
        app.state.settings = settings
        await prepare(app.state.db)
        if not settings.testing:
            scheduler = asyncio.create_task(schedule(app.state.db))
        event("startup")
        yield
    finally:
        if scheduler:
            scheduler.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await scheduler
        app.state.worker.close()
        await client.close()
        event("shutdown")


config = Settings()
if config.secure != config.origin.startswith("https://") or (
    not config.secure and config.origin != "http://127.0.0.1:5174"
):
    raise RuntimeError("Use HTTPS and secure cookies outside loopback")


class BodyLimit:
    """Limit JSON before FastAPI buffers it, including chunked requests."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT"):
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        if headers.get(b"content-type") == b"application/octet-stream" and scope[
            "path"
        ] in ("/api/v1/personal/upload", "/api/v1/resumes"):
            return await self.app(scope, receive, send)
        total = 0

        async def bounded():
            nonlocal total
            message = await receive()
            total += len(message.get("body", b""))
            if total > 256 * 1024:
                raise HTTPException(413)
            return message

        await self.app(scope, bounded, send)


app = FastAPI(title="Career Growth Tracker AI", version="0.1.0", lifespan=lifespan)
app.add_middleware(BodyLimit)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.origin],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_credentials=True,
    allow_headers=["Content-Type", "X-CSRF-Token"],
)
app.include_router(router)
app.include_router(accounts)
app.include_router(career)
app.include_router(guide)
app.include_router(studio)
app.include_router(personal)
app.include_router(interview44)
app.include_router(automation45)
app.include_router(intelligence)


@app.middleware("http")
async def guard(request, call_next):
    if (
        request.method not in ("GET", "HEAD", "OPTIONS")
        and request.headers.get("origin") != config.origin
    ):
        return JSONResponse({"error": {"code": "forbidden"}}, status_code=403)
    try:
        response = await call_next(request)
    except Exception as exc:
        # Do not let driver exceptions (possibly including document values)
        # propagate to the server's traceback logger.
        response = await error(request, exc)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(HTTPException)
@app.exception_handler(RequestValidationError)
@app.exception_handler(Exception)
async def error(request: Request, exc: Exception):
    status = (
        exc.status_code
        if isinstance(exc, HTTPException)
        else 422
        if isinstance(exc, RequestValidationError)
        else 500
    )
    event("request_failed", status=status)
    return JSONResponse(
        {
            "error": {
                "code": {
                    401: "unauthorized",
                    403: "forbidden",
                    409: "duplicate_email"
                    if request.url.path.endswith("/auth/register")
                    else "conflict",
                    413: "upload_too_large",
                    415: "unsupported_media",
                    504: "processing_timeout",
                    429: "rate_limited",
                    503: "database_unavailable",
                    404: "not_found",
                    422: "invalid_request",
                }.get(status, "request_failed")
            }
        },
        status_code=status,
        headers=getattr(exc, "headers", None),
    )
