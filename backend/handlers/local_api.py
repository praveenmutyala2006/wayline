from __future__ import annotations

import os
from typing import Optional
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from models.schemas import (
    BlockCreate,
    ChatMessageCreate,
    ConnectionCreate,
    ConnectionUpdate,
    JourneyCreate,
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


@app.get("/health")
def health():
    return {"status": "ok", "service": "wayline-api", "storage": "sqlite"}


@app.post("/auth/signup", status_code=201)
def signup(payload: UserSignup):
    if not payload.confirmAdult or payload.age < 18:
        raise HTTPException(status_code=400, detail="Adult-only (18+) confirmation required.")
    if len(payload.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")
    if not payload.safeContact.strip():
        raise HTTPException(status_code=400, detail="Provide a safe contact handle (e.g. Telegram or campus meetup note).")
    try:
        return get_store().signup_user(payload).model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.post("/auth/login")
def login(payload: UserLogin):
    auth = get_store().login_user(payload)
    if not auth:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return auth.model_dump()


@app.get("/auth/me")
def me(user: UserPublic = Depends(require_user)):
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
        raise HTTPException(status_code=400, detail="Journey must include at least one leg.")
    secured_payload = payload.model_copy(
        update={
            "userId": user.userId,
            "travellerName": user.displayName,
            "travellerTag": user.travellerTag,
        }
    )
    journey = get_store().create_journey(secured_payload)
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
        raise HTTPException(status_code=403, detail="Not authorized to edit this journey.")
    secured_payload = payload.model_copy(
        update={
            "userId": user.userId,
            "travellerName": user.displayName,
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
    secured_payload = payload.model_copy(
        update={
            "requesterId": user.userId,
            "requesterName": user.displayName,
        }
    )
    conn = get_store().create_connection(secured_payload)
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
    # Return mutual-consent peerSafeContact if accepted
    if conn.status == "accepted":
        peer_id = conn.receiverId if conn.requesterId == user.userId else conn.requesterId
        conn.peerSafeContact = db.get_safe_contact(peer_id)
    else:
        conn.peerSafeContact = None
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
    secured = payload.model_copy(
        update={
            "authorId": user.userId,
            "authorName": user.displayName,
        }
    )
    tip = get_store().create_tip(secured)
    return tip.model_dump()


@app.post("/tips/{tip_id}/helpful")
def vote_tip_helpful(tip_id: str):
    tip = get_store().vote_tip_helpful(tip_id)
    if not tip:
        raise HTTPException(status_code=404, detail="Tip not found")
    return tip.model_dump()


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
