from __future__ import annotations

from typing import Any, Optional

from bson import ObjectId


async def list_profiles(
    *,
    db,
    current_user_id: str,
    age_min: Optional[int] = None,
    age_max: Optional[int] = None,
    religion: Optional[str] = None,
    location: Optional[str] = None,
    education: Optional[str] = None,
    verified_only: bool = False,
    limit: int = 50,
) -> list[dict[str, Any]]:
    # This project’s frontend uses “sample” explore profiles. We back it with user+profile data.
    # For now, we treat "verified" as having uploaded identity video.
    q: dict[str, Any] = {"user_id": {"$ne": ObjectId(current_user_id)}}

    if religion:
        q["religion"] = {"$regex": f"^{religion}$", "$options": "i"}
    if location:
        q["location"] = {"$regex": location, "$options": "i"}
    if education:
        q["education"] = {"$regex": education, "$options": "i"}
    if verified_only:
        q["video"] = {"$exists": True, "$ne": None}

    # Age filtering would require DOB -> age computation; store DOB and filter client-side for now.
    # If you want server-side age filters, we can add DOB range queries.

    cursor = (
        db.profiles.find(q)
        .sort("updated_at", -1)
        .limit(max(1, min(limit, 200)))
    )

    out: list[dict[str, Any]] = []
    async for p in cursor:
        u = await db.users.find_one({"_id": p["user_id"]})
        if not u:
            continue
        out.append(
            {
                "userId": str(p["user_id"]),
                "name": u.get("full_name", ""),
                "location": p.get("location"),
                "profession": p.get("profession"),
                "education": p.get("education"),
                "religion": p.get("religion"),
                "height": p.get("height"),
                "verified": bool(p.get("video")),
                "profilePic": p.get("profile_pic"),
                "dob": p.get("dob"),
            }
        )
    return out

