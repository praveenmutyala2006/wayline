from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from models.schemas import (
    Connection,
    ConnectionCreate,
    Journey,
    JourneyCreate,
    TravelTip,
    TravelTipCreate,
)
from services.route_registry import normalize_location
from services.seed_data import get_seed_journeys, get_seed_tips

DEFAULT_DB_PATH = Path(__file__).resolve().parents[1] / "wayline.db"


class SQLiteStore:
    """
    Persistent SQLite repository for local/self-hosted execution.
    Automatically creates tables and seeds realistic demo routes on first boot.
    """

    def __init__(self, db_path: Path | str = DEFAULT_DB_PATH) -> None:
        self.db_path = str(db_path)
        self._init_schema()
        self._seed_if_empty()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS journeys (
                    journeyId TEXT PRIMARY KEY,
                    userId TEXT NOT NULL,
                    travellerName TEXT NOT NULL,
                    travellerTag TEXT NOT NULL,
                    origin TEXT NOT NULL,
                    destination TEXT NOT NULL,
                    travelDate TEXT NOT NULL,
                    confirmAdult INTEGER NOT NULL DEFAULT 1,
                    status TEXT NOT NULL DEFAULT 'active',
                    legsJson TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_journeys_user ON journeys(userId);
                CREATE INDEX IF NOT EXISTS idx_journeys_date ON journeys(travelDate);

                CREATE TABLE IF NOT EXISTS connections (
                    connectionId TEXT PRIMARY KEY,
                    requesterId TEXT NOT NULL,
                    requesterName TEXT NOT NULL,
                    receiverId TEXT NOT NULL,
                    receiverName TEXT NOT NULL,
                    journeyId TEXT NOT NULL,
                    targetJourneyId TEXT NOT NULL,
                    matchedSegmentJson TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    createdAt TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS tips (
                    tipId TEXT PRIMARY KEY,
                    locationId TEXT NOT NULL,
                    locationName TEXT NOT NULL,
                    category TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    authorId TEXT NOT NULL,
                    authorName TEXT NOT NULL,
                    lastObservedAt TEXT NOT NULL,
                    helpfulCount INTEGER NOT NULL DEFAULT 1,
                    estimatedMinutesNeeded INTEGER NOT NULL DEFAULT 15
                );
                CREATE INDEX IF NOT EXISTS idx_tips_loc ON tips(locationId);

                CREATE TABLE IF NOT EXISTS blocks (
                    blockerId TEXT NOT NULL,
                    blockedUserId TEXT NOT NULL,
                    reason TEXT,
                    createdAt TEXT NOT NULL,
                    PRIMARY KEY (blockerId, blockedUserId)
                );
                """
            )

    def _seed_if_empty(self) -> None:
        with self._connect() as conn:
            j_count = conn.execute("SELECT COUNT(*) FROM journeys").fetchone()[0]
            if j_count == 0:
                for j in get_seed_journeys():
                    conn.execute(
                        """
                        INSERT INTO journeys (
                            journeyId, userId, travellerName, travellerTag,
                            origin, destination, travelDate, confirmAdult, status, legsJson
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            j.journeyId,
                            j.userId,
                            j.travellerName,
                            j.travellerTag,
                            j.origin,
                            j.destination,
                            j.travelDate,
                            1,
                            j.status,
                            json.dumps([l.model_dump(by_alias=True) for l in j.legs]),
                        ),
                    )
            t_count = conn.execute("SELECT COUNT(*) FROM tips").fetchone()[0]
            if t_count == 0:
                for t in get_seed_tips():
                    conn.execute(
                        """
                        INSERT INTO tips (
                            tipId, locationId, locationName, category, title,
                            description, authorId, authorName, lastObservedAt,
                            helpfulCount, estimatedMinutesNeeded
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            t.tipId,
                            t.locationId,
                            t.locationName,
                            t.category,
                            t.title,
                            t.description,
                            t.authorId,
                            t.authorName,
                            t.lastObservedAt,
                            t.helpfulCount,
                            t.estimatedMinutesNeeded,
                        ),
                    )

    def _row_to_journey(self, row: sqlite3.Row) -> Journey:
        return Journey(
            journeyId=row["journeyId"],
            userId=row["userId"],
            travellerName=row["travellerName"],
            travellerTag=row["travellerTag"],
            origin=row["origin"],
            destination=row["destination"],
            travelDate=row["travelDate"],
            confirmAdult=bool(row["confirmAdult"]),
            status=row["status"],
            legs=json.loads(row["legsJson"]),
        )

    def list_journeys(self, user_id: Optional[str] = None) -> list[Journey]:
        with self._connect() as conn:
            if user_id:
                rows = conn.execute(
                    "SELECT * FROM journeys WHERE userId = ? ORDER BY rowid DESC",
                    (user_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM journeys ORDER BY rowid DESC").fetchall()
            return [self._row_to_journey(r) for r in rows]

    def get_journey(self, journey_id: str) -> Optional[Journey]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM journeys WHERE journeyId = ?", (journey_id,)
            ).fetchone()
            return self._row_to_journey(row) if row else None

    def create_journey(self, payload: JourneyCreate) -> Journey:
        jid = f"journey_{uuid.uuid4().hex[:8]}"
        journey = Journey(journeyId=jid, status="active", **payload.model_dump())
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO journeys (
                    journeyId, userId, travellerName, travellerTag,
                    origin, destination, travelDate, confirmAdult, status, legsJson
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    journey.journeyId,
                    journey.userId,
                    journey.travellerName,
                    journey.travellerTag,
                    journey.origin,
                    journey.destination,
                    journey.travelDate,
                    1 if journey.confirmAdult else 0,
                    journey.status,
                    json.dumps([l.model_dump(by_alias=True) for l in journey.legs]),
                ),
            )
        return journey

    def update_journey(self, journey_id: str, payload: JourneyCreate) -> Optional[Journey]:
        existing = self.get_journey(journey_id)
        if not existing:
            return None
        updated = Journey(
            journeyId=journey_id,
            status=existing.status,
            **payload.model_dump(),
        )
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE journeys SET
                    travellerName = ?, travellerTag = ?, origin = ?,
                    destination = ?, travelDate = ?, legsJson = ?
                WHERE journeyId = ?
                """,
                (
                    updated.travellerName,
                    updated.travellerTag,
                    updated.origin,
                    updated.destination,
                    updated.travelDate,
                    json.dumps([l.model_dump(by_alias=True) for l in updated.legs]),
                    journey_id,
                ),
            )
        return updated

    def cancel_journey(self, journey_id: str) -> Optional[Journey]:
        existing = self.get_journey(journey_id)
        if not existing:
            return None
        with self._connect() as conn:
            conn.execute(
                "UPDATE journeys SET status = 'cancelled' WHERE journeyId = ?",
                (journey_id,),
            )
        existing.status = "cancelled"
        return existing

    def create_connection(self, payload: ConnectionCreate) -> Connection:
        with self._connect() as conn:
            existing = conn.execute(
                """
                SELECT * FROM connections
                WHERE requesterId = ? AND receiverId = ?
                  AND journeyId = ? AND targetJourneyId = ?
                  AND status IN ('pending', 'accepted')
                """,
                (
                    payload.requesterId,
                    payload.receiverId,
                    payload.journeyId,
                    payload.targetJourneyId,
                ),
            ).fetchone()
            if existing:
                return Connection(
                    connectionId=existing["connectionId"],
                    requesterId=existing["requesterId"],
                    requesterName=existing["requesterName"],
                    receiverId=existing["receiverId"],
                    receiverName=existing["receiverName"],
                    journeyId=existing["journeyId"],
                    targetJourneyId=existing["targetJourneyId"],
                    matchedSegment=json.loads(existing["matchedSegmentJson"]),
                    status=existing["status"],
                    createdAt=existing["createdAt"],
                )

            cid = f"conn_{uuid.uuid4().hex[:8]}"
            created_at = datetime.now(timezone.utc).isoformat()
            conn.execute(
                """
                INSERT INTO connections (
                    connectionId, requesterId, requesterName, receiverId, receiverName,
                    journeyId, targetJourneyId, matchedSegmentJson, status, createdAt
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
                """,
                (
                    cid,
                    payload.requesterId,
                    payload.requesterName,
                    payload.receiverId,
                    payload.receiverName,
                    payload.journeyId,
                    payload.targetJourneyId,
                    json.dumps(payload.matchedSegment),
                    created_at,
                ),
            )
            return Connection(
                connectionId=cid,
                status="pending",
                createdAt=created_at,
                **payload.model_dump(),
            )

    def get_connection(self, connection_id: str) -> Optional[Connection]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM connections WHERE connectionId = ?", (connection_id,)
            ).fetchone()
            if not row:
                return None
            return Connection(
                connectionId=row["connectionId"],
                requesterId=row["requesterId"],
                requesterName=row["requesterName"],
                receiverId=row["receiverId"],
                receiverName=row["receiverName"],
                journeyId=row["journeyId"],
                targetJourneyId=row["targetJourneyId"],
                matchedSegment=json.loads(row["matchedSegmentJson"]),
                status=row["status"],
                createdAt=row["createdAt"],
            )

    def list_connections(self, user_id: Optional[str] = None) -> list[Connection]:
        with self._connect() as conn:
            if user_id:
                rows = conn.execute(
                    "SELECT * FROM connections WHERE requesterId = ? OR receiverId = ? ORDER BY rowid DESC",
                    (user_id, user_id),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM connections ORDER BY rowid DESC").fetchall()
            return [
                Connection(
                    connectionId=r["connectionId"],
                    requesterId=r["requesterId"],
                    requesterName=r["requesterName"],
                    receiverId=r["receiverId"],
                    receiverName=r["receiverName"],
                    journeyId=r["journeyId"],
                    targetJourneyId=r["targetJourneyId"],
                    matchedSegment=json.loads(r["matchedSegmentJson"]),
                    status=r["status"],
                    createdAt=r["createdAt"],
                )
                for r in rows
            ]

    def update_connection(self, connection_id: str, status: str) -> Optional[Connection]:
        existing = self.get_connection(connection_id)
        if not existing:
            return None
        with self._connect() as conn:
            conn.execute(
                "UPDATE connections SET status = ? WHERE connectionId = ?",
                (status, connection_id),
            )
        existing.status = status  # type: ignore[assignment]
        return existing

    def block_user(self, blocker_id: str, blocked_user_id: str, reason: str = "") -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO blocks (blockerId, blockedUserId, reason, createdAt)
                VALUES (?, ?, ?, ?)
                """,
                (blocker_id, blocked_user_id, reason, datetime.now(timezone.utc).isoformat()),
            )

    def list_blocked_user_ids(self, blocker_id: str) -> list[str]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT blockedUserId FROM blocks WHERE blockerId = ?", (blocker_id,)
            ).fetchall()
            return [r["blockedUserId"] for r in rows]

    def list_tips(
        self,
        location: Optional[str] = None,
        category: Optional[str] = None,
        max_minutes: Optional[int] = None,
    ) -> list[TravelTip]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM tips").fetchall()
        items = [
            TravelTip(
                tipId=r["tipId"],
                locationId=r["locationId"],
                locationName=r["locationName"],
                category=r["category"],
                title=r["title"],
                description=r["description"],
                authorId=r["authorId"],
                authorName=r["authorName"],
                lastObservedAt=r["lastObservedAt"],
                helpfulCount=r["helpfulCount"],
                estimatedMinutesNeeded=r["estimatedMinutesNeeded"],
            )
            for r in rows
        ]
        if location:
            loc_id, _ = normalize_location(location)
            items = [t for t in items if normalize_location(t.locationId)[0] == loc_id]
        if category and category != "all":
            items = [t for t in items if t.category == category]
        if max_minutes is not None:
            items = [t for t in items if t.estimatedMinutesNeeded <= max_minutes]
        items.sort(key=lambda t: (t.helpfulCount, t.lastObservedAt), reverse=True)
        return items

    def create_tip(self, payload: TravelTipCreate) -> TravelTip:
        tid = f"tip_{uuid.uuid4().hex[:8]}"
        loc_id, _ = normalize_location(payload.locationId)
        data = payload.model_dump()
        data["locationId"] = loc_id
        tip = TravelTip(tipId=tid, helpfulCount=1, **data)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO tips (
                    tipId, locationId, locationName, category, title,
                    description, authorId, authorName, lastObservedAt,
                    helpfulCount, estimatedMinutesNeeded
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    tip.tipId,
                    tip.locationId,
                    tip.locationName,
                    tip.category,
                    tip.title,
                    tip.description,
                    tip.authorId,
                    tip.authorName,
                    tip.lastObservedAt,
                    tip.helpfulCount,
                    tip.estimatedMinutesNeeded,
                ),
            )
        return tip

    def vote_tip_helpful(self, tip_id: str) -> Optional[TravelTip]:
        with self._connect() as conn:
            conn.execute(
                "UPDATE tips SET helpfulCount = helpfulCount + 1 WHERE tipId = ?",
                (tip_id,),
            )
            row = conn.execute("SELECT * FROM tips WHERE tipId = ?", (tip_id,)).fetchone()
            if not row:
                return None
            return TravelTip(
                tipId=row["tipId"],
                locationId=row["locationId"],
                locationName=row["locationName"],
                category=row["category"],
                title=row["title"],
                description=row["description"],
                authorId=row["authorId"],
                authorName=row["authorName"],
                lastObservedAt=row["lastObservedAt"],
                helpfulCount=row["helpfulCount"],
                estimatedMinutesNeeded=row["estimatedMinutesNeeded"],
            )
