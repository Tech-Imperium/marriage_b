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

