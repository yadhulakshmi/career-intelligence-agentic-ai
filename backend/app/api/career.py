import asyncio
import secrets

from anyio import to_thread
from fastapi import APIRouter, HTTPException, Request

from app.api.accounts import Identity
from app.repositories import jobs
from app.repositories.accounts import now
from app.repositories.resumes import owned
from app.schemas.job import Analysis, Job, Saved
from app.services.career import META, analyze, gaps, recommend

router = APIRouter(prefix="/api/v1", tags=["Alignment"])
lock = asyncio.Lock()


@router.get("/career/model")
async def metadata(identity: Identity):
    return META


@router.get("/career")
async def recommendations(identity: Identity):
    try:
        return await to_thread.run_sync(recommend, identity[0]["profile"]["skills"])
    except FileNotFoundError:
        raise HTTPException(503) from None


@router.get("/jobs", response_model=list[Analysis])
async def history(request: Request, identity: Identity):
    return await jobs.history(request.app.state.db, identity[0]["_id"])


@router.delete("/jobs/{jid}", status_code=204)
async def remove(jid: str, request: Request, identity: Identity):
    await jobs.delete(request.app.state.db, identity[0]["_id"], jid)


@router.post("/jobs", response_model=Analysis, status_code=201)
async def compare(data: Job, request: Request, identity: Identity):
    user = identity[0]
    owner = user["_id"]
    db = request.app.state.db
    if lock.locked():
        raise HTTPException(429)
    async with lock:
        if await db.jobs.count_documents({"owner": owner}, limit=20) >= 20:
            raise HTTPException(409)
        lines = []
        if data.resume:
            lines = [line.text for line in (await owned(db, owner, data.resume)).lines]
        result = await to_thread.run_sync(
            analyze, data.description, user["profile"]["skills"], lines
        )
        jid = secrets.token_hex(16)
        record = Saved(
            **data.model_dump(), **result, id=jid, _id=jid, created=now(), owner=owner
        )
        await jobs.save(db, record)
        return record


@router.get("/career/gaps")
async def comparisons(request: Request, identity: Identity):
    user = identity[0]
    skills = user["profile"]["skills"]
    roles = (await recommendations(identity))["roles"]
    saved = await jobs.history(request.app.state.db, user["_id"])
    return {
        "roles": {
            r["title"]: gaps(skills, r["required"], r["preferred"]) for r in roles
        },
        "jobs": {j.id: gaps(skills, j.required, j.preferred) for j in saved},
    }
