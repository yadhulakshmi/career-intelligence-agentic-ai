from fastapi import APIRouter, HTTPException, Request
from pymongo.errors import PyMongoError

from app.schemas.status import Status

router = APIRouter(prefix="/api/v1", tags=["Operations"])


@router.get("/health")
async def health() -> Status:
    return Status(status="ok")


@router.get("/ready", responses={503: {"description": "Database unavailable"}})
async def ready(request: Request) -> Status:
    try:
        await request.app.state.db.command("ping")
    except PyMongoError:
        raise HTTPException(503) from None
    return Status(status="ready")
