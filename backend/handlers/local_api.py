from __future__ import annotations

import os
from typing import Optional
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from models.schemas import (
    BlockCreate,
    ConnectionCreate,
    ConnectionUpdate,
    JourneyCreate,
    TravelTipCreate,
)
from services.matching_engine import compute_transfer_layovers, find_matches_for_journey
from services.sqlite_store import SQLiteStore

app = FastAPI(
    title="Wayline API",
    description="Deterministic multi-modal partial-journey matching & transfer-point knowledge API",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_store():
    if os.getenv("USE_DYNAMODB", "").lower() == "true":
        from services.dynamo_store import DynamoDBStore

        return DynamoDBStore()
    return _sqlite_store


_sqlite_store = SQLiteStore()


@app.get("/health")
def health():
    return {"status": "ok", "service": "wayline-api", "storage": "sqlite"}


@app.get("/journeys")
def list_journeys(userId: Optional[str] = None):
    return [j.model_dump(by_alias=True) for j in get_store().list_journeys(userId)]


@app.post("/journeys", status_code=201)
def create_journey(payload: JourneyCreate):
    if not payload.confirmAdult:
        raise HTTPException(status_code=400, detail="Adult-only (18+) confirmation required.")
    if not payload.legs:
        raise HTTPException(status_code=400, detail="Journey must include at least one leg.")
    journey = get_store().create_journey(payload)
    return journey.model_dump(by_alias=True)


@app.get("/journeys/{journey_id}")
def get_journey(journey_id: str):
    journey = get_store().get_journey(journey_id)
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")
    return journey.model_dump(by_alias=True)


@app.put("/journeys/{journey_id}")
def update_journey(
    journey_id: str,
    payload: JourneyCreate,
    x_user_id: Optional[str] = Header(default=None),
):
    db = get_store()
    existing = db.get_journey(journey_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Journey not found")
    if x_user_id and existing.userId != x_user_id:
        raise HTTPException(status_code=403, detail="Not authorized to edit this journey")
    updated = db.update_journey(journey_id, payload)
    return updated.model_dump(by_alias=True)  # type: ignore[union-attr]


@app.delete("/journeys/{journey_id}")
def cancel_journey(
    journey_id: str,
    x_user_id: Optional[str] = Header(default=None),
):
    db = get_store()
    existing = db.get_journey(journey_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Journey not found")
    if x_user_id and existing.userId != x_user_id:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this journey")
    journey = db.cancel_journey(journey_id)
    return journey.model_dump(by_alias=True)  # type: ignore[union-attr]


@app.get("/journeys/{journey_id}/matches")
def get_journey_matches(
    journey_id: str,
    toleranceMinutes: int = Query(default=45, ge=5, le=180),
    delayMinutes: int = Query(default=0, ge=0, le=180),
):
    db = get_store()
    target = db.get_journey(journey_id)
    if not target:
        raise HTTPException(status_code=404, detail="Journey not found")

    blocked_ids = set(db.list_blocked_user_ids(target.userId)) if hasattr(db, "list_blocked_user_ids") else set()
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
):
    db = get_store()
    target = db.get_journey(journey_id)
    if not target:
        raise HTTPException(status_code=404, detail="Journey not found")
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
def create_connection(payload: ConnectionCreate):
    if payload.requesterId == payload.receiverId:
        raise HTTPException(status_code=400, detail="Cannot connect with yourself.")
    conn = get_store().create_connection(payload)
    return conn.model_dump()


@app.get("/connections")
def list_connections(userId: Optional[str] = None):
    return [c.model_dump() for c in get_store().list_connections(userId)]


@app.patch("/connections/{connection_id}")
def update_connection(
    connection_id: str,
    payload: ConnectionUpdate,
    x_user_id: Optional[str] = Header(default=None),
):
    db = get_store()
    if hasattr(db, "get_connection"):
        existing = db.get_connection(connection_id)
        if not existing:
            raise HTTPException(status_code=404, detail="Connection not found")
        if x_user_id:
            if payload.status in ("accepted", "declined") and existing.receiverId != x_user_id:
                raise HTTPException(status_code=403, detail="Only the receiver can accept or decline.")
            if payload.status == "withdrawn" and existing.requesterId != x_user_id:
                raise HTTPException(status_code=403, detail="Only the requester can withdraw.")
    conn = db.update_connection(connection_id, payload.status)
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    return conn.model_dump()


@app.post("/blocks", status_code=201)
def block_user(payload: BlockCreate):
    db = get_store()
    if hasattr(db, "block_user"):
        db.block_user(payload.blockerId, payload.blockedUserId, payload.reason)
    return {"status": "blocked", "blockedUserId": payload.blockedUserId}


@app.get("/blocks")
def list_blocks(userId: str):
    db = get_store()
    if hasattr(db, "list_blocked_user_ids"):
        return {"blockedUserIds": db.list_blocked_user_ids(userId)}
    return {"blockedUserIds": []}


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
def create_tip(payload: TravelTipCreate):
    tip = get_store().create_tip(payload)
    return tip.model_dump()


@app.post("/tips/{tip_id}/helpful")
def vote_tip_helpful(tip_id: str):
    tip = get_store().vote_tip_helpful(tip_id)
    if not tip:
        raise HTTPException(status_code=404, detail="Tip not found")
    return tip.model_dump()
