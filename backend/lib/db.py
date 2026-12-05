"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
    "tasks": [IndexModel([("id", ASCENDING)], name="task_id", unique=True), IndexModel([("due_date", ASCENDING)], name="task_due")],
    "calendar_events": [IndexModel([("id", ASCENDING)], name="event_id", unique=True), IndexModel([("date", ASCENDING), ("start_time", ASCENDING)], name="event_schedule")],
    "follow_ups": [IndexModel([("id", ASCENDING)], name="followup_id", unique=True), IndexModel([("status", ASCENDING), ("due_date", ASCENDING)], name="followup_status_due")],
    "emails": [IndexModel([("id", ASCENDING)], name="email_id", unique=True), IndexModel([("is_read", ASCENDING), ("received_at", DESCENDING)], name="email_unread_received")],
    "activities": [IndexModel([("created_at", DESCENDING)], name="activity_created")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
