from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from models.schemas import (
    AuthResponse,
    ChatMessage,
    Connection,
    ConnectionCreate,
    Journey,
    JourneyCreate,
    SafetyShareResponse,
    TravelTip,
    TravelTipCreate,
    UserLogin,
    UserPublic,
    UserSignup,
)
from services.route_registry import normalize_location
from services.seed_data import get_demo_incoming_connections, get_seed_journeys, get_seed_tips

DEFAULT_DB_PATH = Path(__file__).resolve().parents[1] / "wayline.db"
_DEV_EPHEMERAL_SECRET = secrets.token_bytes(32)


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

                CREATE TABLE IF NOT EXISTS users (
                    userId TEXT PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    passwordHash TEXT NOT NULL,
                    displayName TEXT NOT NULL,
                    publicHandle TEXT UNIQUE,
                    travellerTag TEXT NOT NULL,
                    safeContact TEXT NOT NULL,
                    age INTEGER NOT NULL DEFAULT 18,
                    gender TEXT NOT NULL DEFAULT '',
                    isAdultConfirmed INTEGER NOT NULL DEFAULT 1,
                    createdAt TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    token TEXT PRIMARY KEY,
                    userId TEXT NOT NULL,
                    expiresAt TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS messages (
                    messageId TEXT PRIMARY KEY,
                    connectionId TEXT NOT NULL,
                    senderId TEXT NOT NULL,
                    senderName TEXT NOT NULL,
                    body TEXT NOT NULL,
                    createdAt TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_messages_conn ON messages(connectionId);

                CREATE TABLE IF NOT EXISTS safety_shares (
                    shareId TEXT PRIMARY KEY,
                    journeyId TEXT NOT NULL,
                    userId TEXT NOT NULL,
                    hubSummary TEXT NOT NULL,
                    createdAt TEXT NOT NULL,
                    expiresAt TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS tip_votes (
                    userId TEXT NOT NULL,
                    tipId TEXT NOT NULL,
                    vote TEXT NOT NULL,
                    PRIMARY KEY (userId, tipId)
                );

                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    tokenHash TEXT PRIMARY KEY,
                    revokedAt TEXT NOT NULL
                );
                """
            )
            for stmt in (
                "ALTER TABLE users ADD COLUMN publicHandle TEXT",
                "ALTER TABLE users ADD COLUMN age INTEGER NOT NULL DEFAULT 18",
                "ALTER TABLE users ADD COLUMN gender TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE journeys ADD COLUMN constraintsJson TEXT NOT NULL DEFAULT '{}'",
                "ALTER TABLE journeys ADD COLUMN publicHandle TEXT NOT NULL DEFAULT '@traveller'",
                "ALTER TABLE tips ADD COLUMN dislikeCount INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE tips ADD COLUMN isHidden INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE tips ADD COLUMN sourceType TEXT NOT NULL DEFAULT 'user'",
                "ALTER TABLE tips ADD COLUMN externalUrl TEXT",
                "ALTER TABLE tips ADD COLUMN distanceKm REAL NOT NULL DEFAULT 0.5",
                "ALTER TABLE users ADD COLUMN publicKey TEXT",
            ):
                try:
                    conn.execute(stmt)
                except sqlite3.OperationalError:
                    pass
            conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle ON users(publicHandle)")

    def _hash_password(self, password: str, salt: Optional[str] = None) -> str:
        s = salt or secrets.token_hex(16)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), s.encode("utf-8"), 100_000)
        return f"{s}${dk.hex()}"

    def _token_secret(self) -> bytes:
        env_secret = os.getenv("WAYLINE_TOKEN_SECRET")
        if env_secret:
            return env_secret.encode("utf-8")
        if os.getenv("AWS_LAMBDA_FUNCTION_NAME") or os.getenv("USE_DYNAMODB", "").lower() == "true":
            raise RuntimeError("WAYLINE_TOKEN_SECRET must be set in production.")
        return _DEV_EPHEMERAL_SECRET

    def _issue_token(self, user: UserPublic) -> str:
        payload = user.model_dump()
        payload["exp"] = int((datetime.now(timezone.utc) + timedelta(days=7)).timestamp())
        raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
        sig = hmac.new(self._token_secret(), b64.encode("ascii"), hashlib.sha256).hexdigest()
        return f"{b64}.{sig}"

    def _verify_stateless_token(self, token: str) -> Optional[UserPublic]:
        if "." not in token:
            return None
        try:
            b64, sig = token.split(".", 1)
            expected = hmac.new(self._token_secret(), b64.encode("ascii"), hashlib.sha256).hexdigest()
            if not hmac.compare_digest(sig, expected):
                return None
            padded = b64 + "=" * (-len(b64) % 4)
            data = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
            if int(data.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
                return None
            return UserPublic(
                userId=data["userId"],
                email=data["email"],
                displayName=data["displayName"],
                publicHandle=data.get("publicHandle", "@wayline"),
                travellerTag=data["travellerTag"],
                safeContact=data["safeContact"],
            )
        except Exception:
            return None

    def _verify_password(self, password: str, stored: str) -> bool:
        try:
            salt, expected = stored.split("$", 1)
            candidate = self._hash_password(password, salt).split("$", 1)[1]
            return hmac.compare_digest(candidate, expected)
        except ValueError:
            return False

    def _seed_if_empty(self) -> None:
        with self._connect() as conn:
            u_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            if u_count == 0:
                demo_users = [
                    ("user_demo", "aarav@wayline.demo", "Aarav Sharma", "@blue_elephant", "Frequent rail & air traveller", "Telegram: @blue_elephant · Meet near Gate 1"),
                    ("user_ananya", "ananya@wayline.demo", "Ananya Nair", "@pink_panther", "Intercity commuter", "Telegram: @pink_panther · Main Waiting Hall"),
                    ("user_rohan", "rohan@wayline.demo", "Rohan Menon", "@amber_tiger", "Regional rail traveller", "Email: amber_tiger@wayline.demo · Coach B2"),
                    ("user_meera", "meera@wayline.demo", "Meera Krishnan", "@mint_dolphin", "Solo traveller", "Telegram: @mint_dolphin · Feeder Stop"),
                    ("user_karthik", "karthik@wayline.demo", "Karthik Varma", "@coral_peacock", "Local commuter", "Telegram: @coral_peacock · West Gate"),
                ]
                pw_hash = self._hash_password("wayline-demo-2026")
                now_iso = datetime.now(timezone.utc).isoformat()
                for uid, email, name, handle, tag, contact in demo_users:
                    conn.execute(
                        """
                        INSERT INTO users (userId, email, passwordHash, displayName, publicHandle, travellerTag, safeContact, isAdultConfirmed, createdAt)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
                        """,
                        (uid, email, pw_hash, name, handle, tag, contact, now_iso),
                    )
            j_count = conn.execute("SELECT COUNT(*) FROM journeys").fetchone()[0]
            if j_count == 0:
                for j in get_seed_journeys():
                    conn.execute(
                        """
                        INSERT INTO journeys (
                            journeyId, userId, travellerName, publicHandle, travellerTag,
                            origin, destination, travelDate, confirmAdult, status, legsJson
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            j.journeyId,
                            j.userId,
                            j.travellerName,
                            j.publicHandle,
                            j.travellerTag,
                            j.origin,
                            j.destination,
                            j.travelDate,
                            1,
                            j.status,
                            json.dumps([l.model_dump(by_alias=True) for l in j.legs]),
                        ),
                    )
                seed_now = datetime.now(timezone.utc).isoformat()
                for c in get_demo_incoming_connections("user_demo", "Aarav Sharma", "@blue_elephant", seed_now):
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO connections (
                            connectionId, requesterId, requesterName,
                            receiverId, receiverName, journeyId, targetJourneyId,
                            matchedSegmentJson, status, createdAt
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            c["connectionId"], c["requesterId"], c["requesterName"],
                            c["receiverId"], c["receiverName"], c["journeyId"],
                            c["targetJourneyId"], json.dumps(c["matchedSegment"]), c["status"], c["createdAt"],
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
                            helpfulCount, estimatedMinutesNeeded, sourceType, externalUrl
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                            t.sourceType,
                            t.externalUrl,
                        ),
                    )

    def signup_user(self, payload: UserSignup) -> AuthResponse:
        email = payload.email.strip().lower()
        raw_handle = (payload.publicHandle or email.split("@")[0]).strip().lstrip("@").lower()
        public_handle = f"@{raw_handle}"
        with self._connect() as conn:
            existing = conn.execute("SELECT userId FROM users WHERE email = ?", (email,)).fetchone()
            if existing:
                raise ValueError("An account with this email already exists.")
            handle_taken = conn.execute("SELECT userId FROM users WHERE publicHandle = ?", (public_handle,)).fetchone()
            if handle_taken:
                raise ValueError(f"Public handle {public_handle} is already taken.")
            uid = f"user_{uuid.uuid4().hex[:8]}"
            pw_hash = self._hash_password(payload.password)
            now_iso = datetime.now(timezone.utc).isoformat()
            conn.execute(
                """
                INSERT INTO users (userId, email, passwordHash, displayName, publicHandle, travellerTag, safeContact, age, gender, isAdultConfirmed, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    uid,
                    email,
                    pw_hash,
                    payload.displayName.strip(),
                    public_handle,
                    payload.travellerTag.strip(),
                    payload.safeContact.strip(),
                    payload.age,
                    (payload.gender or "").strip(),
                    1 if payload.confirmAdult else 0,
                    now_iso,
                ),
            )
            user_pub = UserPublic(
                userId=uid,
                email=email,
                displayName=payload.displayName.strip(),
                publicHandle=public_handle,
                travellerTag=payload.travellerTag.strip(),
                safeContact=payload.safeContact.strip(),
            )
            token = self._issue_token(user_pub)
            expires = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
            conn.execute(
                "INSERT OR REPLACE INTO sessions (token, userId, expiresAt) VALUES (?, ?, ?)",
                (token, uid, expires),
            )
        return AuthResponse(token=token, user=user_pub)

    def login_user(self, payload: UserLogin) -> Optional[AuthResponse]:
        email = payload.email.strip().lower()
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
            if not row or not self._verify_password(payload.password, row["passwordHash"]):
                return None
            handle = row["publicHandle"] if "publicHandle" in row.keys() and row["publicHandle"] else f"@{row['email'].split('@')[0]}"
            user_pub = UserPublic(
                userId=row["userId"],
                email=row["email"],
                displayName=row["displayName"],
                publicHandle=handle,
                travellerTag=row["travellerTag"],
                safeContact=row["safeContact"],
            )
            token = self._issue_token(user_pub)
            expires = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
            conn.execute(
                "INSERT OR REPLACE INTO sessions (token, userId, expiresAt) VALUES (?, ?, ?)",
                (token, row["userId"], expires),
            )
            return AuthResponse(token=token, user=user_pub)

    def has_user_by_email(self, email: str) -> bool:
        norm_email = email.strip().lower()
        with self._connect() as conn:
            row = conn.execute("SELECT 1 FROM users WHERE email = ?", (norm_email,)).fetchone()
            return row is not None

    def google_auth_user(self, email: str, display_name: str, age: int, public_handle: Optional[str] = None, safe_contact: Optional[str] = None) -> AuthResponse:
        norm_email = email.strip().lower()
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (norm_email,)).fetchone()
            if row:
                handle = row["publicHandle"] if "publicHandle" in row.keys() and row["publicHandle"] else f"@{norm_email.split('@')[0]}"
                user_pub = UserPublic(
                    userId=row["userId"],
                    email=row["email"],
                    displayName=row["displayName"],
                    publicHandle=handle,
                    travellerTag=row["travellerTag"],
                    safeContact=row["safeContact"],
                )
            else:
                uid = f"user_{uuid.uuid4().hex[:8]}"
                raw_h = (public_handle or f"anon_{norm_email.split('@')[0][:8]}").strip().lstrip("@").lower()
                handle = f"@{raw_h}"
                if conn.execute("SELECT userId FROM users WHERE publicHandle = ?", (handle,)).fetchone():
                    handle = f"@{raw_h}_{secrets.token_hex(2)}"
                pw_hash = self._hash_password(secrets.token_hex(16))
                now_iso = datetime.now(timezone.utc).isoformat()
                contact = (safe_contact or norm_email).strip()
                conn.execute(
                    """
                    INSERT INTO users (userId, email, passwordHash, displayName, publicHandle, travellerTag, safeContact, age, gender, isAdultConfirmed, createdAt)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 1, ?)
                    """,
                    (uid, norm_email, pw_hash, display_name.strip(), handle, "Google-verified traveller", contact, age, now_iso),
                )
                user_pub = UserPublic(
                    userId=uid,
                    email=norm_email,
                    displayName=display_name.strip(),
                    publicHandle=handle,
                    travellerTag="Google-verified traveller",
                    safeContact=contact,
                )
                for c in get_demo_incoming_connections(uid, display_name.strip(), handle, now_iso):
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO connections (
                            connectionId, requesterId, requesterName,
                            receiverId, receiverName, journeyId, targetJourneyId,
                            matchedSegmentJson, status, createdAt
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            c["connectionId"], c["requesterId"], c["requesterName"],
                            c["receiverId"], c["receiverName"], c["journeyId"],
                            c["targetJourneyId"], json.dumps(c["matchedSegment"]), c["status"], c["createdAt"],
                        ),
                    )
            token = self._issue_token(user_pub)
            expires = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
            conn.execute(
                "INSERT OR REPLACE INTO sessions (token, userId, expiresAt) VALUES (?, ?, ?)",
                (token, user_pub.userId, expires),
            )
            return AuthResponse(token=token, user=user_pub)

    def revoke_session(self, token: str) -> None:
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        with self._connect() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            conn.execute(
                "INSERT OR REPLACE INTO revoked_tokens (tokenHash, revokedAt) VALUES (?, ?)",
                (token_hash, datetime.now(timezone.utc).isoformat()),
            )

    def get_user_by_token(self, token: str) -> Optional[UserPublic]:
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        with self._connect() as conn:
            if conn.execute("SELECT 1 FROM revoked_tokens WHERE tokenHash = ?", (token_hash,)).fetchone():
                return None
            row = conn.execute(
                """
                SELECT u.* FROM sessions s
                JOIN users u ON u.userId = s.userId
                WHERE s.token = ? AND s.expiresAt > ?
                """,
                (token, datetime.now(timezone.utc).isoformat()),
            ).fetchone()
            if not row:
                return self._verify_stateless_token(token)
            handle = row["publicHandle"] if "publicHandle" in row.keys() and row["publicHandle"] else f"@{row['email'].split('@')[0]}"
            return UserPublic(
                userId=row["userId"],
                email=row["email"],
                displayName=row["displayName"],
                publicHandle=handle,
                travellerTag=row["travellerTag"],
                safeContact=row["safeContact"],
            )

    def get_safe_contact(self, user_id: str) -> Optional[str]:
        with self._connect() as conn:
            row = conn.execute("SELECT safeContact FROM users WHERE userId = ?", (user_id,)).fetchone()
            return row["safeContact"] if row else None

    def get_user_public_handle(self, user_id: str) -> str:
        with self._connect() as conn:
            row = conn.execute("SELECT publicHandle, email FROM users WHERE userId = ?", (user_id,)).fetchone()
            if not row:
                return "@traveller"
            return row["publicHandle"] or f"@{row['email'].split('@')[0]}"

    def get_user_display_name(self, user_id: str) -> Optional[str]:
        with self._connect() as conn:
            row = conn.execute("SELECT displayName FROM users WHERE userId = ?", (user_id,)).fetchone()
            return row["displayName"] if row else None

    def set_user_public_key(self, user_id: str, public_key: str) -> None:
        with self._connect() as conn:
            conn.execute("UPDATE users SET publicKey = ? WHERE userId = ?", (public_key, user_id))

    def get_user_public_key(self, user_id: str) -> Optional[str]:
        with self._connect() as conn:
            row = conn.execute("SELECT publicKey FROM users WHERE userId = ?", (user_id,)).fetchone()
            return row["publicKey"] if row and "publicKey" in row.keys() else None

    def _row_to_journey(self, row: sqlite3.Row) -> Journey:
        raw_c = row["constraintsJson"] if "constraintsJson" in row.keys() and row["constraintsJson"] else "{}"
        c = json.loads(raw_c)
        pub_handle = row["publicHandle"] if "publicHandle" in row.keys() and row["publicHandle"] else "@traveller"
        if pub_handle == "@traveller" and row["travellerName"].startswith("@"):
            pub_handle = row["travellerName"]
        return Journey(
            journeyId=row["journeyId"],
            userId=row["userId"],
            travellerName=row["travellerName"],
            publicHandle=pub_handle,
            travellerTag=row["travellerTag"],
            origin=row["origin"],
            destination=row["destination"],
            travelDate=row["travelDate"],
            confirmAdult=bool(row["confirmAdult"]),
            radiusKm=c.get("radiusKm", 50),
            budgetMax=c.get("budgetMax", 5000),
            maxWaitMinutes=c.get("maxWaitMinutes", 60),
            companionsMin=c.get("companionsMin", 1),
            companionsMax=c.get("companionsMax", 3),
            visitablePlaces=c.get("visitablePlaces", []),
            status=row["status"],
            legs=json.loads(row["legsJson"]),
        )

    def list_journeys(self, user_id: Optional[str] = None) -> list[Journey]:
        with self._connect() as conn:
            if user_id:
                rows = conn.execute(
                    "SELECT * FROM journeys WHERE userId = ? AND status = 'active' ORDER BY rowid DESC",
                    (user_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM journeys WHERE status = 'active' ORDER BY rowid DESC").fetchall()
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
        constraints = json.dumps(
            {
                "radiusKm": payload.radiusKm,
                "budgetMax": payload.budgetMax,
                "maxWaitMinutes": payload.maxWaitMinutes,
                "companionsMin": payload.companionsMin,
                "companionsMax": payload.companionsMax,
                "visitablePlaces": payload.visitablePlaces,
            }
        )
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO journeys (
                    journeyId, userId, travellerName, publicHandle, travellerTag,
                    origin, destination, travelDate, confirmAdult, status, legsJson, constraintsJson
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    journey.journeyId,
                    journey.userId,
                    journey.travellerName,
                    journey.publicHandle,
                    journey.travellerTag,
                    journey.origin,
                    journey.destination,
                    journey.travelDate,
                    1 if journey.confirmAdult else 0,
                    journey.status,
                    json.dumps([l.model_dump(by_alias=True) for l in journey.legs]),
                    constraints,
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
            results: list[Connection] = []
            for r in rows:
                req_handle = self.get_user_public_handle(r["requesterId"])
                rec_handle = self.get_user_public_handle(r["receiverId"])
                peer_contact: Optional[str] = None
                peer_name: Optional[str] = None
                # Strict mutual-consent privacy lock: only reveal real name & safeContact when ACCEPTED
                if r["status"] == "accepted" and user_id:
                    peer_id = r["receiverId"] if r["requesterId"] == user_id else r["requesterId"]
                    peer_contact = self.get_safe_contact(peer_id)
                    peer_name = self.get_user_display_name(peer_id)
                results.append(
                    Connection(
                        connectionId=r["connectionId"],
                        requesterId=r["requesterId"],
                        requesterName=req_handle,
                        requesterHandle=req_handle,
                        receiverId=r["receiverId"],
                        receiverName=rec_handle,
                        receiverHandle=rec_handle,
                        journeyId=r["journeyId"],
                        targetJourneyId=r["targetJourneyId"],
                        matchedSegment=json.loads(r["matchedSegmentJson"]),
                        status=r["status"],
                        createdAt=r["createdAt"],
                        peerSafeContact=peer_contact,
                        peerDisplayName=peer_name,
                    )
                )
            return results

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

    def unblock_user(self, blocker_id: str, blocked_user_id: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "DELETE FROM blocks WHERE blockerId = ? AND blockedUserId = ?",
                (blocker_id, blocked_user_id),
            )

    def update_user_profile(
        self,
        user_id: str,
        public_handle: Optional[str] = None,
        display_name: Optional[str] = None,
        traveller_tag: Optional[str] = None,
        safe_contact: Optional[str] = None,
    ) -> Optional[UserPublic]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE userId = ?", (user_id,)).fetchone()
            if not row:
                return None
            current_handle = row["publicHandle"] if "publicHandle" in row.keys() and row["publicHandle"] else f"@{row['email'].split('@')[0]}"
            new_handle = current_handle
            if public_handle and public_handle.strip():
                cand = f"@{public_handle.strip().lstrip('@').lower()}"
                if cand != current_handle:
                    taken = conn.execute("SELECT userId FROM users WHERE publicHandle = ? AND userId != ?", (cand, user_id)).fetchone()
                    if taken:
                        raise ValueError(f"Public handle {cand} is already taken.")
                    new_handle = cand
            new_name = display_name.strip() if display_name and display_name.strip() else row["displayName"]
            new_tag = traveller_tag.strip() if traveller_tag and traveller_tag.strip() else row["travellerTag"]
            new_contact = safe_contact.strip() if safe_contact and safe_contact.strip() else row["safeContact"]
            conn.execute(
                "UPDATE users SET publicHandle = ?, displayName = ?, travellerTag = ?, safeContact = ? WHERE userId = ?",
                (new_handle, new_name, new_tag, new_contact, user_id),
            )
            conn.execute(
                "UPDATE journeys SET publicHandle = ? WHERE userId = ?",
                (new_handle, user_id),
            )
            return UserPublic(
                userId=row["userId"],
                email=row["email"],
                displayName=new_name,
                publicHandle=new_handle,
                travellerTag=new_tag,
                safeContact=new_contact,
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
            rows = conn.execute("SELECT * FROM tips WHERE COALESCE(isHidden, 0) = 0").fetchall()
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
                sourceType=r["sourceType"] if "sourceType" in r.keys() and r["sourceType"] else "user",
                externalUrl=r["externalUrl"] if "externalUrl" in r.keys() else None,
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
        items.sort(key=lambda t: (t.sourceType == "user", t.helpfulCount, t.lastObservedAt), reverse=True)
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
                    helpfulCount, estimatedMinutesNeeded, sourceType, externalUrl
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    tip.sourceType,
                    tip.externalUrl,
                ),
            )
        return tip

    def vote_tip_helpful(self, tip_id: str, user_id: Optional[str] = None) -> Optional[TravelTip]:
        with self._connect() as conn:
            if user_id:
                existing_vote = conn.execute(
                    "SELECT vote FROM tip_votes WHERE userId = ? AND tipId = ?",
                    (user_id, tip_id),
                ).fetchone()
                if not existing_vote:
                    conn.execute(
                        "INSERT INTO tip_votes (userId, tipId, vote) VALUES (?, ?, 'helpful')",
                        (user_id, tip_id),
                    )
                    conn.execute(
                        "UPDATE tips SET helpfulCount = helpfulCount + 1 WHERE tipId = ?",
                        (tip_id,),
                    )
            else:
                conn.execute(
                    "UPDATE tips SET helpfulCount = helpfulCount + 1 WHERE tipId = ?",
                    (tip_id,),
                )
            row = conn.execute("SELECT * FROM tips WHERE tipId = ? AND COALESCE(isHidden, 0) = 0", (tip_id,)).fetchone()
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
                sourceType=row["sourceType"] if "sourceType" in row.keys() and row["sourceType"] else "user",
                externalUrl=row["externalUrl"] if "externalUrl" in row.keys() else None,
            )

    def dislike_tip(self, tip_id: str, user_id: Optional[str] = None) -> Optional[dict]:
        with self._connect() as conn:
            row = conn.execute("SELECT helpfulCount, COALESCE(dislikeCount, 0) AS dc, COALESCE(isHidden, 0) AS ih FROM tips WHERE tipId = ?", (tip_id,)).fetchone()
            if not row:
                return None
            if user_id:
                existing_vote = conn.execute(
                    "SELECT vote FROM tip_votes WHERE userId = ? AND tipId = ?",
                    (user_id, tip_id),
                ).fetchone()
                if existing_vote:
                    return {"tipId": tip_id, "removed": bool(row["ih"])}
                conn.execute(
                    "INSERT INTO tip_votes (userId, tipId, vote) VALUES (?, ?, 'dislike')",
                    (user_id, tip_id),
                )
            new_dc = int(row["dc"]) + 1
            likes = int(row["helpfulCount"])
            should_hide = (likes > 0 and new_dc > likes * 0.6) or (likes == 0 and new_dc >= 2)
            conn.execute(
                "UPDATE tips SET dislikeCount = ?, isHidden = ? WHERE tipId = ?",
                (new_dc, 1 if should_hide else 0, tip_id),
            )
            return {"tipId": tip_id, "removed": should_hide}

    def list_messages(self, connection_id: str) -> list[ChatMessage]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM messages WHERE connectionId = ? ORDER BY rowid ASC",
                (connection_id,),
            ).fetchall()
            return [
                ChatMessage(
                    messageId=r["messageId"],
                    connectionId=r["connectionId"],
                    senderId=r["senderId"],
                    senderName=r["senderName"],
                    body=r["body"],
                    createdAt=r["createdAt"],
                )
                for r in rows
            ]

    def add_message(self, connection_id: str, sender_id: str, sender_name: str, body: str) -> ChatMessage:
        msg = ChatMessage(
            messageId=f"msg_{uuid.uuid4().hex[:8]}",
            connectionId=connection_id,
            senderId=sender_id,
            senderName=sender_name,
            body=body.strip(),
            createdAt=datetime.now(timezone.utc).isoformat(),
        )
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO messages (messageId, connectionId, senderId, senderName, body, createdAt)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (msg.messageId, msg.connectionId, msg.senderId, msg.senderName, msg.body, msg.createdAt),
            )
        return msg

    def create_safety_share(self, journey_id: str, user_id: str, hub_summary: str) -> SafetyShareResponse:
        sid = f"share_{uuid.uuid4().hex[:10]}"
        now = datetime.now(timezone.utc)
        expires = (now + timedelta(hours=24)).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO safety_shares (shareId, journeyId, userId, hubSummary, createdAt, expiresAt)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (sid, journey_id, user_id, hub_summary, now.isoformat(), expires),
            )
        return SafetyShareResponse(
            shareId=sid,
            journeyId=journey_id,
            sharePath=f"/safety/{sid}",
            hubSummary=hub_summary,
            expiresAt=expires,
        )

    def get_safety_share(self, share_id: str) -> Optional[dict]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM safety_shares WHERE shareId = ?", (share_id,)).fetchone()
            if not row:
                return None
            if row["expiresAt"] <= datetime.now(timezone.utc).isoformat():
                return None
            return {
                "shareId": row["shareId"],
                "journeyId": row["journeyId"],
                "hubSummary": row["hubSummary"],
                "expiresAt": row["expiresAt"],
                "createdAt": row["createdAt"],
            }
