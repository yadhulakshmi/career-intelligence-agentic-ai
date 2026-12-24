import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pymongo.errors import DuplicateKeyError

from app.core.security import dummy, hash_password, throttle, verify
from app.models.account import User
from app.repositories.accounts import now, update
from app.schemas.account import Account, Change, Credentials, Preferences, Profile
from app.services.auth import current, issue, public
from app.services.taxonomy import inventory

router = APIRouter(prefix="/api/v1", tags=["Account"])
Identity = Annotated[tuple, Depends(current)]


def limit(request, email):
    throttle(("ip", request.client.host), 60)
    throttle(("email", email), request.app.state.settings.attempt_limit)


@router.post("/auth/register", status_code=201)
async def register(data: Credentials, request: Request, response: Response) -> Account:
    email = data.email.lower()
    limit(request, email)
    db = request.app.state.db
    user = User(
        _id=secrets.token_hex(16),
        email=email,
        password_hash=await hash_password(data.password.get_secret_value()),
        created=now(),
        updated=now(),
    ).model_dump(by_alias=True)
    try:
        await db.users.insert_one(user)
    except DuplicateKeyError:
        raise HTTPException(409) from None
    return await issue(request, response, user)


@router.post("/auth/login")
async def login(data: Credentials, request: Request, response: Response) -> Account:
    email = data.email.lower()
    limit(request, email)
    user = await request.app.state.db.users.find_one({"email": email})
    await verify(
        user["password_hash"] if user else dummy, data.password.get_secret_value()
    )
    if not user:
        raise HTTPException(401)
    return await issue(request, response, user)


@router.get("/auth/me")
async def me(identity: Identity) -> Account:
    return public(*identity)


@router.get("/auth/session")
async def restore(request: Request) -> Account | None:
    try:
        return public(*await current(request))
    except HTTPException as exc:
        if exc.status_code == 401:
            return None
        raise


def clear(request):
    settings = request.app.state.settings
    response = Response(status_code=204)
    response.delete_cookie(
        settings.cookie, secure=settings.secure, httponly=True, samesite="strict"
    )
    return response


@router.post("/auth/logout", status_code=204)
async def logout(request: Request, identity: Identity):
    await request.app.state.db.sessions.delete_one({"_id": identity[1]["_id"]})
    return clear(request)


@router.post("/auth/password", status_code=204)
async def change(data: Change, request: Request, identity: Identity):
    user, _ = identity
    limit(request, user["email"])
    db = request.app.state.db
    await verify(user["password_hash"], data.current.get_secret_value())
    if data.current == data.replacement:
        raise HTTPException(422)
    revision = user["revision"] + 1
    await update(
        db,
        user,
        {
            "password_hash": await hash_password(data.replacement.get_secret_value()),
            "revision": revision,
        },
    )
    await db.sessions.delete_many({"owner": user["_id"], "revision": {"$lt": revision}})
    return clear(request)


@router.get("/profile")
async def profile(identity: Identity) -> Profile:
    return identity[0]["profile"]


@router.put("/profile")
async def save(data: Profile, request: Request, identity: Identity) -> Profile:
    user, _ = identity
    if user["profile"]["complete"] and not data.complete:
        raise HTTPException(422)
    data.skills = inventory(data.skills, user["profile"]["skills"])
    await update(request.app.state.db, user, {"profile": data.model_dump()})
    return data


@router.get("/preferences")
async def preferences(identity: Identity) -> Preferences:
    return identity[0]["preferences"]


@router.put("/preferences")
async def preference(
    data: Preferences, request: Request, identity: Identity
) -> Preferences:
    await update(request.app.state.db, identity[0], {"preferences": data.model_dump()})
    return data
