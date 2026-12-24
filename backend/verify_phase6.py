"""Opt-in integration probes. Use only fictional data and the isolated database."""

import argparse
import asyncio
import os
import secrets
import time

import httpx

os.environ["CGT_TESTING"] = "true"
from app.main import app, config
from app.services.career import parse


async def probe(client, live, jobs, retry):
    if jobs:
        listings = (await client.get("studio/openings")).json()
        for listing in listings:
            required, preferred = parse(listing["description"])
            skills = required + preferred
            if not skills or listing["stale"]:
                continue
            profile = dict(
                skills=[dict(name=skills[0], category="Other", level="Intermediate")]
            )
            (await client.put("profile", json=profile)).raise_for_status()
            result = (
                (
                    await client.post(
                        "automation/match", json={"listing": listing["url"]}
                    )
                )
                .raise_for_status()
                .json()
            )
            assert skills[0] in result["matched"]
            assert set(result["missing_required"]) == set(required) - set(
                result["matched"]
            )
            print(
                "Verified Remotive match",
                len(listings),
                "listings",
                len(required),
                "required",
                len(preferred),
                "preferred",
                len(result["matched"]),
                "matched",
                len(result["missing_required"]),
                "missing required",
            )
            break
        else:
            print("No fresh listing with recognized terms")
    if not live and not retry:
        return
    if config.provider != "groq" or not config.llm_key.get_secret_value():
        print("Groq unavailable")
        return
    if live and not await private_probe(client):
        return
    if live or "interview" in retry:
        session = (
            (
                await client.post(
                    "interviews",
                    json=dict(
                        role="Developer",
                        topic="React",
                        format="Technical",
                        level="Intermediate",
                        experience="Entry",
                        minutes=5,
                    ),
                )
            )
            .raise_for_status()
            .json()
        )
        response = (
            (
                await client.post(
                    "interviews/" + session["id"] + "/answer",
                    json=dict(
                        revision=1,
                        ai=True,
                        consent=True,
                        text="I keep the minimal state in the parent component, derive the filtered list on render and test the visible rows after changing the filter.",
                    ),
                )
            )
            .raise_for_status()
            .json()
        )
        feedback = response["data"]["turns"][0]
        print(
            "Interview",
            feedback.get("feedback_type"),
            feedback.get("review_status", ""),
        )
        if "rate" in feedback.get("review_status", ""):
            return
    for lang, level, fmt in [
        ("Malayalam", "Beginner", "Explanation"),
        ("English", "Advanced", "Flowchart"),
    ]:
        if not live and (fmt != "Flowchart" or "diagram" not in retry):
            continue
        result = await client.post(
            "studio/lessons/generate",
            json=dict(
                topic="React", level=level, language=lang, format=fmt, consent=True
            ),
        )
        print("Lesson", lang, level, fmt, result.status_code)
        if result.status_code == 200:
            lesson = result.json()["data"]
            print(
                "Sections",
                len(lesson["artifact"]["sections"]),
                "edges",
                len(lesson["artifact"]["edges"]),
                "Malayalam",
                any("ഀ" <= c <= "ൿ" for c in lesson["body"]),
            )
        if result.status_code in (429, 503, 504):
            break


async def private_probe(client):
    text = "A fictional Quokka rollout uses Redis for sessions. Compare counts during cutover and validate reconnect behavior."
    doc = (
        (
            await client.post(
                "personal/library",
                json=dict(title="Quokka runbook", kind="note", text=text),
            )
        )
        .raise_for_status()
        .json()
    )
    chat = (
        (await client.post("chats", json=dict(title="Fictional evidence")))
        .raise_for_status()
        .json()
    )
    start = time.monotonic()
    answer = (
        (
            await client.post(
                "chats/" + chat["id"],
                json=dict(
                    question="What does the Quokka rollout use Redis for and what checks are specified?",
                    scope="personal",
                    document_ids=[doc["id"]],
                    remote=True,
                    private_consent=True,
                ),
            )
        )
        .raise_for_status()
        .json()
    )
    print(
        "Private",
        answer["status"],
        answer["requests"],
        "requests",
        round(time.monotonic() - start, 2),
        "s",
    )
    if answer.get("evidence_selection"):
        assert answer["citations"] == ["D1"] and answer["answer"].endswith(text)
        assert answer["answer"].split(" — ")[-1] == text
        print("Exact selected excerpt verified")
    return not any(s in answer["status"] for s in ("Rate", "authentication", "Network"))


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--jobs", action="store_true")
    parser.add_argument(
        "--retry", nargs="+", choices=("interview", "diagram"), default=[]
    )
    args = parser.parse_args()
    if not (args.live or args.jobs or args.retry):
        parser.error("Select an explicit probe")
    if (
        config.db_name != "career_growth_tracker_ai_test"
        or config.mongo_uri.get_secret_value() != "mongodb://127.0.0.1:27017"
    ):
        raise RuntimeError("Unsafe database")
    async with (
        app.router.lifespan_context(app),
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test/api/v1/",
            headers={"Origin": config.origin},
        ) as client,
    ):
        db = app.state.db
        email = secrets.token_hex(16) + "@example.com"
        if await db.users.find_one({"email": email}):
            raise RuntimeError("Record conflict")
        try:
            account = (
                (
                    await client.post(
                        "auth/register",
                        json=dict(email=email, password=secrets.token_urlsafe(24)),
                    )
                )
                .raise_for_status()
                .json()
            )
            client.headers["x-csrf-token"] = account["csrf"]
            await probe(client, args.live, args.jobs, args.retry)
        finally:
            user = await db.users.find_one({"email": email})
            if user:
                for table in (db.sessions, db.studio, db.chats):
                    await table.delete_many({"owner": user["_id"]})
                await db.users.delete_one({"_id": user["_id"]})
                print("Fictional records cleaned")


if __name__ == "__main__":
    asyncio.run(main())
