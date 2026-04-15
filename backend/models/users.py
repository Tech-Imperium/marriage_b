from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId

from .config import Settings
from .security import create_access_token, hash_password, verify_password


class AuthError(Exception):
    pass


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
    # Never expose password hash.
    return {
        "id": str(user["_id"]),
        "fullName": user.get("full_name", ""),
        "username": user.get("username", ""),
        "email": user.get("email", ""),
        "phone": user.get("phone", ""),
        "profileFor": user.get("profile_for", ""),
        "createdAt": user.get("created_at").isoformat() if user.get("created_at") else None,
    }


async def create_user(
    *,
    db,
    full_name: str,
    username: str,
    email: str,
    phone: str,
    password: str,
    profile_for: str,
) -> dict[str, Any]:
    doc = {
        "full_name": full_name,
        "username": username,
        "email": email.lower(),
        "phone": phone,
        "password_hash": hash_password(password),
        "profile_for": profile_for,
        "created_at": _now(),
        "updated_at": _now(),
        "is_active": True,
    }
    try:
        res = await db.users.insert_one(doc)
    except Exception as e:
        # Duplicate keys will surface from Mongo; keep message generic.
        raise AuthError("User already exists") from e
    doc["_id"] = res.inserted_id
    return _public_user(doc)


async def find_user_by_email(*, db, email: str) -> Optional[dict[str, Any]]:
    return await db.users.find_one({"email": email.lower()})


async def find_user_by_id(*, db, user_id: str) -> Optional[dict[str, Any]]:
    try:
        oid = ObjectId(user_id)
    except Exception:
        return None
    return await db.users.find_one({"_id": oid})


async def authenticate_user(*, db, email: str, password: str) -> dict[str, Any]:
    user = await find_user_by_email(db=db, email=email)
    if not user or not user.get("is_active", True):
        raise AuthError("Invalid credentials")
    if not verify_password(password, user["password_hash"]):
        raise AuthError("Invalid credentials")
    return user


async def login(
    *,
    db,
    settings: Settings,
    email: str,
    password: str,
) -> dict[str, Any]:
    user = await authenticate_user(db=db, email=email, password=password)
    token = create_access_token(settings=settings, subject=str(user["_id"]))
    return {"accessToken": token, "user": _public_user(user)}

