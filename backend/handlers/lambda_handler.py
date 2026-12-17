from __future__ import annotations

import json
import os
from typing import Any

from models.schemas import (
    ConnectionCreate,
    ConnectionUpdate,
    JourneyCreate,
    TravelTipCreate,
)
from services.matching_engine import compute_transfer_layovers, find_matches_for_journey
from services.store import store as in_memory_store


def _get_active_store():
    if os.getenv("USE_DYNAMODB", "").lower() == "true" or os.getenv("JOURNEYS_TABLE"):
        from services.dynamo_store import DynamoDBStore

        return DynamoDBStore()
    return in_memory_store


def _response(status_code: int, body: Any) -> dict[str, Any]:
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
        },
        "body": json.dumps(body, default=str),
    }


def handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    """AWS Lambda entrypoint for API Gateway HTTP API v2 proxy integration."""
    method = (
        event.get("requestContext", {}).get("http", {}).get("method")
        or event.get("httpMethod")
        or "GET"
    ).upper()
    path = event.get("rawPath") or event.get("path") or "/"
    query = event.get("queryStringParameters") or {}

    if method == "OPTIONS":
        return _response(204, {})

    raw_body = event.get("body") or "{}"
    try:
        body = json.loads(raw_body) if isinstance(raw_body, str) else raw_body
    except json.JSONDecodeError:
        return _response(400, {"detail": "Invalid JSON body"})

    db = _get_active_store()

    try:
        if method == "GET" and path == "/health":
            return _response(200, {"status": "ok", "service": "wayline-lambda"})

        if method == "GET" and path == "/journeys":
            return _response(
                200,
                [j.model_dump(by_alias=True) for j in db.list_journeys(query.get("userId"))],
            )

        if method == "POST" and path == "/journeys":
            payload = JourneyCreate(**body)
            if not payload.confirmAdult:
                return _response(400, {"detail": "Adult-only (18+) confirmation required."})
            if not payload.legs:
                return _response(400, {"detail": "Journey must include at least one leg."})
            return _response(201, db.create_journey(payload).model_dump(by_alias=True))

        if path.startswith("/journeys/") and path.endswith("/transfer-insights") and method == "GET":
            journey_id = path.split("/")[2]
            target = db.get_journey(journey_id)
            if not target:
                return _response(404, {"detail": "Journey not found"})
            raw_delay = int(query.get("delayMinutes", 0))
            if raw_delay < 0 or raw_delay > 180:
                return _response(400, {"detail": "delayMinutes must be between 0 and 180."})
            layovers = compute_transfer_layovers(target, delay_minutes=raw_delay)
            enriched = []
            for lay in layovers:
                tips = db.list_tips(
                    location=lay["locationId"],
                    max_minutes=max(10, lay["layoverMinutes"]),
                )
                enriched.append({**lay, "recommendedTips": [t.model_dump() for t in tips[:3]]})
            return _response(200, enriched)

        if path.startswith("/journeys/") and path.endswith("/matches") and method == "GET":
            journey_id = path.split("/")[2]
            target = db.get_journey(journey_id)
            if not target:
                return _response(404, {"detail": "Journey not found"})
            tol = int(query.get("toleranceMinutes", 45))
            delay = int(query.get("delayMinutes", 0))
            if tol < 5 or tol > 180 or delay < 0 or delay > 180:
                return _response(400, {"detail": "Invalid toleranceMinutes or delayMinutes bounds."})
            matches = find_matches_for_journey(target, db.list_journeys(), tol, delay)
            return _response(200, [m.model_dump(by_alias=True) for m in matches])

        if path.startswith("/journeys/") and method in ("GET", "DELETE"):
            journey_id = path.split("/")[2]
            if method == "GET":
                j = db.get_journey(journey_id)
                return _response(200, j.model_dump(by_alias=True)) if j else _response(404, {"detail": "Journey not found"})
            j = db.cancel_journey(journey_id)
            return _response(200, j.model_dump(by_alias=True)) if j else _response(404, {"detail": "Journey not found"})

        if method == "POST" and path == "/connections":
            payload = ConnectionCreate(**body)
            return _response(201, db.create_connection(payload).model_dump())

        if method == "GET" and path == "/connections":
            return _response(
                200,
                [c.model_dump() for c in db.list_connections(query.get("userId"))],
            )

        if path.startswith("/connections/") and method == "PATCH":
            cid = path.split("/")[2]
            payload = ConnectionUpdate(**body)
            c = db.update_connection(cid, payload.status)
            return _response(200, c.model_dump()) if c else _response(404, {"detail": "Connection not found"})

        if method == "GET" and path == "/tips":
            max_m = int(query["maxMinutes"]) if "maxMinutes" in query else None
            tips = db.list_tips(query.get("location"), query.get("category"), max_m)
            return _response(200, [t.model_dump() for t in tips])

        if method == "POST" and path == "/tips":
            payload = TravelTipCreate(**body)
            return _response(201, db.create_tip(payload).model_dump())

        if path.startswith("/tips/") and path.endswith("/helpful") and method == "POST":
            tid = path.split("/")[2]
            tip = db.vote_tip_helpful(tid)
            return _response(200, tip.model_dump()) if tip else _response(404, {"detail": "Tip not found"})

        return _response(404, {"detail": f"Route not found: {method} {path}"})
    except Exception as exc:
        return _response(400, {"detail": str(exc)})
