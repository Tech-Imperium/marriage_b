from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _oid(s: str) -> ObjectId:
    return ObjectId(s)


def _public_profile(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "userId": str(doc["user_id"]),
        "gender": doc.get("gender"),
        "dob": doc.get("dob"),
        "maritalStatus": doc.get("marital_status"),
        "height": doc.get("height"),
        "weight": doc.get("weight"),
        "religion": doc.get("religion"),
        "location": doc.get("location"),
        "education": doc.get("education"),
        "profession": doc.get("profession"),
        "income": doc.get("income"),
        "interests": doc.get("interests"),
        "lifestyle": doc.get("lifestyle"),
        "diet": doc.get("diet"),
        "motherTongue": doc.get("mother_tongue"),
        "languages": doc.get("languages"),
        "partnerAgeMin": doc.get("partner_age_min"),
        "partnerAgeMax": doc.get("partner_age_max"),
        "partnerReligion": doc.get("partner_religion"),
        "partnerEducation": doc.get("partner_education"),
        "partnerLocation": doc.get("partner_location"),
        "profilePic": doc.get("profile_pic"),
        "biodata": doc.get("biodata"),
        "biodataName": doc.get("biodata_name"),
        "video": doc.get("video"),
        "updatedAt": doc.get("updated_at").isoformat() if doc.get("updated_at") else None,
    }


async def get_profile(*, db, user_id: str) -> Optional[dict[str, Any]]:
    try:
        uid = _oid(user_id)
    except Exception:
        return None
    doc = await db.profiles.find_one({"user_id": uid})
    return _public_profile(doc) if doc else None


async def upsert_profile(*, db, user_id: str, patch: dict[str, Any]) -> dict[str, Any]:
    uid = _oid(user_id)

    set_doc: dict[str, Any] = {"updated_at": _now()}
    # Accept the frontend field names; store snake_case internally where helpful.
    mapping = {
        "gender": "gender",
        "dob": "dob",
        "maritalStatus": "marital_status",
        "height": "height",
        "weight": "weight",
        "religion": "religion",
        "location": "location",
        "education": "education",
        "profession": "profession",
        "income": "income",
        "interests": "interests",
        "lifestyle": "lifestyle",
        "diet": "diet",
        "motherTongue": "mother_tongue",
        "languages": "languages",
        "partnerAgeMin": "partner_age_min",
        "partnerAgeMax": "partner_age_max",
        "partnerReligion": "partner_religion",
        "partnerEducation": "partner_education",
        "partnerLocation": "partner_location",
        "profilePic": "profile_pic",
        "biodata": "biodata",
        "biodataName": "biodata_name",
        "video": "video",
    }
    for k, v in patch.items():
        if k in mapping and v is not None:
            set_doc[mapping[k]] = v

    await db.profiles.update_one(
        {"user_id": uid},
        {"$set": set_doc, "$setOnInsert": {"user_id": uid, "created_at": _now()}},
        upsert=True,
    )
    doc = await db.profiles.find_one({"user_id": uid})
    return _public_profile(doc)

