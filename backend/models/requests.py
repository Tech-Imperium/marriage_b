from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from bson import ObjectId

RequestStatus = Literal["pending", "accepted", "declined", "withdrawn"]


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def send_request(
    *,
    db,
    from_user_id: str,
    to_user_id: str,
    message: str | None = None,
) -> dict[str, Any]:
    doc = {
        "from_user_id": ObjectId(from_user_id),
        "to_user_id": ObjectId(to_user_id),
        "message": message,
        "status": "pending",
        "created_at": _now(),
        "updated_at": _now(),
    }
    await db.requests.update_one(
        {"from_user_id": doc["from_user_id"], "to_user_id": doc["to_user_id"]},
        {"$setOnInsert": doc},
        upsert=True,
    )
    saved = await db.requests.find_one(
        {"from_user_id": doc["from_user_id"], "to_user_id": doc["to_user_id"]}
    )
    return _public_request(saved)


def _public_request(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "fromUserId": str(doc["from_user_id"]),
        "toUserId": str(doc["to_user_id"]),
        "message": doc.get("message"),
        "status": doc.get("status"),
        "createdAt": doc.get("created_at").isoformat() if doc.get("created_at") else None,
        "updatedAt": doc.get("updated_at").isoformat() if doc.get("updated_at") else None,
    }


async def list_received(*, db, user_id: str) -> list[dict[str, Any]]:
    cursor = db.requests.find({"to_user_id": ObjectId(user_id)}).sort("created_at", -1)
    out: list[dict[str, Any]] = []
    async for doc in cursor:
        out.append(_public_request(doc))
    return out


async def list_sent(*, db, user_id: str) -> list[dict[str, Any]]:
    cursor = db.requests.find({"from_user_id": ObjectId(user_id)}).sort("created_at", -1)
    out: list[dict[str, Any]] = []
    async for doc in cursor:
        out.append(_public_request(doc))
    return out


async def update_status(
    *,
    db,
    request_id: str,
    user_id: str,
    status: RequestStatus,
) -> dict[str, Any]:
    rid = ObjectId(request_id)
    uid = ObjectId(user_id)
    doc = await db.requests.find_one({"_id": rid})
    if not doc:
        raise ValueError("Request not found")

    # Only participants can update.
    if doc["from_user_id"] != uid and doc["to_user_id"] != uid:
        raise PermissionError("Not allowed")

    await db.requests.update_one(
        {"_id": rid}, {"$set": {"status": status, "updated_at": _now()}}
    )
    saved = await db.requests.find_one({"_id": rid})
    return _public_request(saved)

