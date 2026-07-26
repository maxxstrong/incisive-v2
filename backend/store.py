"""
Session storage for IncisiveHQ.

Two interchangeable backends behind one tiny interface:

  MongoSessionStore  - production path, unchanged behaviour
  FileSessionStore   - zero-dependency JSON file, so the prototype runs
                       without installing MongoDB

Selected by STORAGE in .env: "auto" (default), "mongo" or "file".
"auto" pings MongoDB and silently falls back to the file store.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


class FileSessionStore:
    """Append-only JSON store. Fine for a single-user prototype."""

    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = asyncio.Lock()

    def describe(self) -> str:
        return f"file ({self.path})"

    def _read(self) -> List[Dict[str, Any]]:
        if not self.path.exists():
            return []
        try:
            with self.path.open("r", encoding="utf-8") as fh:
                data = json.load(fh)
            return data if isinstance(data, list) else []
        except (json.JSONDecodeError, OSError):
            logger.warning("could not read %s - starting from an empty store", self.path)
            return []

    def _write(self, rows: List[Dict[str, Any]]) -> None:
        # Write to a temp file then replace, so an interrupted write can't corrupt the store.
        fd, tmp = tempfile.mkstemp(dir=str(self.path.parent), suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(rows, fh, indent=2)
            os.replace(tmp, self.path)
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise

    async def ensure_ready(self) -> None:
        if not self.path.exists():
            async with self._lock:
                self._write([])

    async def count(self) -> int:
        async with self._lock:
            return len(self._read())

    async def list_recent(self, limit: int = 50) -> List[Dict[str, Any]]:
        async with self._lock:
            rows = self._read()
        rows.sort(key=lambda r: str(r.get("created_at", "")), reverse=True)
        return rows[:limit]

    async def insert(self, doc: Dict[str, Any]) -> None:
        async with self._lock:
            rows = self._read()
            rows.append(dict(doc))
            self._write(rows)

    async def get(self, session_id: str) -> Optional[Dict[str, Any]]:
        async with self._lock:
            for row in self._read():
                if row.get("id") == session_id:
                    return row
        return None


class MongoSessionStore:
    def __init__(self, db, label: str):
        self.db = db
        self.label = label

    def describe(self) -> str:
        return f"mongodb ({self.label})"

    async def ensure_ready(self) -> None:
        await self.db.sessions.create_index("id", unique=True)
        await self.db.sessions.create_index([("created_at", -1)])

    async def count(self) -> int:
        return await self.db.sessions.count_documents({})

    async def list_recent(self, limit: int = 50) -> List[Dict[str, Any]]:
        return await self.db.sessions.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)

    async def insert(self, doc: Dict[str, Any]) -> None:
        await self.db.sessions.insert_one(dict(doc))

    async def get(self, session_id: str) -> Optional[Dict[str, Any]]:
        return await self.db.sessions.find_one({"id": session_id}, {"_id": 0})


async def create_store(mongo_url: str, db_name: str, mode: str, file_path: Path):
    """Build the configured store, falling back to the file store when Mongo is absent."""
    mode = (mode or "auto").strip().lower()

    if mode == "file":
        store = FileSessionStore(file_path)
        await store.ensure_ready()
        return store

    try:
        from motor.motor_asyncio import AsyncIOMotorClient

        client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=1500)
        await client.admin.command("ping")
        store = MongoSessionStore(client[db_name], db_name)
        await store.ensure_ready()
        return store
    except Exception as e:
        if mode == "mongo":
            raise RuntimeError(
                f"STORAGE=mongo but MongoDB at {mongo_url} is unreachable: {e}"
            ) from e
        logger.warning(
            "MongoDB unreachable at %s (%s) - using the local file store instead",
            mongo_url, type(e).__name__,
        )
        store = FileSessionStore(file_path)
        await store.ensure_ready()
        return store
