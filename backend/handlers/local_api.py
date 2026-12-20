from __future__ import annotations

from datetime import date
import json
import os
import random
import re
from typing import Optional
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from models.schemas import (
    BlockCreate,
    ChatMessageCreate,
    ConnectionCreate,
    ConnectionUpdate,
    GoogleAgeVerifyRequest,
    GoogleAuthRequest,
    JourneyCreate,
    ProfileUpdate,
    TravelTipCreate,
    UserLogin,
    UserPublic,
    UserSignup,
)
from services.matching_engine import compute_transfer_layovers, find_matches_for_journey
from services.sqlite_store import SQLiteStore

app = FastAPI(
    title="Wayline API",
    description="Deterministic multi-modal partial-journey matching & transfer-point knowledge API",
    version="0.3.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


_dynamo_store = None


def get_store():
    global _dynamo_store
    if os.getenv("USE_DYNAMODB", "").lower() == "true" or os.getenv("JOURNEYS_TABLE"):
        if _dynamo_store is None:
            from services.dynamo_store import DynamoDBStore

            _dynamo_store = DynamoDBStore()
        return _dynamo_store
    return _sqlite_store


from pathlib import Path

_default_db = (
    Path("/tmp/wayline.db")
    if os.getenv("AWS_LAMBDA_FUNCTION_NAME")
    else None
)
_sqlite_store = SQLiteStore(_default_db) if _default_db else SQLiteStore()


def require_user(
    authorization: Optional[str] = Header(default=None),
) -> UserPublic:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization.split(" ", 1)[1].strip()
    db = get_store()
    if not hasattr(db, "get_user_by_token"):
        raise HTTPException(status_code=501, detail="Auth store not configured.")
    user = db.get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")
    return user


_HANDLE_ADJECTIVES = ["blue", "pink", "amber", "mint", "coral", "silver", "jade", "golden"]
_HANDLE_NOUNS = [
    "elephant", "panther", "tiger", "dolphin", "peacock", "fox", "turtle", "eagle",
]


def _validate_dob_18_plus(dob_str: str) -> int:
    try:
        born = date.fromisoformat(dob_str.strip())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Enter a valid date of birth (YYYY-MM-DD).") from exc
    today = date.today()
    if born > today:
        raise HTTPException(status_code=400, detail="Date of birth cannot be in the future.")
    age = today.year - born.year - ((today.month, today.day) < (born.month, born.day))
    if age < 18:
        raise HTTPException(status_code=400, detail="You must be 18 or older to use Wayline.")
    return age


def _validate_tip_text(title: str, description: str) -> None:
    t = title.strip()
    d = description.strip()
    if len(t) < 5 or len(d) < 12:
        raise HTTPException(
            status_code=400,
            detail="Enter a clear title (5+ chars) and helpful details (12+ chars).",
        )
    combined = f"{t} {d}".lower()
    words = [w for w in re.findall(r"[a-z]{2,}", combined)]
    if len(words) < 3:
        raise HTTPException(
            status_code=400,
            detail="Please write a genuine tip using real words so other travellers can understand it.",
        )
    alpha_chars = re.sub(r"[^a-z]", "", combined)
    if alpha_chars:
        vowels = sum(1 for c in alpha_chars if c in "aeiouy")
        if vowels / len(alpha_chars) < 0.18:
            raise HTTPException(
                status_code=400,
                detail="Tip text looks like random characters. Please write a clear description.",
            )
    if re.search(r"(.)\1{4,}", combined) or re.search(r"[bcdfghjklmnpqrstvwxz]{6,}", combined):
        raise HTTPException(
            status_code=400,
            detail="Tip text looks like random characters. Please write a clear description.",
        )


@app.get("/health")
def health():
    return {"status": "ok", "service": "wayline-api", "storage": "sqlite"}


@app.get("/auth/suggest-handle")
def suggest_handle():
    suggestions = []
    for _ in range(3):
        adj = random.choice(_HANDLE_ADJECTIVES)
        noun = random.choice(_HANDLE_NOUNS)
        num = random.randint(10, 99)
        suggestions.append(f"@{adj}_{noun}{num}")
    return {"suggestions": suggestions}


@app.post("/auth/signup", status_code=201)
def signup(payload: UserSignup):
    if payload.dob:
        computed_age = _validate_dob_18_plus(payload.dob)
        payload = payload.model_copy(update={"age": computed_age})
    if not payload.confirmAdult or payload.age < 18:
        raise HTTPException(status_code=400, detail="You must be 18 or older to use Wayline.")
    if len(payload.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")
    if not payload.safeContact.strip():
        raise HTTPException(status_code=400, detail="Provide a contact handle.")
    try:
        return get_store().signup_user(payload).model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.post("/auth/google")
def google_auth(payload: GoogleAuthRequest):
    try:
        qs = urlencode({"id_token": payload.credential})
        with urlopen(f"https://oauth2.googleapis.com/tokeninfo?{qs}", timeout=5) as resp:
            info = json.loads(resp.read().decode("utf-8"))
    except (URLError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="Invalid Google sign-in token.") from exc

    expected_aud = os.getenv("GOOGLE_CLIENT_ID")
    if expected_aud and info.get("aud") != expected_aud:
        raise HTTPException(status_code=401, detail="Google token audience mismatch.")
    if info.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(status_code=401, detail="Invalid Google token issuer.")
    if info.get("email_verified") not in ("true", True) or not info.get("email"):
        raise HTTPException(status_code=401, detail="Verified Google email required.")

    db = get_store()
    if not hasattr(db, "google_auth_user"):
        raise HTTPException(status_code=501, detail="Google sign-in not supported on this store.")

    display_name = info.get("name") or info["email"].split("@")[0]
    exists = hasattr(db, "has_user_by_email") and db.has_user_by_email(info["email"])
    if exists:
        return db.google_auth_user(
            email=info["email"],
            display_name=display_name,
            age=18,
        ).model_dump()

    if not payload.dob and not payload.confirmAdult:
        return {
            "needsSetup": True,
            "email": info["email"],
            "name": display_name,
        }
    if not payload.confirmAdult or not payload.dob:
        raise HTTPException(status_code=400, detail="Enter your date of birth and confirm you are 18 or older.")

    age = _validate_dob_18_plus(payload.dob)
    adj = random.choice(_HANDLE_ADJECTIVES)
    noun = random.choice(_HANDLE_NOUNS)
    num = random.randint(10, 99)
    handle = payload.publicHandle or f"@{adj}_{noun}{num}"
    contact = payload.safeContact or f"Wayline handle: {handle} (update phone in Profile)"
    try:
        return db.google_auth_user(
            email=info["email"],
            display_name=display_name,
            age=age,
            public_handle=handle,
            safe_contact=contact,
        ).model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.post("/auth/google-verify-age")
def google_verify_age(payload: GoogleAgeVerifyRequest):
    req = Request(
        "https://people.googleapis.com/v1/people/me?personFields=birthdays",
        headers={"Authorization": f"Bearer {payload.accessToken}"},
    )
    try:
        with urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (URLError, ValueError) as exc:
        raise HTTPException(
            status_code=401,
            detail="Could not read birthday from Google People API.",
        ) from exc

    for bday in data.get("birthdays", []):
        d = bday.get("date") or {}
        y, m, day = d.get("year"), d.get("month"), d.get("day")
        if y and m and day:
            dob_str = f"{int(y):04d}-{int(m):02d}-{int(day):02d}"
            age = _validate_dob_18_plus(dob_str)
            return {"dob": dob_str, "age": age, "isAdult": age >= 18}

    raise HTTPException(
        status_code=422,
        detail="Full birth year is not shared on this Google account. Please enter your date of birth manually.",
    )


@app.post("/auth/login")
def login(payload: UserLogin):
    auth = get_store().login_user(payload)
    if not auth:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return auth.model_dump()


@app.post("/auth/logout")
def logout_endpoint(authorization: Optional[str] = Header(default=None)):
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        db = get_store()
        if hasattr(db, "revoke_session"):
            db.revoke_session(token)
    return {"status": "signed_out"}


@app.get("/auth/me")
def me(user: UserPublic = Depends(require_user)):
    return user.model_dump()


@app.patch("/auth/me")
def update_me(payload: ProfileUpdate, user: UserPublic = Depends(require_user)):
    db = get_store()
    if hasattr(db, "update_user_profile"):
        try:
            updated = db.update_user_profile(
                user.userId,
                public_handle=payload.publicHandle,
                display_name=payload.displayName,
                traveller_tag=payload.travellerTag,
                safe_contact=payload.safeContact,
            )
            if updated:
                return updated.model_dump()
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
    return user.model_dump()


@app.get("/journeys")
def list_journeys(user: UserPublic = Depends(require_user)):
    return [j.model_dump(by_alias=True) for j in get_store().list_journeys(user.userId)]


@app.post("/journeys", status_code=201)
def create_journey(
    payload: JourneyCreate,
    user: UserPublic = Depends(require_user),
):
    if not payload.confirmAdult:
        raise HTTPException(status_code=400, detail="Adult-only (18+) confirmation required.")
    if not payload.legs:
        raise HTTPException(status_code=400, detail="Trip must include at least one leg.")
    db = get_store()

    def _sig(travel_date: str, legs_list: list) -> tuple:
        normalized = []
        for l in legs_list:
            d = l.model_dump(by_alias=True) if hasattr(l, "model_dump") else dict(l)
            normalized.append((
                str(d.get("mode", "")).lower(),
                str(d.get("from", "")).strip().lower(),
                str(d.get("to", "")).strip().lower(),
                str(d.get("departureTime", "")),
                str(d.get("arrivalTime", "")),
            ))
        return (travel_date, tuple(normalized))

    target_sig = _sig(payload.travelDate, payload.legs)
    existing = next(
        (j for j in db.list_journeys(user.userId) if j.status == "active" and _sig(j.travelDate, j.legs) == target_sig),
        None,
    )
    if existing:
        return existing.model_dump(by_alias=True)

    secured_payload = payload.model_copy(
        update={
            "userId": user.userId,
            "travellerName": user.displayName,
            "publicHandle": user.publicHandle,
            "travellerTag": user.travellerTag,
        }
    )
    journey = db.create_journey(secured_payload)
    return journey.model_dump(by_alias=True)


@app.get("/journeys/{journey_id}")
def get_journey(journey_id: str, user: UserPublic = Depends(require_user)):
    journey = get_store().get_journey(journey_id)
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
    if journey.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized to view this private journey.")
    return journey.model_dump(by_alias=True)


@app.put("/journeys/{journey_id}")
def update_journey(
    journey_id: str,
    payload: JourneyCreate,
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    existing = db.get_journey(journey_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Journey not found")
    if existing.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized to edit this trip.")
    secured_payload = payload.model_copy(
        update={
            "userId": user.userId,
            "travellerName": user.displayName,
            "publicHandle": user.publicHandle,
            "travellerTag": user.travellerTag,
        }
    )
    updated = db.update_journey(journey_id, secured_payload)
    return updated.model_dump(by_alias=True)  # type: ignore[union-attr]


@app.delete("/journeys/{journey_id}")
def cancel_journey(
    journey_id: str,
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    existing = db.get_journey(journey_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Journey not found")
    if existing.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this journey.")
    journey = db.cancel_journey(journey_id)
    return journey.model_dump(by_alias=True)  # type: ignore[union-attr]


@app.get("/journeys/{journey_id}/matches")
def get_journey_matches(
    journey_id: str,
    toleranceMinutes: int = Query(default=45, ge=5, le=180),
    delayMinutes: int = Query(default=0, ge=0, le=180),
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    target = db.get_journey(journey_id)
    if not target:
        raise HTTPException(status_code=404, detail="Journey not found")
    if target.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized to view matches for this journey.")

    blocked_ids = set(db.list_blocked_user_ids(user.userId))
    candidates = [j for j in db.list_journeys() if j.userId not in blocked_ids]
    matches = find_matches_for_journey(
        target,
        candidates,
        time_tolerance_minutes=toleranceMinutes,
        delay_minutes=delayMinutes,
    )
    return [m.model_dump(by_alias=True) for m in matches]


@app.get("/journeys/{journey_id}/transfer-insights")
def get_transfer_insights(
    journey_id: str,
    delayMinutes: int = Query(default=0, ge=0, le=180),
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    target = db.get_journey(journey_id)
    if not target:
        raise HTTPException(status_code=404, detail="Journey not found")
    if target.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized.")
    layovers = compute_transfer_layovers(target, delay_minutes=delayMinutes)
    enriched = []
    for lay in layovers:
        tips = db.list_tips(
            location=lay["locationId"],
            max_minutes=max(10, lay["layoverMinutes"]),
        )
        enriched.append({**lay, "recommendedTips": [t.model_dump() for t in tips[:3]]})
    return enriched


@app.post("/connections", status_code=201)
def create_connection(
    payload: ConnectionCreate,
    user: UserPublic = Depends(require_user),
):
    if payload.receiverId == user.userId:
        raise HTTPException(status_code=400, detail="Cannot connect with yourself.")
    db = get_store()
    src_journey = db.get_journey(payload.journeyId)
    if not src_journey or src_journey.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized to use this trip.")
    dst_journey = db.get_journey(payload.targetJourneyId)
    if not dst_journey or dst_journey.userId != payload.receiverId:
        raise HTTPException(status_code=404, detail="Target trip not found.")
    if payload.receiverId in db.list_blocked_user_ids(user.userId) or user.userId in db.list_blocked_user_ids(payload.receiverId):
        raise HTTPException(status_code=403, detail="Cannot connect with a blocked user.")
    rec_handle = (
        db.get_user_public_handle(payload.receiverId)
        if hasattr(db, "get_user_public_handle")
        else payload.receiverName
    )
    secured_payload = payload.model_copy(
        update={
            "requesterId": user.userId,
            "requesterName": user.publicHandle,
            "receiverName": rec_handle,
        }
    )
    conn = db.create_connection(secured_payload)
    conn.requesterHandle = user.publicHandle
    conn.receiverHandle = rec_handle
    return conn.model_dump()


@app.get("/connections")
def list_connections(user: UserPublic = Depends(require_user)):
    return [c.model_dump() for c in get_store().list_connections(user.userId)]


@app.patch("/connections/{connection_id}")
def update_connection(
    connection_id: str,
    payload: ConnectionUpdate,
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    existing = db.get_connection(connection_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Connection not found")
    if payload.status in ("accepted", "declined", "queued") and existing.receiverId != user.userId:
        raise HTTPException(status_code=403, detail="Only the receiver can accept, decline, or queue.")
    if payload.status == "withdrawn" and existing.requesterId != user.userId:
        raise HTTPException(status_code=403, detail="Only the requester can withdraw.")
    if payload.status == "disconnected" and user.userId not in (existing.requesterId, existing.receiverId):
        raise HTTPException(status_code=403, detail="Not authorized to disconnect.")
    conn = db.update_connection(connection_id, payload.status)
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    # Return mutual-consent peerSafeContact & peerDisplayName if accepted
    if conn.status == "accepted":
        peer_id = conn.receiverId if conn.requesterId == user.userId else conn.requesterId
        conn.peerSafeContact = db.get_safe_contact(peer_id)
        if hasattr(db, "get_user_display_name"):
            conn.peerDisplayName = db.get_user_display_name(peer_id)
    else:
        conn.peerSafeContact = None
        conn.peerDisplayName = None
    return conn.model_dump()


@app.post("/blocks", status_code=201)
def block_user(
    payload: BlockCreate,
    user: UserPublic = Depends(require_user),
):
    get_store().block_user(user.userId, payload.blockedUserId, payload.reason)
    return {"status": "blocked", "blockedUserId": payload.blockedUserId}


@app.get("/blocks")
def list_blocks(user: UserPublic = Depends(require_user)):
    return {"blockedUserIds": get_store().list_blocked_user_ids(user.userId)}


@app.delete("/blocks/{blocked_user_id}")
def unblock_user(blocked_user_id: str, user: UserPublic = Depends(require_user)):
    db = get_store()
    if hasattr(db, "unblock_user"):
        db.unblock_user(user.userId, blocked_user_id)
    return {"status": "unblocked", "blockedUserId": blocked_user_id}


@app.get("/tips")
def list_tips(
    location: Optional[str] = None,
    category: Optional[str] = None,
    maxMinutes: Optional[int] = None,
):
    return [t.model_dump() for t in get_store().list_tips(location, category, maxMinutes)]


@app.get("/locations/{location_id}/tips")
def get_location_tips(
    location_id: str,
    category: Optional[str] = None,
    maxMinutes: Optional[int] = None,
):
    return [t.model_dump() for t in get_store().list_tips(location_id, category, maxMinutes)]


@app.post("/tips", status_code=201)
def create_tip(
    payload: TravelTipCreate,
    user: UserPublic = Depends(require_user),
):
    _validate_tip_text(payload.title, payload.description)
    secured = payload.model_copy(
        update={
            "authorId": user.userId,
            "authorName": user.publicHandle,
            "sourceType": "user",
            "externalUrl": None,
        }
    )
    tip = get_store().create_tip(secured)
    return tip.model_dump()


@app.post("/tips/{tip_id}/helpful")
def vote_tip_helpful(tip_id: str, user: UserPublic = Depends(require_user)):
    tip = get_store().vote_tip_helpful(tip_id, user.userId)
    if not tip:
        raise HTTPException(status_code=404, detail="Tip not found")
    return tip.model_dump()


@app.post("/tips/{tip_id}/dislike")
def dislike_tip(tip_id: str, user: UserPublic = Depends(require_user)):
    db = get_store()
    if hasattr(db, "dislike_tip"):
        res = db.dislike_tip(tip_id, user.userId)
        if not res:
            raise HTTPException(status_code=404, detail="Tip not found")
        return res
    return {"tipId": tip_id, "removed": False}


@app.get("/connections/{connection_id}/messages")
def list_connection_messages(
    connection_id: str,
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    conn = db.get_connection(connection_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    if user.userId not in (conn.requesterId, conn.receiverId):
        raise HTTPException(status_code=403, detail="Not authorized to read messages.")
    if conn.status != "accepted":
        raise HTTPException(status_code=403, detail="Chat unlocks only after mutual acceptance.")
    return [m.model_dump() for m in db.list_messages(connection_id)]


@app.post("/connections/{connection_id}/messages", status_code=201)
def send_connection_message(
    connection_id: str,
    payload: ChatMessageCreate,
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    conn = db.get_connection(connection_id)
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    if user.userId not in (conn.requesterId, conn.receiverId):
        raise HTTPException(status_code=403, detail="Not authorized to send messages.")
    if conn.status != "accepted":
        raise HTTPException(status_code=403, detail="Chat unlocks only after mutual acceptance.")
    msg = db.add_message(connection_id, user.userId, user.displayName, payload.body)
    return msg.model_dump()


@app.post("/journeys/{journey_id}/safety-share", status_code=201)
def create_safety_share(
    journey_id: str,
    user: UserPublic = Depends(require_user),
):
    db = get_store()
    journey = db.get_journey(journey_id)
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
    if journey.userId != user.userId:
        raise HTTPException(status_code=403, detail="Not authorized to share this journey.")
    hub_summary = f"{journey.origin} -> {' -> '.join(l.to_loc for l in journey.legs)} ({journey.travelDate})"
    share = db.create_safety_share(journey_id, user.userId, hub_summary)
    return share.model_dump()


@app.get("/safety-share/{share_id}")
def get_safety_share(share_id: str):
    share = get_store().get_safety_share(share_id)
    if not share:
        raise HTTPException(status_code=404, detail="Safety share link not found")
    return share
