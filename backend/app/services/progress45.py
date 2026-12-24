from collections import Counter
from datetime import datetime, timezone
from time import time


async def weekly(db, owner):
    now = int(time())
    rows = (
        await db.studio.find(
            {
                "owner": owner,
                "kind": {
                    "$in": [
                        "lesson",
                        "exam",
                        "goal",
                        "task",
                        "interview44",
                        "application",
                        "roadmap",
                        "agent45",
                    ]
                },
                "modified": {"$gte": now - 7 * 86400},
            },
            {
                "kind": 1,
                "title": 1,
                "data.finished": 1,
                "data.score": 1,
                "data.stage": 1,
                "data.questions.topic": 1,
                "data.questions.score": 1,
                "data.turns": 1,
                "data.matches": 1,
                "data.moves": 1,
            },
        )
        .limit(100)
        .to_list(100)
    )
    tally = Counter(r["kind"] for r in rows)
    exams = [
        r["data"] for r in rows if r["kind"] == "exam" and r["data"].get("finished")
    ]
    weak = Counter(
        q["topic"] for e in exams for q in e["questions"] if q.get("score", 100) < 70
    )
    milestones = [
        r["title"]
        for r in rows
        if r["kind"] == "goal" and r["data"].get("stage") == "Done"
    ]
    applications = Counter(
        r["data"].get("stage", "Saved") for r in rows if r["kind"] == "application"
    )
    owner_row = await db.users.find_one({"_id": owner}, {"profile.skills": 1}) or {}
    skills = [x["name"] for x in owner_row.get("profile", {}).get("skills", [])]
    saved_jobs = await db.jobs.count_documents(
        {
            "owner": owner,
            "created": {"$gte": datetime.fromtimestamp(now - 7 * 86400, timezone.utc)},
        }
    )
    return "\n".join(
        [
            "Weekly career progress · records updated in the last seven days",
            f"Study notes {tally['lesson']} · roadmaps {tally['roadmap']} · interview sessions {tally['interview44']}",
            "Assessment mean: "
            + (
                f"{sum(e['score'] for e in exams) / len(exams):.0f}% across {len(exams)} completed attempts"
                if exams
                else "No completed attempt in this period"
            ),
            "Revision priorities: "
            + (
                ", ".join(f"{topic} ({n} below 70)" for topic, n in weak.most_common(5))
                or "No scored gaps recorded"
            ),
            "Completed milestones: " + (", ".join(milestones[:10]) or "None recorded"),
            "Current confirmed inventory: "
            + (", ".join(skills[:30]) or "None recorded")
            + ". Historical skill growth is unavailable.",
            f"Saved job analyses this week: {saved_jobs}",
            "Applications updated: "
            + (", ".join(f"{key} {n}" for key, n in applications.items()) or "None"),
            "Next step: "
            + (
                "Review "
                + weak.most_common(1)[0][0]
                + " and retake a short assessment."
                if weak
                else "Choose a role requirement and complete a focused practice assessment."
            ),
        ]
    )
