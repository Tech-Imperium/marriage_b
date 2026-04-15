from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def add_favourite(*, db, user_id: str, profile_user_id: str) -> None:
    await db.favourites.update_one(
        {"user_id": ObjectId(user_id), "profile_user_id": ObjectId(profile_user_id)},
        {"$setOnInsert": {"created_at": _now()}},
        upsert=True,
    )


async def remove_favourite(*, db, user_id: str, profile_user_id: str) -> None:
    await db.favourites.delete_one(
        {"user_id": ObjectId(user_id), "profile_user_id": ObjectId(profile_user_id)}
    )


async def list_favourites(*, db, user_id: str) -> list[dict[str, Any]]:
    cursor = db.favourites.find({"user_id": ObjectId(user_id)}).sort("created_at", -1)
    out: list[dict[str, Any]] = []
    async for doc in cursor:
        out.append(
            {
                "profileUserId": str(doc["profile_user_id"]),
                "createdAt": doc.get("created_at").isoformat()
                if doc.get("created_at")
                else None,
            }
        )
    return out

