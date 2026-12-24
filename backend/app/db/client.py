from pymongo import AsyncMongoClient

from app.core.config import Settings


def connect(settings: Settings):
    return AsyncMongoClient(
        settings.mongo_uri.get_secret_value(),
        tz_aware=True,
        serverSelectionTimeoutMS=2500,
        timeoutMS=3000,
    )
