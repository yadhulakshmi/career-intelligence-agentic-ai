from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from .account import Input, Required

Short = Annotated[str, StringConstraints(max_length=200)]
Body = Annotated[str, StringConstraints(max_length=12000)]


class Section(Input):
    title: Short
    text: Body
    visible: bool = True


class Layout(Input):
    sections: list[Section] = Field(default_factory=list, max_length=16)
    paper: Literal["A4", "Letter"] = "A4"
    margin: Literal["Normal", "Compact"] = "Normal"


class Item(Input):
    autosave: bool = False
    zone: str = Field(default="", max_length=80, pattern=r"^[a-zA-Z0-9_+/-]*$")
    layout: Layout | None = None
    manual_submission: bool = False
    kind: Literal[
        "memory",
        "lesson",
        "document",
        "goal",
        "application",
        "task",
        "feedback",
        "roadmap",
        "approval",
    ]
    title: Required
    body: Body = ""
    tag: Short = ""
    stage: Short = ""
    due: Short = ""
    link: Annotated[str, StringConstraints(max_length=350)] = ""
    related: Short = ""
    frequency: Literal["Once", "Daily", "Weekly", "Monthly"] = "Once"
    offset: int = Field(default=0, ge=-840, le=840)
    enabled: bool = False
    permit: bool = False
    limit: int = Field(5, ge=1, le=30)


class Record(BaseModel):
    mongo_id: str = Field(alias="_id")
    owner: str
    kind: str
    title: str
    created: int
    modified: int
    rev: int
    data: dict


class Exam(Input):
    ai_consent: bool = False
    document_ids: list[Annotated[str, Field(pattern=r"^[a-f0-9]{32}$")]] = Field(
        default_factory=list, max_length=4
    )
    lesson_id: str | None = None
    role: Short = ""
    topic: Required
    mode: Literal["MCQ", "Descriptive", "Scenario", "Coding", "Interview", "Behavioral"]
    scope: Literal["Topic", "Module", "Syllabus"]
    count: int = Field(ge=1, le=10)
    minutes: int = Field(ge=1, le=120)
    difficulty: Literal["Beginner", "Intermediate", "Advanced", "Adaptive"]


class Answers(Input):
    responses: list[Body] = Field(max_length=10)
    flags: list[bool] = Field(max_length=10)
    submit: bool = False
