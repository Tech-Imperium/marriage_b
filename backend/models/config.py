from __future__ import annotations

from pydantic import BaseModel


class Settings(BaseModel):
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db: str = "marriage_bureau"
    jwt_secret: str = "CHANGE_ME_DEV_ONLY"
    jwt_issuer: str = "marriage_bureau_api"
    access_token_minutes: int = 60 * 24  # 24h


def load_settings() -> Settings:
    # Keep config intentionally simple: override via environment variables.
    # Pydantic v1 BaseModel won't read env automatically without BaseSettings;
    # we keep dependencies minimal and do manual reading here.
    import os

    return Settings(
        mongodb_uri=os.getenv("MONGODB_URI", Settings().mongodb_uri),
        mongodb_db=os.getenv("MONGODB_DB", Settings().mongodb_db),
        jwt_secret=os.getenv("JWT_SECRET", Settings().jwt_secret),
        jwt_issuer=os.getenv("JWT_ISSUER", Settings().jwt_issuer),
        access_token_minutes=int(
            os.getenv("ACCESS_TOKEN_MINUTES", str(Settings().access_token_minutes))
        ),
    )

