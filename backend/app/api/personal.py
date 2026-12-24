import asyncio
import time
from hashlib import sha256
from typing import Literal

from anyio import to_thread
from fastapi import APIRouter, HTTPException, Request
from pymongo.errors import DuplicateKeyError

from app.api.accounts import Identity
from app.api.studio import find, scope
from app.repositories.resumes import owned
from app.schemas.account import Input, Required
from app.schemas.studio import Body
from app.services.personal import (
    MAX_DOCUMENTS,
    chunk_lines,
    digest,
    embed,
    graph,
    plain_lines,
)

router = APIRouter(prefix="/api/v1/personal")
index_lock = asyncio.Lock()


class Source(Input):
    title: Required
    kind: Literal["resume", "lesson", "document", "project", "note"]
    ref: str = ""
    text: Body = ""


def metadata(record, detail=False):
    data = record["data"]
    output = dict(
        id=record["_id"],
        title=record["title"],
        format=data["format"],
        created=record["created"],
        modified=record["modified"],
        count=len(data["chunks"]),
        status="Indexed",
    )
    if detail:
        output["chunks"] = [
            {k: v for k, v in c.items() if k != "vector"} for c in data["chunks"]
        ]
    return output


async def save(request, identity, title, kind, lines):
    db = request.app.state.db
    owner = identity[0]["_id"]
    chunks = chunk_lines(lines)
    if not chunks:
        raise HTTPException(422)
    content_hash = digest(chunks)
    rid = sha256(f"{owner}:{content_hash}".encode()).hexdigest()[:32]
    if (
        await db.studio.find_one({"_id": rid, "owner": owner})
        or await db.studio.count_documents(
            {"owner": owner, "kind": "knowledge"}, limit=MAX_DOCUMENTS
        )
        >= MAX_DOCUMENTS
    ):
        raise HTTPException(409)
    now = int(time.time())
    data = dict(format=kind, chunks=await to_thread.run_sync(embed, chunks))
    record = dict(
        _id=rid,
        owner=owner,
        kind="knowledge",
        title=title,
        data=data,
        created=now,
        modified=now,
        rev=1,
    )
    try:
        await db.studio.insert_one(record)
    except DuplicateKeyError:
        raise HTTPException(409) from None
    return metadata(record)


@router.get("/library")
async def list_docs(request: Request, identity: Identity):
    return [
        metadata(r)
        async for r in request.app.state.db.studio.find(
            {**scope(identity), "kind": "knowledge"}
        )
        .sort("modified", -1)
        .limit(MAX_DOCUMENTS)
    ]


@router.post("/library")
async def import_source(data: Source, request: Request, identity: Identity):
    state = request.app.state
    if index_lock.locked():
        raise HTTPException(429)
    async with index_lock:
        if data.kind == "resume":
            resume = await owned(state.db, identity[0]["_id"], data.ref)
            lines = [line.model_dump() for line in resume.lines]
        elif data.kind in ("lesson", "document"):
            record = await find(request, identity, data.ref)
            if record["kind"] != data.kind:
                raise HTTPException(404)
            lines = plain_lines(record["data"]["body"])
        else:
            lines = plain_lines(data.text)
        return await save(request, identity, data.title, data.kind, lines)


@router.post("/upload")
async def upload(
    request: Request,
    identity: Identity,
    title: Required,
    kind: Literal["txt", "md", "pdf", "docx", "png", "jpeg", "jpg"],
):
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415)
    if index_lock.locked():
        raise HTTPException(429)
    async with index_lock:
        state = request.app.state
        contents = bytearray()
        maximum = min(
            state.settings.upload_bytes,
            2_000_000 if kind not in ("txt", "md") else 120000,
        )
        try:
            async with asyncio.timeout(15):
                async for piece in request.stream():
                    if len(contents) + len(piece) > maximum:
                        raise HTTPException(413)
                    contents.extend(piece)
        except TimeoutError:
            raise HTTPException(408) from None
        if kind in ("txt", "md"):
            try:
                lines = plain_lines(contents.decode("utf-8-sig"))
            except UnicodeError:
                raise HTTPException(422) from None
        else:
            if state.worker.upload_lock.locked() or state.worker.lock.locked():
                raise HTTPException(429)
            async with state.worker.upload_lock:
                result = await state.worker.parse(bytes(contents), kind, state.settings)
            lines = [line.model_dump() for line in result.lines]
        return await save(request, identity, title, kind, lines)


async def doc(request, identity, rid):
    record = await find(request, identity, rid)
    if record["kind"] != "knowledge":
        raise HTTPException(404)
    return record


@router.get("/library/{rid}")
async def detail(rid: str, request: Request, identity: Identity):
    return metadata(await doc(request, identity, rid), True)


@router.post("/library/{rid}/reindex")
async def reindex(rid: str, request: Request, identity: Identity):
    if index_lock.locked():
        raise HTTPException(429)
    async with index_lock:
        record = await doc(request, identity, rid)
        chunks = [
            {k: v for k, v in c.items() if k != "vector"}
            for c in record["data"]["chunks"]
        ]
        data = await to_thread.run_sync(embed, chunks)
        stamp = int(time.time())
        updated = await request.app.state.db.studio.update_one(
            {"_id": rid, **scope(identity), "rev": record["rev"]},
            {"$set": {"data.chunks": data, "modified": stamp}, "$inc": {"rev": 1}},
        )
        if not updated.matched_count:
            raise HTTPException(409)
        record["modified"] = stamp
        return metadata(record)


@router.delete("/library/{rid}", status_code=204)
async def remove(rid: str, request: Request, identity: Identity):
    if not (
        await request.app.state.db.studio.delete_one(
            {"_id": rid, **scope(identity), "kind": "knowledge"}
        )
    ).deleted_count:
        raise HTTPException(404)


@router.get("/graph")
async def personal_graph(request: Request, identity: Identity):
    return await graph(request.app.state.db, identity[0]["_id"], identity[0]["profile"])
