from __future__ import annotations

from typing import Any, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field

from backend.models.config import Settings, load_settings
from backend.models.db import Mongo, create_mongo, ensure_indexes
from backend.models.security import decode_access_token
from backend.models.users import AuthError, create_user, login
from backend.models.profiles import get_profile, upsert_profile
from backend.models.favourites import add_favourite, list_favourites, remove_favourite
from backend.models.requests import list_received, list_sent, send_request, update_status
from backend.models.chats import get_or_create_chat, list_messages, post_message
from backend.models.explore import list_profiles


app = FastAPI(title="Marriage Bureau API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve frontend static assets (css/js/images)
app.mount("/static", StaticFiles(directory="frontend/static"), name="static")


class SignupIn(BaseModel):
    fullName: str = Field(min_length=3)
    username: str = Field(min_length=3)
    email: EmailStr
    phone: str = Field(min_length=10)
    password: str = Field(min_length=8)
    profileFor: str


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class ProfilePatch(BaseModel):
    gender: Optional[str] = None
    dob: Optional[str] = None
    maritalStatus: Optional[str] = None
    height: Optional[str] = None
    weight: Optional[str] = None
    religion: Optional[str] = None
    location: Optional[str] = None
    education: Optional[str] = None
    profession: Optional[str] = None
    income: Optional[str] = None
    interests: Optional[str] = None
    lifestyle: Optional[str] = None
    diet: Optional[str] = None
    motherTongue: Optional[str] = None
    languages: Optional[str] = None
    partnerAgeMin: Optional[str] = None
    partnerAgeMax: Optional[str] = None
    partnerReligion: Optional[str] = None
    partnerEducation: Optional[str] = None
    partnerLocation: Optional[str] = None
    profilePic: Optional[str] = None  # base64/data-url
    biodata: Optional[str] = None     # base64/data-url
    biodataName: Optional[str] = None
    video: Optional[str] = None       # base64/data-url (optional)


class FavouriteIn(BaseModel):
    profileUserId: str


class RequestIn(BaseModel):
    toUserId: str
    message: Optional[str] = None


class RequestStatusIn(BaseModel):
    status: str


class ChatStartIn(BaseModel):
    otherUserId: str


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=4000)

class AccountPatch(BaseModel):
    fullName: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None

class PasswordChangeIn(BaseModel):
    currentPassword: str
    newPassword: str = Field(min_length=8)


def get_settings() -> Settings:
    return load_settings()


def get_mongo(settings: Settings = Depends(get_settings)) -> Mongo:
    # Creating a client is cheap, but we keep it stable by caching on app.state.
    if not hasattr(app.state, "mongo"):
        app.state.mongo = create_mongo(settings)
    return app.state.mongo


async def get_current_user_id(
    authorization: Optional[str] = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_access_token(settings=settings, token=token)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid token")
    return str(payload["sub"])


@app.on_event("startup")
async def _startup() -> None:
    settings = load_settings()
    mongo = create_mongo(settings)
    app.state.mongo = mongo
    await ensure_indexes(mongo)


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"ok": True}

@app.get("/")
async def root() -> FileResponse:
    return FileResponse("frontend/index.html")


@app.get("/favicon.ico")
async def favicon() -> dict[str, Any]:
    # Avoid noisy 404s when browsers request a favicon.
    return {"ok": True}


@app.get("/login.html")
async def login_page() -> FileResponse:
    return FileResponse("frontend/login.html")


@app.get("/signup.html")
async def signup_page() -> FileResponse:
    return FileResponse("frontend/signup.html")


@app.get("/dashboard.html")
async def dashboard_page() -> FileResponse:
    return FileResponse("frontend/dashboard.html")


@app.get("/profile.html")
async def profile_page() -> FileResponse:
    return FileResponse("frontend/profile.html")


@app.get("/my-profile.html")
async def my_profile_page() -> FileResponse:
    return FileResponse("frontend/my-profile.html")


@app.get("/explore.html")
async def explore_page() -> FileResponse:
    return FileResponse("frontend/explore.html")


@app.get("/requests.html")
async def requests_page() -> FileResponse:
    return FileResponse("frontend/requests.html")


@app.get("/favourites.html")
async def favourites_page() -> FileResponse:
    return FileResponse("frontend/favourites.html")


@app.get("/chat.html")
async def chat_page() -> FileResponse:
    return FileResponse("frontend/chat.html")


@app.get("/settings.html")
async def settings_page() -> FileResponse:
    return FileResponse("frontend/settings.html")


@app.post("/auth/signup")
async def auth_signup(payload: SignupIn, mongo: Mongo = Depends(get_mongo)) -> dict[str, Any]:
    try:
        user = await create_user(
            db=mongo.db,
            full_name=payload.fullName,
            username=payload.username,
            email=str(payload.email),
            phone=payload.phone,
            password=payload.password,
            profile_for=payload.profileFor,
        )
    except AuthError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"user": user}


@app.post("/auth/login")
async def auth_login(
    payload: LoginIn,
    mongo: Mongo = Depends(get_mongo),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    try:
        return await login(
            db=mongo.db,
            settings=settings,
            email=str(payload.email),
            password=payload.password,
        )
    except AuthError as e:
        raise HTTPException(status_code=401, detail=str(e))


@app.get("/me")
async def me(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    from backend.models.users import find_user_by_id

    user = await find_user_by_id(db=mongo.db, user_id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    # Attach profile in the same “currentUser” shape used by frontend JS.
    prof = await get_profile(db=mongo.db, user_id=user_id)
    public = {
        "id": str(user["_id"]),
        "fullName": user.get("full_name", ""),
        "username": user.get("username", ""),
        "email": user.get("email", ""),
        "phone": user.get("phone", ""),
        "profileFor": user.get("profile_for", ""),
        "createdAt": user.get("created_at").isoformat() if user.get("created_at") else None,
        "profile": prof or {},
    }
    return {"user": public}


@app.patch("/account")
async def account_patch(
    payload: AccountPatch,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    updates: dict[str, Any] = {}
    if payload.fullName is not None:
        updates["full_name"] = payload.fullName
    if payload.email is not None:
        updates["email"] = str(payload.email).lower()
    if payload.phone is not None:
        updates["phone"] = payload.phone
    if updates:
        await mongo.db.users.update_one(
            {"_id": __import__("bson").ObjectId(user_id)},
            {"$set": updates},
        )
    return {"ok": True}


@app.post("/account/password")
async def account_change_password(
    payload: PasswordChangeIn,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    from backend.models.users import authenticate_user
    from backend.models.security import hash_password

    user = await mongo.db.users.find_one({"_id": __import__("bson").ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    # verify current password
    try:
        await authenticate_user(db=mongo.db, email=user["email"], password=payload.currentPassword)
    except AuthError as e:
        raise HTTPException(status_code=400, detail=str(e))
    await mongo.db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"password_hash": hash_password(payload.newPassword)}},
    )
    return {"ok": True}


@app.get("/profile")
async def profile_get(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    prof = await get_profile(db=mongo.db, user_id=user_id)
    return {"profile": prof or {}}


@app.patch("/profile")
async def profile_patch(
    patch: ProfilePatch,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    prof = await upsert_profile(db=mongo.db, user_id=user_id, patch=patch.model_dump())
    return {"profile": prof}


@app.get("/explore")
async def explore_list(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
    ageMin: Optional[int] = Query(default=None),
    ageMax: Optional[int] = Query(default=None),
    religion: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    education: Optional[str] = Query(default=None),
    verifiedOnly: bool = Query(default=False),
    limit: int = Query(default=50),
) -> dict[str, Any]:
    profiles = await list_profiles(
        db=mongo.db,
        current_user_id=user_id,
        age_min=ageMin,
        age_max=ageMax,
        religion=religion,
        location=location,
        education=education,
        verified_only=verifiedOnly,
        limit=limit,
    )
    return {"profiles": profiles}


@app.get("/favourites")
async def favourites_get(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    favs = await list_favourites(db=mongo.db, user_id=user_id)
    return {"favourites": favs}


@app.get("/favourites/details")
async def favourites_details(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    favs = await list_favourites(db=mongo.db, user_id=user_id)
    out: list[dict[str, Any]] = []
    for f in favs:
        pid = f["profileUserId"]
        u = await mongo.db.users.find_one({"_id": __import__("bson").ObjectId(pid)})
        p = await mongo.db.profiles.find_one({"user_id": __import__("bson").ObjectId(pid)})
        out.append(
            {
                "userId": pid,
                "name": u.get("full_name") if u else "",
                "location": (p or {}).get("location"),
                "profession": (p or {}).get("profession"),
                "education": (p or {}).get("education"),
                "religion": (p or {}).get("religion"),
                "height": (p or {}).get("height"),
                "profilePic": (p or {}).get("profile_pic"),
                "dob": (p or {}).get("dob"),
                "verified": bool((p or {}).get("video")),
                "addedOn": f.get("createdAt"),
                "compatibility": 80,
            }
        )
    return {"favourites": out}


@app.post("/favourites")
async def favourites_add(
    payload: FavouriteIn,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    await add_favourite(db=mongo.db, user_id=user_id, profile_user_id=payload.profileUserId)
    return {"ok": True}


@app.delete("/favourites")
async def favourites_delete(
    profileUserId: str,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    await remove_favourite(db=mongo.db, user_id=user_id, profile_user_id=profileUserId)
    return {"ok": True}


@app.get("/requests/received")
async def requests_received(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    items = await list_received(db=mongo.db, user_id=user_id)
    return {"requests": items}


@app.get("/requests/sent")
async def requests_sent(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    items = await list_sent(db=mongo.db, user_id=user_id)
    return {"requests": items}


async def _enrich_request(mongo: Mongo, req: dict[str, Any], *, other_user_id: str) -> dict[str, Any]:
    u = await mongo.db.users.find_one({"_id": __import__("bson").ObjectId(other_user_id)})
    p = await mongo.db.profiles.find_one({"user_id": __import__("bson").ObjectId(other_user_id)})
    user = {
        "userId": other_user_id,
        "name": u.get("full_name") if u else "",
        "location": (p or {}).get("location"),
        "profession": (p or {}).get("profession"),
        "profilePic": (p or {}).get("profile_pic"),
        "dob": (p or {}).get("dob"),
        "verified": bool((p or {}).get("video")),
    }
    return {
        "id": req["id"],
        "status": req.get("status"),
        "message": req.get("message"),
        "createdAt": req.get("createdAt"),
        "user": user,
    }


@app.get("/requests/received/details")
async def requests_received_details(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    items = await list_received(db=mongo.db, user_id=user_id)
    out = [await _enrich_request(mongo, r, other_user_id=r["fromUserId"]) for r in items]
    return {"requests": out}


@app.get("/requests/sent/details")
async def requests_sent_details(
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    items = await list_sent(db=mongo.db, user_id=user_id)
    out = [await _enrich_request(mongo, r, other_user_id=r["toUserId"]) for r in items]
    return {"requests": out}


@app.post("/requests")
async def requests_send(
    payload: RequestIn,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    req = await send_request(
        db=mongo.db, from_user_id=user_id, to_user_id=payload.toUserId, message=payload.message
    )
    return {"request": req}


@app.patch("/requests/{request_id}")
async def requests_update(
    request_id: str,
    payload: RequestStatusIn,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    status = payload.status
    if status not in {"pending", "accepted", "declined", "withdrawn"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    try:
        req = await update_status(
            db=mongo.db, request_id=request_id, user_id=user_id, status=status  # type: ignore[arg-type]
        )
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return {"request": req}


@app.post("/chats")
async def chats_start(
    payload: ChatStartIn,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    chat = await get_or_create_chat(db=mongo.db, user_a=user_id, user_b=payload.otherUserId)
    return {"chat": chat}


@app.get("/chats/{chat_id}/messages")
async def chats_messages(
    chat_id: str,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
    limit: int = Query(default=50),
) -> dict[str, Any]:
    # Minimal auth: message access requires you are in the chat.
    chat = await mongo.db.chats.find_one({"_id": __import__("bson").ObjectId(chat_id)})
    if not chat or __import__("bson").ObjectId(user_id) not in chat.get("user_ids", []):
        raise HTTPException(status_code=404, detail="Chat not found")
    msgs = await list_messages(db=mongo.db, chat_id=chat_id, limit=limit)
    return {"messages": msgs}


@app.post("/chats/{chat_id}/messages")
async def chats_post_message(
    chat_id: str,
    payload: MessageIn,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    chat = await mongo.db.chats.find_one({"_id": __import__("bson").ObjectId(chat_id)})
    if not chat or __import__("bson").ObjectId(user_id) not in chat.get("user_ids", []):
        raise HTTPException(status_code=404, detail="Chat not found")
    msg = await post_message(
        db=mongo.db, chat_id=chat_id, sender_user_id=user_id, text=payload.text
    )
    return {"message": msg}


# ─── AI Compatibility Score ───────────────────────────────
@app.get("/compatibility/{target_user_id}")
async def compatibility_score(
    target_user_id: str,
    user_id: str = Depends(get_current_user_id),
    mongo: Mongo = Depends(get_mongo),
) -> dict[str, Any]:
    """
    Compute an AI-based compatibility score (0-100) between the logged-in
    user and the target profile.  The score is deterministic for a given
    pair and uses weighted matching across profile fields.
    """
    import hashlib

    my_profile = await get_profile(db=mongo.db, user_id=user_id)
    target_profile = await get_profile(db=mongo.db, user_id=target_user_id)

    if not target_profile:
        raise HTTPException(status_code=404, detail="Target profile not found")

    # Fetch target user info for name
    target_user = await mongo.db.users.find_one(
        {"_id": __import__("bson").ObjectId(target_user_id)}
    )
    target_name = target_user.get("full_name", "") if target_user else ""

    mp = my_profile or {}
    tp = target_profile or {}

    # ── Category scores (0-100 each) ──────────────────
    def _str_match(a: Any, b: Any) -> bool:
        return bool(a and b and str(a).strip().lower() == str(b).strip().lower())

    def _partial_match(a: Any, b: Any) -> bool:
        return bool(a and b and str(a).strip().lower() in str(b).strip().lower())

    # 1. Religion & Values (weight 25)
    religion_score = 90 if _str_match(mp.get("religion"), tp.get("religion")) else 40
    if _str_match(mp.get("lifestyle"), tp.get("lifestyle")):
        religion_score = min(100, religion_score + 10)

    # 2. Location (weight 20)
    loc_score = 35
    if _str_match(mp.get("location"), tp.get("location")):
        loc_score = 92
    elif _partial_match(mp.get("location"), tp.get("location")):
        loc_score = 70

    # 3. Education & Career (weight 20)
    edu_score = 50
    if _str_match(mp.get("education"), tp.get("education")):
        edu_score = 88
    elif _partial_match(mp.get("education"), tp.get("education")):
        edu_score = 68
    if _str_match(mp.get("profession"), tp.get("profession")):
        edu_score = min(100, edu_score + 12)

    # 4. Family & Language (weight 15)
    family_score = 45
    if _str_match(mp.get("motherTongue"), tp.get("motherTongue")):
        family_score = 85
    if _str_match(mp.get("languages"), tp.get("languages")):
        family_score = min(100, family_score + 10)

    # 5. Interests & Lifestyle (weight 20)
    interest_score = 50
    my_interests = set(
        i.strip().lower() for i in (mp.get("interests") or "").split(",") if i.strip()
    )
    tgt_interests = set(
        i.strip().lower() for i in (tp.get("interests") or "").split(",") if i.strip()
    )
    if my_interests and tgt_interests:
        overlap = len(my_interests & tgt_interests)
        total = max(len(my_interests | tgt_interests), 1)
        interest_score = int(40 + 60 * (overlap / total))
    if _str_match(mp.get("lifestyle"), tp.get("lifestyle")):
        interest_score = min(100, interest_score + 10)

    # ── Apply a deterministic "jitter" so identical-looking profiles
    #    still get slightly different scores (seeded by user-pair hash)
    pair_seed_str = "".join(sorted([user_id, target_user_id]))
    pair_hash = int(hashlib.md5(pair_seed_str.encode()).hexdigest()[:8], 16)

    def _jitter(val: int, idx: int) -> int:
        jit = ((pair_hash >> (idx * 4)) & 0xF) - 7   # -7 to +8
        return max(20, min(100, val + jit))

    religion_score = _jitter(religion_score, 0)
    loc_score      = _jitter(loc_score, 1)
    edu_score      = _jitter(edu_score, 2)
    family_score   = _jitter(family_score, 3)
    interest_score = _jitter(interest_score, 4)

    # ── Weighted overall score ────────────────────────
    overall = int(
        religion_score * 0.25
        + loc_score * 0.20
        + edu_score * 0.20
        + family_score * 0.15
        + interest_score * 0.20
    )
    overall = max(25, min(99, overall))

    # ── Summary text ──────────────────────────────────
    if overall >= 80:
        summary = (
            f"You and {target_name or 'this person'} show outstanding compatibility! "
            f"Shared values, similar backgrounds, and aligned life goals make this a highly promising match."
        )
    elif overall >= 60:
        summary = (
            f"There is a good foundation of compatibility between you and {target_name or 'this person'}. "
            f"While some lifestyle areas differ, your core values align well."
        )
    else:
        summary = (
            f"You and {target_name or 'this person'} have some differences, but shared interests "
            f"and common ground could help bridge the gap if you connect."
        )

    return {
        "score": overall,
        "breakdown": {
            "Values & Lifestyle": religion_score,
            "Location Match": loc_score,
            "Education & Career": edu_score,
            "Family & Language": family_score,
            "Interests": interest_score,
        },
        "summary": summary,
    }

