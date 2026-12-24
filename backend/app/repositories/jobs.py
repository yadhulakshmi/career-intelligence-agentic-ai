from fastapi import HTTPException

from app.schemas.job import Saved


async def history(db, owner):
    return [
        Saved.model_validate(j)
        async for j in db.jobs.find({"owner": owner}).sort("created", -1)
    ]


async def delete(db, owner, jid):
    if not (await db.jobs.delete_one({"owner": owner, "_id": jid})).deleted_count:
        raise HTTPException(404)


async def save(db, record):
    await db.jobs.insert_one(record.model_dump(by_alias=True))
