import asyncio
import secrets
from typing import Literal

from fastapi import APIRouter, HTTPException, Request

from app.api.accounts import Identity
from app.repositories.accounts import now, update
from app.repositories.resumes import owned, replace
from app.schemas.account import Skill
from app.schemas.resume import Resume, Review, Stored, Summary
from app.services.taxonomy import inventory, normalize

router = APIRouter(prefix="/api/v1", tags=["Career intelligence"])


@router.post("/resumes", status_code=201, response_model=Resume)
async def upload(
    request: Request,
    identity: Identity,
    kind: Literal["pdf", "docx", "png", "jpg", "jpeg"],
):
    """Send the raw document bytes as application/octet-stream with the file extension in kind."""
    state = request.app.state
    owner = identity[0]["_id"]
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415)
    if state.worker.upload_lock.locked() or state.worker.lock.locked():
        raise HTTPException(429)
    async with state.worker.upload_lock:
        return await receive(request, owner, kind)


async def receive(request, owner, kind):
    state = request.app.state
    if await state.db.resumes.count_documents({"owner": owner}, limit=20) >= 20:
        raise HTTPException(409)
    buf = bytearray()
    try:
        async with asyncio.timeout(state.settings.process_seconds):
            async for chunk in request.stream():
                if len(buf) + len(chunk) > state.settings.upload_bytes:
                    raise HTTPException(413)
                buf.extend(chunk)
    except TimeoutError:
        raise HTTPException(408) from None
    result = await state.worker.parse(bytes(buf), kind, state.settings)
    rid = secrets.token_hex(16)
    record = Stored(
        **result.model_dump(),
        id=rid,
        _id=rid,
        owner=owner,
        created=now(),
        updated=now(),
        format=kind,
        size=len(buf),
    )
    await state.db.resumes.insert_one(record.model_dump(by_alias=True))
    return record


@router.get("/resumes")
async def history(request: Request, identity: Identity) -> list[Summary]:
    summaries = []
    async for r in request.app.state.db.resumes.find(
        {"owner": identity[0]["_id"]}, {"lines": 0}
    ).sort("created", -1):
        skills = [f for f in r["findings"] if f["kind"] == "Skill"]
        summaries.append(
            Summary(
                id=r["id"],
                format=r["format"],
                created=r["created"],
                status=r["status"],
                extracted=len(skills),
                confirmed=sum(f["decision"] == "confirmed" for f in skills),
            )
        )
    return summaries


@router.get("/resumes/{rid}", response_model=Resume)
async def detail(request: Request, identity: Identity, rid: str):
    return await owned(request.app.state.db, identity[0]["_id"], rid)


@router.delete("/resumes/{rid}", status_code=204)
async def remove(request: Request, identity: Identity, rid: str):
    result = await request.app.state.db.resumes.delete_one(
        {"owner": identity[0]["_id"], "_id": rid}
    )
    if not result.deleted_count:
        raise HTTPException(404)


@router.post("/resumes/{rid}/reanalyze", response_model=Resume)
async def reanalyze(request: Request, identity: Identity, rid: str):
    state = request.app.state
    r = await owned(state.db, identity[0]["_id"], rid)
    result = await state.worker.parse(
        r.model_dump(include={"lines", "method", "pages", "warnings"}),
        None,
        state.settings,
    )
    updated = r.model_copy(update={**dict(result), "updated": now()})
    await replace(state.db, updated, r.updated)
    return updated


@router.put("/resumes/{rid}/review", response_model=Resume)
async def review(request: Request, identity: Identity, rid: str, data: Review):
    db = request.app.state.db
    user = identity[0]
    r = await owned(db, user["_id"], rid)
    if data.index >= len(r.findings):
        raise HTTPException(422)
    f = r.findings[data.index]
    if f.decision == "confirmed":
        raise HTTPException(409)
    f.correction = data.correction
    f.decision = data.decision
    if f.kind == "Skill" and data.decision == "confirmed":
        code, name, category = normalize(data.correction or f.value)
        skills = user["profile"]["skills"]
        if not any(normalize(s["name"])[0] == code for s in skills):
            if len(skills) >= 50 or len(code) > 120:
                raise HTTPException(409)
            skill = Skill(
                name=name,
                key=code,
                category=category if data.correction else f.category,
                level="Unrated",
                source=rid,
            )
            result = await db.users.update_one(
                {
                    "_id": user["_id"],
                    "revision": user["revision"],
                    "profile.skills": skills,
                },
                {
                    "$push": {"profile.skills": skill.model_dump()},
                    "$set": {"updated": now()},
                },
            )
            if not result.matched_count:
                raise HTTPException(409)
    previous = r.updated
    r.updated = now()
    await replace(db, r, previous)
    return r


@router.get("/skills")
async def skills(identity: Identity) -> list[Skill]:
    return identity[0]["profile"]["skills"]


@router.put("/skills")
async def save_skills(
    data: list[Skill], request: Request, identity: Identity
) -> list[Skill]:
    if len(data) > 50:
        raise HTTPException(422)
    user = identity[0]
    items = inventory(data, user["profile"]["skills"])
    await update(
        request.app.state.db, user, {"profile.skills": [s.model_dump() for s in items]}
    )
    return items
