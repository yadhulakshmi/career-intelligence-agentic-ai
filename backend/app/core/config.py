from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_prefix="CGT_", hide_input_in_errors=True
    )
    mongo_uri: SecretStr = SecretStr("mongodb://127.0.0.1:27017")
    provider: Literal["groq", "loopback"] = "groq"
    llm_key: SecretStr = SecretStr("")
    llm_model: str = "openai/gpt-oss-20b"
    retrieval_limit: int = Field(4, ge=1, le=8)
    testing: bool = False
    upload_bytes: int = Field(5 * 1024 * 1024, ge=1024, le=10 * 1024 * 1024)
    document_pages: int = Field(5, ge=1, le=10)
    image_side: int = Field(4500, ge=500, le=6000)
    image_pixels: int = Field(12000000, ge=100000, le=20000000)
    text_limit: int = Field(50000, ge=500, le=100000)
    process_seconds: int = Field(45, ge=5, le=90)
    secure: bool = False
    origin: str = Field(
        "http://127.0.0.1:5174", pattern=r"^https?://[a-zA-Z0-9.-]+(:[0-9]+)?$"
    )
    session_seconds: int = Field(28800, ge=60, le=86400)
    attempt_limit: int = Field(10, ge=3, le=30)
    port: int = Field(8001, gt=0, le=65535)

    @property
    def db_name(self):
        return (
            "career_growth_tracker_ai_test"
            if self.testing
            else "career_growth_tracker_ai_dev"
        )

    @property
    def cookie(self):
        return "__Host-cgt" if self.secure else "cgt"
