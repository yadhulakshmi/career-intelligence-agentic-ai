from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
    model_validator,
)

Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Required = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
Password = Annotated[SecretStr, Field(min_length=12, max_length=128)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Input):
    email: EmailStr
    password: Password


class Change(Input):
    current: Password
    replacement: Password


class Preferences(Input):
    theme: Literal["system", "dark", "light"] = "system"


class Skill(Input):
    name: Required
    category: Required
    level: Literal["Unrated", "Beginner", "Intermediate", "Advanced", "Expert"]
    source: str | None = Field(None, pattern=r"^[0-9a-f]{32}$")
    key: Text = ""
    months: int | None = Field(None, ge=0, le=960)


class Profile(Input):
    name: Text = ""
    location: Text = ""
    status: Text = ""
    role: Text = ""
    level: Text = ""
    years: int | None = Field(None, ge=0, le=80)
    qualification: Text = ""
    field: Text = ""
    institution: Text = ""
    graduation: int | None = Field(None, ge=1900, le=2100)
    certifications: Text = ""
    skills: list[Skill] = Field(default_factory=list, max_length=50)
    target: Text = ""
    industry: Text = ""
    interests: Text = ""
    objective: Text = ""
    arrangement: Text = ""
    hours: int | None = Field(None, ge=1, le=168)
    format: Text = ""
    timeline: Text = ""
    priorities: Text = ""
    budget: Text = ""
    step: int = Field(0, ge=0, le=5)
    complete: bool = False

    @model_validator(mode="after")
    def progress(self):
        groups = [
            (self.name, self.status, self.level),
            (self.qualification,),
            (),
            (self.target, self.arrangement),
            (self.hours, self.format, self.timeline),
        ]
        if (
            self.complete
            and self.step != 5
            or any(not all(g) for g in groups[: self.step])
        ):
            raise ValueError("Incomplete step")
        return self


class Account(BaseModel):
    email: EmailStr
    profile: Profile
    preferences: Preferences
    csrf: str
    expires: int
