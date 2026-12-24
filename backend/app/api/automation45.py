import asyncio
import json
import time
from hashlib import sha256
from typing import Literal
from urllib.parse import quote, urlsplit

from anyio import to_thread
from fastapi import APIRouter, HTTPException, Request
from pydantic import Field

from app.api.accounts import Identity
from app.api.guide import DocumentID
from app.api.studio import create, find, save
from app.repositories.resumes import owned
from app.schemas.account import Input, Required
from app.schemas.studio import Body, Short
from app.services import agent45
from app.services.discovery import feed, filter_jobs
from app.services.document_studio import download
from app.services.guide import blocked, clean
from app.services.progress45 import weekly

router = APIRouter(prefix="/api/v1/automation")
agent_lock = asyncio.Lock()


class Search(Input):
    title: Required
    keywords: Short = ""
    role: Short = ""
    location: Short = ""
    employment: Short = ""
    experience: Short = ""
    since: str = Field(default="", pattern=r"^(?:\d{4}-\d{2}-\d{2})?$")


class Goal(Input):
    objective: Required
    allowed: list[agent45.Tool] = Field(min_length=1, max_length=4)
    keywords: Short = ""
    listing: str = Field(default="", max_length=350)
    ai: bool = False
    consent: bool = False
    permit: bool = False


class Match(Input):
    listing: str = Field(max_length=350)
    resume: DocumentID | None = None


class Package(Input):
    application: DocumentID
    action: Literal["composer", "application page"]
    recipient: str = Field(
        default="",
        max_length=254,
        pattern=r"^(?:[a-zA-Z0-9_.+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})?$",
    )
    subject: Required
    message: Body
    reason: Required
    documents: list[DocumentID] = Field(max_length=3)
    snapshots: dict[DocumentID, int] = Field(default_factory=dict, max_length=3)


class Decision(Input):
    revision: int = Field(ge=1)
    decision: Literal["Approve", "Reject", "Request changes", "Cancel"]


def fingerprint(payload):
    return sha256(
        json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


async def listing(url):
    matches = await feed()
    row = next((r for r in matches if r["url"] == url), None)
    if not row:
        raise HTTPException(404)
    return row


@router.post("/searches")
async def search_save(data: Search, request: Request, identity: Identity):
    return await create(
        request, identity, "search45", data.title, data.model_dump(exclude={"title"})
    )


@router.get("/searches/{rid}")
async def search_run(rid: str, request: Request, identity: Identity):
    r = await find(request, identity, rid)
    if r["kind"] != "search45":
        raise HTTPException(404)
    return filter_jobs(await feed(), **r["data"])


@router.post("/match")
async def match(data: Match, request: Request, identity: Identity):
    profile = identity[0]["profile"]
    row = await listing(data.listing)
    lines = []
    if data.resume:
        resume = await owned(request.app.state.db, identity[0]["_id"], data.resume)
        lines = [x.text for x in resume.lines[:160]]
    result = await to_thread.run_sync(agent45.matched, row, profile, lines)
    result["missing_required"] = [
        s for s in result["required"] if s not in result["matched"]
    ]
    result["missing_preferred"] = [
        s for s in result["preferred"] if s not in result["matched"]
    ]
    roles = await to_thread.run_sync(agent45.recommend, profile.get("skills", []))
    result["suggested_roles"] = [r["title"] for r in roles["roles"][:3]]
    result["target"] = profile.get("target", "")
    result["experience"] = profile.get("level", "")
    return result


@router.post("/agents")
async def agents(data: Goal, request: Request, identity: Identity):
    if data.ai and not data.consent:
        raise HTTPException(403)
    if blocked(data.objective) or clean(data.objective) != data.objective:
        raise HTTPException(422)
    if agent_lock.locked():
        raise HTTPException(429)
    async with agent_lock:
        shared = {"keywords": data.keywords}
        if data.listing:
            shared["listing"] = await listing(data.listing)
        created = await create(
            request,
            identity,
            "agent45",
            data.objective,
            dict(
                objective=data.objective,
                status="Running",
                plan=[],
                events=[],
                requests=0,
            ),
        )
        record = await find(request, identity, created["id"])
        db = request.app.state.db
        start = time.perf_counter()

        async def notify():
            if not (
                await db.studio.update_one(
                    {
                        "_id": record["_id"],
                        "owner": record["owner"],
                        "rev": record["rev"],
                    },
                    {"$set": {"data": record["data"]}},
                )
            ).matched_count:
                raise HTTPException(409)

        try:
            async with asyncio.timeout(44):
                await agent45.execute(
                    request.app.state.settings,
                    db,
                    record,
                    identity[0]["profile"],
                    data.allowed,
                    shared,
                    data.ai,
                    data.permit,
                    notify,
                )
        except TimeoutError:
            record["data"].update(status="Timed out", error="Retry with fewer tools.")
        except asyncio.CancelledError:
            record["data"].update(status="Interrupted")
            await notify()
            raise
        record["data"]["duration_ms"] = round((time.perf_counter() - start) * 1000)
        return await save(request, record)


@router.post("/reports")
async def report(request: Request, identity: Identity):
    data = await weekly(request.app.state.db, identity[0]["_id"])
    return await create(
        request,
        identity,
        "document",
        "Weekly career progress",
        dict(body=data, tag="Learning progress report", stage="Classic", related=""),
    )


def safe_destination(value):
    try:
        url = urlsplit(value)
        return (
            url.scheme == "https"
            and bool(url.hostname)
            and not url.username
            and not url.password
            and not any(c.isspace() for c in value)
        )
    except ValueError:
        return False


@router.post("/packages")
async def package(data: Package, request: Request, identity: Identity):
    if (
        (data.action == "composer" and not data.recipient)
        or any(c in data.subject for c in "\r\n\x00")
        or "\x00" in data.message
    ):
        raise HTTPException(422)
    app = await find(request, identity, data.application)
    if app["kind"] != "application":
        raise HTTPException(404)
    destination = app["data"].get("link", "")
    if data.action == "application page" and not safe_destination(destination):
        raise HTTPException(422)
    if not set(data.snapshots) <= set(data.documents):
        raise HTTPException(422)
    attachments = []
    for docid in dict.fromkeys(data.documents):
        document = await find(request, identity, docid)
        if document["kind"] != "document":
            raise HTTPException(404)
        d = document["data"]
        selected = data.snapshots.get(docid)
        if selected is not None:
            versions = d.get("snapshots", [])
            if not 0 <= selected < len(versions):
                raise HTTPException(422)
            d = versions[selected]
        layout = d.get("layout")
        visible = (
            {**layout, "sections": [s for s in layout["sections"] if s["visible"]]}
            if layout
            else None
        )
        attachments.append(
            dict(
                id=docid,
                rev=document["rev"],
                title=d.get("title") or document["title"],
                snapshot=selected,
                body=d.get("body", "")
                if not visible
                else "\n\n".join(
                    s["title"] + "\n" + s["text"] for s in visible["sections"]
                ),
                stage=d.get("stage", "Classic"),
                layout=visible,
            )
        )
    payload = data.model_dump(exclude={"documents", "snapshots", "application"}) | dict(
        application=app["_id"],
        application_rev=app["rev"],
        job=app["title"],
        destination=destination,
        attachments=attachments,
    )
    return await create(
        request,
        identity,
        "package45",
        data.subject,
        dict(
            payload=payload,
            digest=fingerprint(payload),
            stage="Pending",
            expires=int(time.time()) + 1800,
            audit=[{"action": "Prepared", "at": int(time.time())}],
        ),
    )


async def valid_package(request, identity, rid):
    r = await find(request, identity, rid)
    if r["kind"] != "package45":
        raise HTTPException(404)
    return r


async def current_versions(request, identity, r):
    data = r["data"]
    payload = data["payload"]
    if data["expires"] <= int(time.time()) or fingerprint(payload) != data["digest"]:
        raise HTTPException(409)
    pairs = [(payload["application"], payload["application_rev"])] + [
        (a["id"], a["rev"]) for a in payload["attachments"]
    ]
    for rid, rev in pairs:
        item = await find(request, identity, rid)
        if item["rev"] != rev:
            raise HTTPException(409)


@router.post("/packages/{rid}/decision")
async def decide(rid: str, data: Decision, request: Request, identity: Identity):
    r = await valid_package(request, identity, rid)
    state = r["data"]
    if r["rev"] != data.revision or state["stage"] not in ("Pending", "Approved"):
        raise HTTPException(409)
    if data.decision == "Approve":
        if state["stage"] != "Pending":
            raise HTTPException(409)
        await current_versions(request, identity, r)
    state["stage"] = {
        "Approve": "Approved",
        "Reject": "Rejected",
        "Request changes": "Changes requested",
        "Cancel": "Cancelled",
    }[data.decision]
    state["audit"].append({"action": data.decision, "at": int(time.time())})
    return await save(request, r)


async def handoff(payload):
    if payload["action"] == "composer":
        # Draft links contain no attachments. Users attach the reviewed files.
        return (
            "mailto:"
            + quote(payload["recipient"], safe="@")
            + "?subject="
            + quote(payload["subject"])
            + "&body="
            + quote(payload["message"])
        )
    if not safe_destination(payload["destination"]):
        raise HTTPException(422)
    return payload["destination"]


@router.post("/packages/{rid}/handoff")
async def open_package(rid: str, rev: int, request: Request, identity: Identity):
    r = await valid_package(request, identity, rid)
    state = r["data"]
    if r["rev"] != rev or state["stage"] != "Approved":
        raise HTTPException(409)
    await current_versions(request, identity, r)
    state["stage"] = "Handoff authorized"
    state["audit"].append({"action": "Authorization consumed", "at": int(time.time())})
    await save(request, r)
    try:
        url = await handoff(state["payload"])
    except Exception:
        state["stage"] = "Handoff failed"
        state["audit"].append({"action": "Handoff failed", "at": int(time.time())})
        await save(request, r)
        raise HTTPException(503) from None
    state["stage"] = "Handed off"
    state["audit"].append(
        {"action": "Assisted handoff prepared", "at": int(time.time())}
    )
    await save(request, r)
    return {"url": url, "action": state["payload"]["action"]}


@router.get("/packages/{rid}/attachments/{index}")
async def attachment(rid: str, index: int, request: Request, identity: Identity):
    r = await valid_package(request, identity, rid)
    items = r["data"]["payload"]["attachments"]
    if not 0 <= index < len(items):
        raise HTTPException(404)
    item = items[index]
    return download(item["title"], item)
