import hashlib
import secrets
from collections import deque
from time import monotonic

from anyio import CapacityLimiter, to_thread
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import HTTPException

hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_urlsafe())
limiter = CapacityLimiter(3)
attempts = {}


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


async def hash_password(password):
    return await to_thread.run_sync(hasher.hash, password, limiter=limiter)


async def verify(stored, password):
    try:
        await to_thread.run_sync(hasher.verify, stored, password, limiter=limiter)
    except VerificationError:
        raise HTTPException(401) from None


def throttle(key, limit):
    stamp = monotonic()
    for k in list(attempts):
        if attempts[k][-1] <= stamp - 300:
            del attempts[k]
    bucket = attempts.setdefault(key, deque())
    while bucket and bucket[0] <= stamp - 300:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(429, headers={"Retry-After": "300"})
    bucket.append(stamp)
