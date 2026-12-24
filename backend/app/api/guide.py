import asyncio
import contextlib
import json
import secrets
from typing import Annotated, Literal

from anyio import CancelScope
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import Field, StringConstraints

from app.api.accounts import Identity
from app.repositories.jobs import history
from app.schemas.account import Input, Required
from app.services.guide import preview, workflow
from app.services.knowledge import KB
from app.services.personal import KINDS, context_hits, graph, traverse

router = APIRouter(prefix="/api/v1")


class Title(Input):
    title: Required


DocumentID = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{32}$")]


class Ask(Input):
    question: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=600)
    ]
    scope: Literal["public", "personal", "combined"] = "public"
    document_ids: list[DocumentID] = Field(default_factory=list, max_length=8)
    document_format: str = "all"
    memory_ids: list[DocumentID] = Field(default_factory=list, max_length=5)
    graph_context: bool = False
    private_consent: bool = False
    agent: bool = False
    personal: bool = False
    remote: bool = False
    kind: Literal["all", "role", "technology", "resource", "skill"] = "all"


@router.get("/knowledge")
async def knowledge():
    return KB


@router.get("/chats")
async def chats(request: Request, identity: Identity):
    s = request.app.state
    return dict(
        provider=s.settings.provider,
        model=s.settings.llm_model,
        configured=s.settings.provider == "loopback"
        or bool(s.settings.llm_key.get_secret_value()),
        chats=[
            d
            async for d in s.db.chats.find(
                {"owner": identity[0]["_id"]}, {"_id": 0, "owner": 0}
            )
        ],
    )


@router.post("/chats")
async def create(data: Title, request: Request, identity: Identity):
    db = request.app.state.db
    owner = identity[0]["_id"]
    if await db.chats.count_documents({"owner": owner}, limit=12) >= 12:
        raise HTTPException(409)
    cid = secrets.token_hex(16)
    await db.chats.insert_one(
        dict(_id=cid, id=cid, title=data.title, owner=owner, turns=[])
    )
    return dict(id=cid)


def owned(identity, cid):
    return dict(owner=identity[0]["_id"], _id=cid)


@router.put("/chats/{cid}", status_code=204)
async def rename(data: Title, cid: str, request: Request, identity: Identity):
    if not (
        await request.app.state.db.chats.update_one(
            owned(identity, cid), {"$set": data.model_dump()}
        )
    ).matched_count:
        raise HTTPException(404)


@router.delete("/chats/{cid}", status_code=204)
async def remove(cid: str, request: Request, identity: Identity):
    if not (
        await request.app.state.db.chats.delete_one(owned(identity, cid))
    ).deleted_count:
        raise HTTPException(404)


lock = asyncio.Lock()


@router.post("/chats/{cid}")
async def ask(data: Ask, cid: str, request: Request, identity: Identity):
    state = request.app.state
    filt = owned(identity, cid)
    private = (
        data.personal or data.scope != "public" or data.graph_context or data.memory_ids
    )
    if data.remote and private and not data.private_consent:
        raise HTTPException(403)
    if data.document_format not in ("all", *KINDS):
        raise HTTPException(422)
    if lock.locked():
        raise HTTPException(429)
    async with lock:
        chat = await state.db.chats.find_one(filt)
        if not chat:
            raise HTTPException(404)
        if len(chat["turns"]) >= 20:
            raise HTTPException(409)
        jobs = await history(state.db, filt["owner"]) if data.personal else []
        owner = filt["owner"]
        hits = (
            await context_hits(
                state.db,
                owner,
                data.document_ids,
                data.question,
                4,
                data.document_format,
            )
            if data.scope != "public"
            else []
        )
        links = (
            traverse(
                data.question, await graph(state.db, owner, identity[0]["profile"])
            )
            if data.graph_context
            else []
        )
        memories = []
        if data.memory_ids:
            rows = await state.db.studio.find(
                {"owner": owner, "kind": "memory", "_id": {"$in": data.memory_ids}}
            ).to_list(5)
            if len(rows) != len(set(data.memory_ids)):
                raise HTTPException(404)
            memories = [r["data"]["body"] for r in rows]
        result = await workflow(
            data,
            identity[0]["profile"]["skills"],
            chat["turns"],
            jobs[0] if jobs else None,
            state.settings,
            personal_context=(hits, links, memories),
        )
        if not (
            await state.db.chats.update_one(filt, {"$push": {"turns": result}})
        ).matched_count:
            raise HTTPException(404)
        return result


@router.post("/chats/{cid}/stream")
async def stream(data: Ask, cid: str, request: Request, identity: Identity):
    queue = asyncio.Queue(maxsize=4)

    async def run():
        preview.set(queue)
        try:
            await ask(data, cid, request, identity)
            await queue.put({"done": True})
        except HTTPException as e:
            await queue.put({"error": e.status_code})
        except Exception:
            await queue.put({"error": 503})

    async def events():
        last = None
        while True:
            item = await queue.get()
            if item != last:
                yield (
                    json.dumps({"preview": item} if isinstance(item, str) else item)
                    + "\n"
                )
            last = item
            if isinstance(item, dict):
                break

    class ChatResponse(StreamingResponse):
        async def __call__(self, scope, receive, send):
            job = asyncio.create_task(run())
            try:
                await super().__call__(scope, receive, send)
            finally:
                job.cancel()
                with (
                    CancelScope(shield=True),
                    contextlib.suppress(asyncio.CancelledError),
                ):
                    await job

    return ChatResponse(
        events(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
