from datetime import datetime, timezone

from fastapi import HTTPException

from app.models.account import Session, User
from app.schemas.conversation import Conversation
from app.schemas.job import Saved
from app.schemas.resume import Stored
from app.schemas.studio import Record


def now():
    return datetime.now(timezone.utc)


async def prepare(db):
    # Check every collection before issuing any DDL.
    names = set(await db.list_collection_names())
    if names - {"users", "sessions", "resumes", "jobs", "chats", "studio"}:
        raise RuntimeError("Unexpected project collections")
    for name, model in [
        ("users", User),
        ("sessions", Session),
        ("resumes", Stored),
        ("jobs", Saved),
        ("chats", Conversation),
        ("studio", Record),
    ]:
        if name in names:
            expected = (
                {"email_1": ("email", "unique", True)}
                if name == "users"
                else {
                    "expires_1": ("expires", "expireAfterSeconds", 0),
                    "owner_1": ("owner", "unique", False),
                }
            )
            if name in ("resumes", "jobs", "chats", "studio"):
                expected = {"owner_1": ("owner", "unique", False)}
            for index, spec in (await db[name].index_information()).items():
                if index == "_id_":
                    continue
                if index not in expected:
                    raise RuntimeError("Unexpected project index")
                field, option, value = expected[index]
                if (
                    spec["key"] != [(field, 1)]
                    or spec.get(option, False if option == "unique" else None) != value
                    or any(
                        k in spec
                        for k in ("partialFilterExpression", "sparse", "collation")
                    )
                ):
                    raise RuntimeError("Incompatible project index")
            emails = set()
            async for doc in db[name].find({}):
                try:
                    record = model.model_validate(doc, extra="forbid", strict=True)
                    if name == "users":
                        if (
                            doc["email"] != doc["email"].lower()
                            or doc["email"] in emails
                        ):
                            raise ValueError()
                        emails.add(doc["email"])
                    if set(doc) != set(record.model_dump(by_alias=True)):
                        raise ValueError()
                    if name == "users" and not doc["password_hash"].startswith(
                        "$argon2id$"
                    ):
                        raise ValueError()
                except ValueError:
                    raise RuntimeError("Unexpected project document schema") from None
    await db.users.create_index("email", unique=True)
    await db.sessions.create_index("expires", expireAfterSeconds=0)
    await db.sessions.create_index("owner")
    await db.studio.create_index("owner")
    await db.chats.create_index("owner")
    await db.jobs.create_index("owner")
    await db.resumes.create_index("owner")


async def update(db, user, values):
    result = await db.users.update_one(
        {"_id": user["_id"], "revision": user["revision"]},
        {"$set": {**values, "updated": now()}},
    )
    if not result.matched_count:
        raise HTTPException(401)
