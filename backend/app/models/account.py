from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.schemas.account import Preferences, Profile


class User(BaseModel):
    id: str = Field(alias="_id")
    email: EmailStr
    password_hash: str
    revision: int = 0
    profile: Profile = Field(default_factory=Profile)
    preferences: Preferences = Field(default_factory=Preferences)
    created: datetime
    updated: datetime


class Session(BaseModel):
    digest: str = Field(alias="_id")
    owner: str
    revision: int
    csrf: str
    created: datetime
    expires: datetime
