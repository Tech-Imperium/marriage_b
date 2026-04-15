from __future__ import annotations

from dataclasses import dataclass

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from .config import Settings


@dataclass(frozen=True)
class Mongo:
    client: AsyncIOMotorClient
    db: AsyncIOMotorDatabase


def create_mongo(settings: Settings) -> Mongo:
    client = AsyncIOMotorClient(settings.mongodb_uri)
    db = client[settings.mongodb_db]
    return Mongo(client=client, db=db)


async def ensure_indexes(mongo: Mongo) -> None:
    # Users: unique email + username; fast lookups.
    await mongo.db.users.create_index("email", unique=True)
    await mongo.db.users.create_index("username", unique=True)

    # Profiles: one profile per user.
    await mongo.db.profiles.create_index("user_id", unique=True)

    # Favourites: unique per (user_id, profile_user_id)
    await mongo.db.favourites.create_index(
        [("user_id", 1), ("profile_user_id", 1)], unique=True
    )

    # Requests/interests: unique per (from_user_id, to_user_id)
    await mongo.db.requests.create_index(
        [("from_user_id", 1), ("to_user_id", 1)], unique=True
    )
    await mongo.db.requests.create_index([("to_user_id", 1), ("status", 1)])

    # Chats/messages
    await mongo.db.chats.create_index([("user_ids", 1)])
    await mongo.db.messages.create_index([("chat_id", 1), ("created_at", -1)])

