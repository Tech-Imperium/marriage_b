from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def get_or_create_chat(*, db, user_a: str, user_b: str) -> dict[str, Any]:
    ids = sorted([ObjectId(user_a), ObjectId(user_b)], key=lambda x: str(x))
    existing = await db.chats.find_one({"user_ids": ids})
    if existing:
        return {"id": str(existing["_id"]), "userIds": [str(x) for x in existing["user_ids"]]}

    doc = {"user_ids": ids, "created_at": _now(), "updated_at": _now()}
    res = await db.chats.insert_one(doc)
    return {"id": str(res.inserted_id), "userIds": [str(x) for x in ids]}


async def post_message(
    *,
    db,
    chat_id: str,
    sender_user_id: str,
    text: str,
) -> dict[str, Any]:
    doc = {
        "chat_id": ObjectId(chat_id),
        "sender_user_id": ObjectId(sender_user_id),
        "text": text,
        "created_at": _now(),
    }
    res = await db.messages.insert_one(doc)
    await db.chats.update_one(
        {"_id": ObjectId(chat_id)}, {"$set": {"updated_at": _now()}}
    )
    doc["_id"] = res.inserted_id
    return _public_message(doc)


def _public_message(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "chatId": str(doc["chat_id"]),
        "senderUserId": str(doc["sender_user_id"]),
        "text": doc.get("text", ""),
        "createdAt": doc.get("created_at").isoformat() if doc.get("created_at") else None,
    }


async def list_messages(*, db, chat_id: str, limit: int = 50) -> list[dict[str, Any]]:
    cursor = (
        db.messages.find({"chat_id": ObjectId(chat_id)})
        .sort("created_at", -1)
        .limit(max(1, min(limit, 200)))
    )
    out: list[dict[str, Any]] = []
    async for doc in cursor:
        out.append(_public_message(doc))
    # Return ascending for UI convenience.
    return list(reversed(out))

