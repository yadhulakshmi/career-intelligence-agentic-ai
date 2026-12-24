from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.account import Input, Required


class Line(BaseModel):
    text: str
    page: int
    section: str = "Summary"
    box: list[int] | None = None
    heading: bool = False


class Finding(BaseModel):
    kind: str
    value: str
    line: int
    method: str
    category: str = ""
    key: str = ""
    correction: str | None = None
    decision: Literal["pending", "confirmed", "rejected"] = "pending"


class Document(BaseModel):
    lines: list[Line]
    pages: int
    method: str
    warnings: list[str] = Field(default_factory=list)


class Analysis(Document):
    findings: list[Finding]
    sections: list[str]
    pipeline: str


class Resume(Analysis):
    id: str
    format: str
    size: int
    created: datetime
    updated: datetime
    status: Literal["complete"] = "complete"


class Stored(Resume):
    owner: str
    mongo_id: str = Field(alias="_id")


class Summary(BaseModel):
    id: str
    created: datetime
    format: str
    status: str
    extracted: int
    confirmed: int


class Review(Input):
    index: int = Field(ge=0)
    decision: Literal["confirmed", "rejected", "pending"]
    correction: Required | None = None
