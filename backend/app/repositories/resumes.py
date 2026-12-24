from fastapi import HTTPException

from app.schemas.resume import Stored


async def owned(db, owner, rid):
    doc = await db.resumes.find_one({"_id": rid, "owner": owner})
    if not doc:
        raise HTTPException(404)
    return Stored.model_validate(doc)


async def replace(db, record, previous):
    result = await db.resumes.replace_one(
        {"_id": record.id, "owner": record.owner, "updated": previous},
        record.model_dump(by_alias=True),
    )
    if not result.matched_count:
        raise HTTPException(409)
