from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from .config import Settings

# bcrypt has a 72-byte password limit and can be finicky on some Windows builds.
# pbkdf2_sha256 has no such limit and is widely compatible.
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def _normalize_password_for_bcrypt(password: str) -> str:
    """
    bcrypt truncates at 72 bytes. To support longer passwords safely,
    we pre-hash long inputs with SHA-256 before feeding into bcrypt.
    """
    pw_bytes = password.encode("utf-8")
    if len(pw_bytes) <= 72:
        return password
    import hashlib

    digest = hashlib.sha256(pw_bytes).hexdigest()
    # Mark as pre-hashed to avoid ambiguity and ensure consistent verification.
    return f"sha256:{digest}"


def hash_password(password: str) -> str:
    return pwd_context.hash(_normalize_password_for_bcrypt(password))


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(_normalize_password_for_bcrypt(password), password_hash)


def create_access_token(*, settings: Settings, subject: str) -> str:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=settings.access_token_minutes)
    payload: dict[str, Any] = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "iss": settings.jwt_issuer,
        "type": "access",
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def decode_access_token(*, settings: Settings, token: str) -> dict[str, Any]:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=["HS256"],
            issuer=settings.jwt_issuer,
        )
    except JWTError as e:
        raise ValueError("Invalid token") from e
    if payload.get("type") != "access":
        raise ValueError("Invalid token type")
    if not payload.get("sub"):
        raise ValueError("Invalid token subject")
    return payload

