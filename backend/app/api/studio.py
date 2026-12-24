import secrets
import time
from zoneinfo import ZoneInfoNotFoundError

from fastapi import APIRouter, HTTPException, Request

from app.api.accounts import Identity
from app.schemas.studio import Answers, Exam, Item
from app.services.document_studio import WritingRequest, download, propose
from app.services.education import LessonRequest, lesson, questions
from app.services.exams import exam, grade
from app.services.tasks import zoned_start

router = APIRouter(prefix="/api/v1/studio")


def collection(req):
    return req.app.state.db.studio


def scope(identity):
    return {"owner": identity[0]["_id"]}


def public(r):
    d = r["data"].copy()
    if (
        r["kind"] == "agent45"
        and d["status"] == "Running"
        and r["modified"] < time.time() - 90
    ):
        d.update(
            status="Interrupted",
            error="This run stopped before completion. Start a new run to retry.",
        )
    if r["kind"] == "exam" and not d["finished"]:
        d["questions"] = [
            {k: q[k] for k in ("topic", "prompt", "options")} for q in d["questions"]
        ]
    return dict(
        id=r["_id"],
        kind=r["kind"],
        title=r["title"],
        created=r["created"],
        modified=r["modified"],
        rev=r["rev"],
        data=d,
    )


async def find(req, user, rid):
    r = await collection(req).find_one(dict(**scope(user), _id=rid))
    if not r:
        raise HTTPException(404)
    return r


async def save(req, r):
    rev = r["rev"]
    r.update(rev=rev + 1, modified=int(time.time()))
    if not (
        await collection(req).replace_one(
            dict(_id=r["_id"], owner=r["owner"], rev=rev), r
        )
    ).matched_count:
        raise HTTPException(409)
    return public(r)


async def create(req, user, kind, title, d):
    if await collection(req).count_documents(scope(user), limit=300) >= 300:
        raise HTTPException(409)
    now = int(time.time())
    r = dict(
        **scope(user),
        _id=secrets.token_hex(16),
        kind=kind,
        title=title,
        data=d,
        created=now,
        modified=now,
        rev=1,
    )
    await collection(req).insert_one(r)
    return public(r)


@router.get("")
async def records(request: Request, identity: Identity):
    return [
        public(r)
        async for r in collection(request)
        .find({**scope(identity), "kind": {"$ne": "knowledge"}})
        .sort("modified", -1)
    ]


def content(item, old):
    d = item.model_dump(exclude={"kind", "title", "autosave"})
    if item.kind != "document" and item.autosave or item.kind != "task" and item.zone:
        raise HTTPException(422)
    if item.kind == "document":
        if (
            item.layout
            and sum(len(s.text) + len(s.title) for s in item.layout.sections) > 12000
        ):
            raise HTTPException(422)
        d["snapshots"] = (
            (
                [
                    {
                        k: old.get(k)
                        for k in (
                            "title",
                            "body",
                            "layout",
                            "stage",
                            "tag",
                            "related",
                            "modified",
                        )
                    }
                ]
                + old.get("snapshots", [])
            )[:5]
            if old
            else []
        )
        d["versions"] = ([old["body"]] + old.get("versions", []))[:5] if old else []
        if item.autosave and old:
            now = int(time.time())
            since = old.get("autosave_since", 0)
            if now - since < 60:
                d["snapshots"] = old.get("snapshots", [])
                d["versions"] = old.get("versions", [])
            d["autosave_since"] = since if now - since < 60 else now
    if item.kind == "memory" and (not item.body.strip() or len(item.body) > 400):
        raise HTTPException(422)
    if item.kind == "approval":
        d["stage"] = "Pending"
    if item.kind == "task":
        if (
            not item.due.isdigit()
            or len(item.due) > 10
            or item.tag
            not in (
                "Research",
                "Revision",
                "Progress",
                "Follow-up",
                "Discover jobs",
                "Weekly report",
                "Learning plan",
                "Interview practice",
                "Application checklist",
            )
        ):
            raise HTTPException(422)
        if item.enabled and len(old.get("runs", [])) >= item.limit:
            raise HTTPException(409)
        next_due = int(item.due)
        if item.zone:
            try:
                next_due = zoned_start(next_due, item.zone)
            except (ValueError, ZoneInfoNotFoundError, OSError, OverflowError):
                raise HTTPException(422) from None
        same_schedule = (
            item.due == old.get("due")
            and item.zone == old.get("zone", "")
            and item.frequency == old.get("frequency")
            and (item.zone or item.offset == old.get("offset"))
        )
        if same_schedule and old.get("next"):
            next_due = old["next"]
        elif (
            same_schedule
            and old.get("runs")
            and item.frequency == "Once"
            and item.enabled
        ):
            raise HTTPException(409)
        anchor = old.get("anchor", next_due) if same_schedule else next_due
        d.update(runs=old.get("runs", []), next=next_due, anchor=anchor)
    return d


@router.post("")
async def add(item: Item, request: Request, identity: Identity):
    if item.kind == "application" and item.stage == "Applied":
        raise HTTPException(422)
    return await create(request, identity, item.kind, item.title, content(item, {}))


@router.put("/{rid}")
async def edit(rid: str, rev: int, item: Item, request: Request, identity: Identity):
    r = await find(request, identity, rid)
    if r["data"].get("lease", 0) > time.time():
        raise HTTPException(409)
    if item.kind != r["kind"] or rev != r["rev"]:
        raise HTTPException(409)
    updated = content(
        item, {**r["data"], "title": r["title"], "modified": r["modified"]}
    )
    if item.kind == "application":
        changes = r["data"].get("moves", [])
        if item.stage != r["data"].get("stage"):
            changes = [
                {
                    "from": r["data"].get("stage", ""),
                    "to": item.stage,
                    "at": int(time.time()),
                },
                *changes,
            ][:20]
        updated["moves"] = changes
    if (
        item.kind == "application"
        and item.stage == "Applied"
        and r["data"].get("stage") != "Applied"
        and not item.manual_submission
    ):
        raise HTTPException(422)
    if (
        item.kind == "application"
        and item.stage == "Applied"
        and item.manual_submission
    ):
        updated["submission"] = {"kind": "User recorded", "at": int(time.time())}
    elif item.kind == "application" and "submission" in r["data"]:
        updated["submission"] = r["data"]["submission"]
    if r["kind"] == "lesson" and "artifact" in r["data"]:
        updated["artifact"] = r["data"]["artifact"]
        updated["tag"] = r["data"]["tag"]
    r.update(title=item.title, data=updated)
    return await save(request, r)


@router.delete("/{rid}", status_code=204)
async def remove(
    rid: str, request: Request, identity: Identity, rev: int | None = None
):
    selector = {
        **scope(identity),
        "_id": rid,
        "data.lease": {"$not": {"$gt": int(time.time())}},
    }
    if rev is not None:
        selector["rev"] = rev
    if not (await collection(request).delete_one(selector)).deleted_count:
        raise HTTPException(409 if rev is not None else 404)


@router.post("/{rid}/approve")
async def approve(rid: str, rev: int, request: Request, identity: Identity):
    r = await find(request, identity, rid)
    if r["kind"] != "approval" or r["rev"] != rev or r["data"]["stage"] != "Pending":
        raise HTTPException(409)
    r["data"]["stage"] = "Approved draft"
    return await save(request, r)


async def selected_evidence(request, identity, ids, topic):
    from app.services.personal import context_hits, provider_safe

    rows = await context_hits(request.app.state.db, identity[0]["_id"], ids, topic, 3)
    if not rows:
        raise HTTPException(422)
    return {
        f"D{i + 1}": {
            "label": provider_safe(h["title"]),
            "text": provider_safe(h["text"]),
        }
        for i, h in enumerate(rows)
    }


@router.post("/lessons/generate")
async def generate_lesson(data: LessonRequest, request: Request, identity: Identity):
    args = (
        await selected_evidence(request, identity, data.document_ids, data.topic)
        if data.document_ids
        else None
    )
    result, sources = await (
        lesson(request.app.state.settings, data, args)
        if args
        else lesson(request.app.state.settings, data)
    )
    artifact = result.model_dump(exclude={"citations"}) | {"sources": sources}
    body = "\n\n".join(f"{s.heading}\n{s.text}" for s in result.sections)
    body += "".join(f"\n\n{c.prompt}\n{c.answer}" for c in result.cards)
    labels = {n.id: n.label for n in result.nodes}
    body += "".join(
        f"\n{labels[e.source]} → {labels[e.target]} ({e.label})" for e in result.edges
    )
    body += "\n\nSources\n" + "\n".join(sources)
    return await create(
        request,
        identity,
        "lesson",
        result.title,
        {
            "body": body,
            "tag": data.topic,
            "stage": data.format,
            "artifact": artifact,
        },
    )


@router.post("/exams")
async def start(cfg: Exam, request: Request, identity: Identity):
    if cfg.document_ids and not cfg.ai_consent:
        raise HTTPException(403)
    if cfg.lesson_id:
        saved = await find(request, identity, cfg.lesson_id)
        if saved["kind"] != "lesson" or saved["data"].get("tag") != cfg.topic:
            raise HTTPException(422)
    prev = await collection(request).find_one(
        {
            **scope(identity),
            "kind": "exam",
            "title": cfg.topic,
            "data.finished": True,
            "data.mode": cfg.mode,
        },
        sort=[("modified", -1)],
    )
    data = exam(cfg, int(time.time()), prev["data"]["score"] if prev else 0)
    if cfg.ai_consent:
        recent = (
            collection(request)
            .find(
                {
                    **scope(identity),
                    "kind": "exam",
                    "title": cfg.topic,
                }
            )
            .sort("modified", -1)
            .limit(4)
        )
        prior = [
            q["prompt"]
            async for row in recent
            for q in row["data"]["questions"]
            if row["data"].get("ai_consent")
        ]
        args = (
            await selected_evidence(request, identity, cfg.document_ids, cfg.topic)
            if cfg.document_ids
            else None
        )
        data["questions"] = await (
            questions(request.app.state.settings, data, prior, args)
            if args
            else questions(request.app.state.settings, data, prior)
        )
    data["deadline"] = int(time.time()) + 60 * cfg.minutes
    return await create(request, identity, "exam", cfg.topic, data)


@router.post("/{rid}/answers")
async def answer(rid: str, data: Answers, request: Request, identity: Identity):
    r = await find(request, identity, rid)
    d = r["data"]
    if r["kind"] != "exam" or d["finished"]:
        raise HTTPException(409)
    if len(data.responses) != d["count"] or len(data.flags) != d["count"]:
        raise HTTPException(422)
    expired = int(time.time()) >= d["deadline"]
    if not expired:
        d.update(responses=data.responses, flags=data.flags)
    if data.submit or expired:
        grade(d)
    return await save(request, r)


@router.post("/{rid}/run")
async def manual(rid: str, rev: int, request: Request, identity: Identity):
    from app.services.tasks import run

    r = await find(request, identity, rid)
    if (
        r["kind"] != "task"
        or r["rev"] != rev
        or not await run(request.app.state.db, r, True)
    ):
        raise HTTPException(409)
    return public(await find(request, identity, rid))


@router.get("/openings")
async def openings():
    from app.services.discovery import feed

    return await feed()


@router.get("/{rid}/docx")
async def export_document(rid: str, request: Request, identity: Identity):
    record = await find(request, identity, rid)
    if record["kind"] not in ("document", "lesson", "roadmap"):
        raise HTTPException(404)
    return download(record["title"], record["data"])


@router.post("/documents/propose")
async def propose_document(data: WritingRequest, request: Request, identity: Identity):
    requirements = []
    if data.job_id and data.action == "Tailor":
        job = await request.app.state.db.jobs.find_one(
            {**scope(identity), "_id": data.job_id}
        )
        if not job:
            raise HTTPException(404)
        requirements = job["required"][:25]
    return await propose(request.app.state.settings, data, requirements)
