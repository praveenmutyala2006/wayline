from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from typing import Optional

import boto3
from boto3.dynamodb.conditions import Attr, Key

from models.schemas import (
    Connection,
    ConnectionCreate,
    Journey,
    JourneyCreate,
    TravelTip,
    TravelTipCreate,
)
from services.route_registry import normalize_location


class DynamoDBStore:
    """
    Amazon DynamoDB-backed repository for AWS Lambda deployment.
    Uses PAY_PER_REQUEST tables defined in infrastructure/template.yaml.
    """

    def __init__(self) -> None:
        dynamodb = boto3.resource("dynamodb")
        self.journeys_table = dynamodb.Table(os.environ["JOURNEYS_TABLE"])
        self.connections_table = dynamodb.Table(os.environ["CONNECTIONS_TABLE"])
        self.tips_table = dynamodb.Table(os.environ["TIPS_TABLE"])

    def list_journeys(self, user_id: Optional[str] = None) -> list[Journey]:
        if user_id:
            resp = self.journeys_table.scan(
                FilterExpression=Attr("userId").eq(user_id)
            )
        else:
            resp = self.journeys_table.scan()
        return [Journey(**item) for item in resp.get("Items", [])]

    def get_journey(self, journey_id: str) -> Optional[Journey]:
        resp = self.journeys_table.get_item(Key={"journeyId": journey_id})
        item = resp.get("Item")
        return Journey(**item) if item else None

    def create_journey(self, payload: JourneyCreate) -> Journey:
        jid = f"journey_{uuid.uuid4().hex[:8]}"
        journey = Journey(journeyId=jid, status="active", **payload.model_dump())
        self.journeys_table.put_item(Item=journey.model_dump(by_alias=True))
        return journey

    def cancel_journey(self, journey_id: str) -> Optional[Journey]:
        existing = self.get_journey(journey_id)
        if not existing:
            return None
        self.journeys_table.update_item(
            Key={"journeyId": journey_id},
            UpdateExpression="SET #s = :val",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":val": "cancelled"},
        )
        existing.status = "cancelled"
        return existing

    def create_connection(self, payload: ConnectionCreate) -> Connection:
        cid = f"conn_{uuid.uuid4().hex[:8]}"
        conn = Connection(
            connectionId=cid,
            status="pending",
            createdAt=datetime.now(timezone.utc).isoformat(),
            **payload.model_dump(),
        )
        self.connections_table.put_item(Item=conn.model_dump())
        return conn

    def list_connections(self, user_id: Optional[str] = None) -> list[Connection]:
        if user_id:
            resp = self.connections_table.scan(
                FilterExpression=Attr("requesterId").eq(user_id)
                | Attr("receiverId").eq(user_id)
            )
        else:
            resp = self.connections_table.scan()
        return [Connection(**item) for item in resp.get("Items", [])]

    def update_connection(self, connection_id: str, status: str) -> Optional[Connection]:
        resp = self.connections_table.get_item(Key={"connectionId": connection_id})
        item = resp.get("Item")
        if not item:
            return None
        self.connections_table.update_item(
            Key={"connectionId": connection_id},
            UpdateExpression="SET #s = :val",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":val": status},
        )
        item["status"] = status
        return Connection(**item)

    def list_tips(
        self,
        location: Optional[str] = None,
        category: Optional[str] = None,
        max_minutes: Optional[int] = None,
    ) -> list[TravelTip]:
        if location:
            loc_id, _ = normalize_location(location)
            resp = self.tips_table.query(
                KeyConditionExpression=Key("locationId").eq(loc_id)
            )
        else:
            resp = self.tips_table.scan()

        items = [TravelTip(**item) for item in resp.get("Items", [])]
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
        self.tips_table.put_item(Item=tip.model_dump())
        return tip

    def vote_tip_helpful(self, tip_id: str) -> Optional[TravelTip]:
        resp = self.tips_table.scan(FilterExpression=Attr("tipId").eq(tip_id))
        items = resp.get("Items", [])
        if not items:
            return None
        item = items[0]
        new_count = int(item.get("helpfulCount", 0)) + 1
        self.tips_table.update_item(
            Key={"locationId": item["locationId"], "tipId": tip_id},
            UpdateExpression="SET helpfulCount = :val",
            ExpressionAttributeValues={":val": new_count},
        )
        item["helpfulCount"] = new_count
        return TravelTip(**item)
