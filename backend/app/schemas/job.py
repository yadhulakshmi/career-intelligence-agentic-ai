from datetime import datetime
from typing import Annotated

from pydantic import Field, StringConstraints

from app.schemas.account import Input, Required


class Job(Input):
    title: Required
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=6000)
    ]
    resume: str | None = Field(None, pattern="^[a-f0-9]{32}$")


class Analysis(Job):
    id: str
    created: datetime
    required: list[str]
    preferred: list[str]
    matched: list[str]
    similarity: float | None
    neighbors: dict[str, list[str | float]]
    evidence: dict[str, str]


class Saved(Analysis):
    owner: str
    mongo_id: str = Field(alias="_id")
