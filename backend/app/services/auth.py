import secrets
from datetime import timedelta

from fastapi import HTTPException, Request, Response

from app.core.security import digest
from app.models.account import Session
from app.repositories.accounts import now
from app.schemas.account import Account


def public(user, session):
    return Account(
        email=user["email"],
        profile=user["profile"],
        preferences=user["preferences"],
        csrf=session["csrf"],
        expires=int(session["expires"].timestamp()),
    )


async def issue(request: Request, response: Response, user):
    settings = request.app.state.settings
    db = request.app.state.db
    token = secrets.token_urlsafe(32)
    stamp = now()
    session = Session(
        _id=digest(token),
        owner=user["_id"],
        revision=user["revision"],
        csrf=secrets.token_urlsafe(32),
        created=stamp,
        expires=stamp + timedelta(seconds=settings.session_seconds),
    ).model_dump(by_alias=True)
    await db.sessions.insert_one(session)
    old = request.cookies.get(settings.cookie)
    if old:
        await db.sessions.delete_one({"_id": digest(old)})
    response.set_cookie(
        settings.cookie,
        token,
        max_age=settings.session_seconds,
        secure=settings.secure,
        httponly=True,
        samesite="strict",
    )
    return public(user, session)


async def current(request: Request):
    db = request.app.state.db
    token = request.cookies.get(request.app.state.settings.cookie)
    session = token and await db.sessions.find_one(
        {"_id": digest(token), "expires": {"$gt": now()}}
    )
    if not session:
        raise HTTPException(401)
    if request.method != "GET" and not secrets.compare_digest(
        session["csrf"].encode(), request.headers.get("x-csrf-token", "").encode()
    ):
        raise HTTPException(403)
    user = await db.users.find_one(
        {"_id": session["owner"], "revision": session["revision"]}
    )
    if not user:
        raise HTTPException(401)
    return user, session
