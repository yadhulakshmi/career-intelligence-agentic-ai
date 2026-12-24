import asyncio
import calendar
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from anyio import to_thread

from .discovery import feed, filter_jobs
from .guide import blocked, clean
from .knowledge import retrieve
from .progress45 import weekly


def zoned_start(wall, zone):
    # The UI encodes local clock fields as a UTC timestamp without applying an offset.
    local = datetime.fromtimestamp(wall, timezone.utc).replace(tzinfo=ZoneInfo(zone))
    return int(local.timestamp())


def advance(start, frequency, offset, now, anchor=None, zone="", wall=None):
    if frequency == "Once":
        return 0
    if zone:
        tz = ZoneInfo(zone)
        original = datetime.fromtimestamp(wall, timezone.utc).replace(tzinfo=tz)
        today = datetime.fromtimestamp(max(start, now), tz)
        if frequency == "Monthly":
            months = (today.year - original.year) * 12 + today.month - original.month
            for n in (months, months + 1):
                year, month = divmod(original.month - 1 + n, 12)
                year += original.year
                month += 1
                candidate = original.replace(
                    year=year,
                    month=month,
                    day=min(original.day, calendar.monthrange(year, month)[1]),
                )
                if candidate.timestamp() > max(start, now):
                    return int(candidate.timestamp())
        else:
            days = 7 if frequency == "Weekly" else 1
            periods = (today.date() - original.date()).days // days
            candidate = original + timedelta(days=periods * days)
            if candidate.timestamp() <= max(start, now):
                candidate += timedelta(days=days)
            return int(candidate.timestamp())
        raise ValueError("Invalid recurrence")
    if frequency != "Monthly":
        delta = 86400 * (7 if frequency == "Weekly" else 1)
        return start + delta * max(1, (now - start) // delta + 1)
    dt = datetime.fromtimestamp(start + offset * 60, timezone.utc)
    day = datetime.fromtimestamp((anchor or start) + offset * 60, timezone.utc).day
    while start <= now:
        year = dt.year + int(dt.month == 12)
        month = dt.month % 12 + 1
        dt = dt.replace(
            year=year, month=month, day=min(day, calendar.monthrange(year, month)[1])
        )
        start = int(dt.timestamp()) - offset * 60
    return start


async def execute(db, r):
    d = r["data"]
    owner = r["owner"]
    if blocked(d["body"]):
        raise ValueError()
    if d["tag"] == "Discover jobs":
        rows = filter_jobs(await feed(), keywords=clean(d["body"]).strip())
        return (
            "\n".join(
                f"{j['title']} · Remotive · {j['url']}"
                + (" · stale" if j["stale"] else "")
                for j in rows[:8]
            )
            or "No matching remote listings"
        )
    if d["tag"] == "Research":
        hits, _, _ = await to_thread.run_sync(retrieve, clean(d["body"] or r["title"]))
        return (
            "\n".join(h["title"] + " · " + h["text"] for h in hits)
            or "Insufficient evidence"
        )
    if not d["permit"]:
        raise PermissionError()
    if d["tag"] == "Weekly report":
        return await weekly(db, owner)
    if d["tag"] == "Learning plan":
        profile = (await db.users.find_one({"_id": owner}, {"profile": 1}) or {}).get(
            "profile", {}
        )
        goals = [
            r["title"]
            async for r in db.studio.find(
                {"owner": owner, "kind": "goal", "data.stage": {"$ne": "Done"}}
            ).limit(5)
        ]
        hits, edges, _ = await to_thread.run_sync(
            retrieve, clean(d["body"] or "Weekly learning plan")
        )
        return "\n".join(
            [
                f"Available weekly hours: {profile.get('hours') or 'Not provided'}",
                f"Goals: {', '.join(goals) or 'None saved'}",
                *[h["title"] + " · " + h["text"] for h in hits[:3]],
                *[e["a"] + " " + e["rel"] + " " + e["b"] for e in edges[:3]],
            ]
        )
    if d["tag"] in ("Interview practice", "Application checklist"):
        label = (
            "interview preparation"
            if d["tag"] == "Interview practice"
            else "resume writing cover letter"
        )
        hits, _, _ = await to_thread.run_sync(retrieve, label + " " + clean(d["body"]))
        return (
            "\n".join(h["title"] + " · " + h["text"] for h in hits)
            or "No relevant guidance found"
        )
    if d["tag"] == "Follow-up":
        return (
            "\n".join(
                [
                    "Draft · Checking in about "
                    + a["title"]
                    + ". Could you share an update on next steps?"
                    async for a in db.studio.find(
                        {
                            "owner": owner,
                            "kind": "application",
                            "data.stage": {"$in": ["Applied", "Interview"]},
                        }
                    ).limit(10)
                ]
            )
            or "No active applications"
        )
    exams = [
        x
        async for x in db.studio.find(
            {"owner": owner, "kind": "exam", "data.finished": True}
        )
        .sort("modified", -1)
        .limit(20)
    ]
    if d["tag"] == "Progress":
        return (
            f"{len(exams)} recent completed attempts · "
            + str(
                sum(x["data"]["score"] for x in exams) // len(exams) if exams else "No"
            )
            + " mean score"
        )
    return (
        "\n".join(
            [
                q["topic"] + " · " + q["explanation"]
                for x in exams
                for q in x["data"]["questions"]
                if q["score"] < 70
            ][:6]
        )
        or "No missed questions recorded"
    )


async def run(db, r, manual=False):
    now = int(time.time())
    d = r["data"]
    if len(d["runs"]) >= d["limit"]:
        return False
    selector = {
        "_id": r["_id"],
        "owner": r["owner"],
        "rev": r["rev"],
        "data.lease": {"$not": {"$gt": now}},
    }
    if not manual:
        selector.update({"data.enabled": True, "data.next": {"$lte": now}})
    claim = await db.studio.update_one(
        selector, {"$set": {"data.lease": now + 90}, "$inc": {"rev": 1}}
    )
    if not claim.modified_count:
        return False
    interrupted = bool(d.get("lease"))
    start = time.perf_counter()
    try:
        result = await asyncio.wait_for(execute(db, r), 30)
        status = "Completed"
    except Exception:
        result = "Check objective and local access permission."
        status = "Failed"
    next_run = (
        d["next"]
        if manual and d["frequency"] != "Once" and d["next"] > now
        else advance(
            d["next"] or now,
            d["frequency"],
            d["offset"],
            now,
            d.get("anchor"),
            d.get("zone", ""),
            int(d["due"]),
        )
    )
    event = dict(
        at=now,
        status=status,
        missed_slot=d["next"],
        recovered=interrupted,
        mode="manual" if manual else "scheduled",
        result=result[:3000],
        ms=round((time.perf_counter() - start) * 1000, 2),
    )
    await db.studio.update_one(
        {"_id": r["_id"], "owner": r["owner"], "rev": r["rev"] + 1},
        {
            "$push": {"data.runs": event},
            "$set": {
                "modified": now,
                "data.lease": 0,
                "data.next": next_run,
                "data.enabled": bool(
                    d["enabled"] and next_run and len(d["runs"]) + 1 < d["limit"]
                ),
            },
            "$inc": {"rev": 1},
        },
    )
    return True


async def schedule(db):
    while True:
        try:
            async for r in db.studio.find(
                {
                    "kind": "task",
                    "data.enabled": True,
                    "data.next": {"$lte": int(time.time())},
                }
            ).limit(10):
                await run(db, r)
        except Exception:
            import logging

            logging.getLogger("uvicorn.error").warning("Task scan failed")
        await asyncio.sleep(30)
