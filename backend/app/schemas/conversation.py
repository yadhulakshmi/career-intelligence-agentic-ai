from pydantic import BaseModel, Field


class Conversation(BaseModel):
    id: str
    mongo_id: str = Field(alias="_id")
    owner: str
    title: str
    turns: list[dict]
