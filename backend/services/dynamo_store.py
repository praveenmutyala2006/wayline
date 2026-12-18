from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import boto3
from boto3.dynamodb.conditions import Attr, Key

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
from services.seed_data import get_seed_journeys, get_seed_tips
from services.sqlite_store import SQLiteStore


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
        self._auth_helper = SQLiteStore("/tmp/wayline_auth.db")
        self._seed_if_empty()

    def _seed_if_empty(self) -> None:
        j_scan = self.journeys_table.scan(Limit=1)
        if not j_scan.get("Items"):
            for j in get_seed_journeys():
                self.journeys_table.put_item(Item=j.model_dump(by_alias=True))
        t_scan = self.tips_table.scan(Limit=1)
        if not t_scan.get("Items"):
            for t in get_seed_tips():
                self.tips_table.put_item(Item=t.model_dump())

        # Seed demo users in ConnectionsTable with prefix USER#
        u_check = self.connections_table.get_item(Key={"connectionId": "USER#aarav@wayline.demo"}).get("Item")
        if not u_check:
            pw_hash = self._auth_helper._hash_password("wayline-demo-2026")
            demo_users = [
                ("user_demo", "aarav@wayline.demo", "Aarav Sharma", "@aarav", "B.Tech · Amritapuri", "Telegram: @aarav_sharma · Meet near Kochi Gate 1"),
                ("user_ananya", "ananya@wayline.demo", "Ananya Nair", "@ananya", "B.Tech CSE · Amritapuri", "Telegram: @ananya_nair · Ernakulam South Waiting Hall"),
                ("user_rohan", "rohan@wayline.demo", "Rohan Menon", "@rohan", "M.Tech · Kollam", "Email: rohan.menon@campus.edu · Coach B2"),
                ("user_meera", "meera@wayline.demo", "Meera Krishnan", "@meera", "Solo Traveller · Alappuzha", "Telegram: @meera_k · KSRTC Feeder Stop"),
                ("user_karthik", "karthik@wayline.demo", "Karthik Varma", "@karthik", "Student · Amritapuri", "Telegram: @karthik_v · Kayamkulam West Gate"),
            ]
            for uid, email, name, handle, tag, contact in demo_users:
                self.connections_table.put_item(
                    Item={
                        "connectionId": f"USER#{email}",
                        "recordType": "USER",
                        "userId": uid,
                        "email": email,
                        "passwordHash": pw_hash,
                        "displayName": name,
                        "publicHandle": handle,
                        "travellerTag": tag,
                        "safeContact": contact,
                    }
                )

    def signup_user(self, payload: UserSignup) -> AuthResponse:
        email = payload.email.strip().lower()
        raw_handle = (payload.publicHandle or email.split("@")[0]).strip().lstrip("@").lower()
        public_handle = f"@{raw_handle}"
        if self.connections_table.get_item(Key={"connectionId": f"USER#{email}"}).get("Item"):
            raise ValueError("An account with this email already exists.")
        dup_handle = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("publicHandle").eq(public_handle),
            Limit=1,
        ).get("Items")
        if dup_handle:
            raise ValueError(f"Public handle {public_handle} is already taken.")

        uid = f"user_{uuid.uuid4().hex[:8]}"
        pw_hash = self._auth_helper._hash_password(payload.password)
        self.connections_table.put_item(
            Item={
                "connectionId": f"USER#{email}",
                "recordType": "USER",
                "userId": uid,
                "email": email,
                "passwordHash": pw_hash,
                "displayName": payload.displayName.strip(),
                "publicHandle": public_handle,
                "travellerTag": payload.travellerTag.strip(),
                "safeContact": payload.safeContact.strip(),
                "age": payload.age,
                "gender": (payload.gender or "").strip(),
            }
        )
        user_pub = UserPublic(
            userId=uid,
            email=email,
            displayName=payload.displayName.strip(),
            publicHandle=public_handle,
            travellerTag=payload.travellerTag.strip(),
            safeContact=payload.safeContact.strip(),
        )
        return AuthResponse(token=self._auth_helper._issue_token(user_pub), user=user_pub)

    def login_user(self, payload: UserLogin) -> Optional[AuthResponse]:
        email = payload.email.strip().lower()
        row = self.connections_table.get_item(Key={"connectionId": f"USER#{email}"}).get("Item")
        if not row or not self._auth_helper._verify_password(payload.password, row["passwordHash"]):
            return None
        user_pub = UserPublic(
            userId=row["userId"],
            email=row["email"],
            displayName=row["displayName"],
            publicHandle=row.get("publicHandle", f"@{email.split('@')[0]}"),
            travellerTag=row["travellerTag"],
            safeContact=row["safeContact"],
        )
        return AuthResponse(token=self._auth_helper._issue_token(user_pub), user=user_pub)

    def get_user_by_token(self, token: str) -> Optional[UserPublic]:
        return self._auth_helper._verify_stateless_token(token)

    def get_safe_contact(self, user_id: str) -> Optional[str]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
            Limit=1,
        ).get("Items")
        return items[0]["safeContact"] if items else None

    def list_journeys(self, user_id: Optional[str] = None) -> list[Journey]:
        if user_id:
            resp = self.journeys_table.scan(FilterExpression=Attr("userId").eq(user_id))
        else:
            resp = self.journeys_table.scan()
        return [Journey(**item) for item in resp.get("Items", [])]

    def get_journey(self, journey_id: str) -> Optional[Journey]:
        item = self.journeys_table.get_item(Key={"journeyId": journey_id}).get("Item")
        return Journey(**item) if item else None

    def create_journey(self, payload: JourneyCreate) -> Journey:
        jid = f"journey_{uuid.uuid4().hex[:8]}"
        journey = Journey(journeyId=jid, status="active", **payload.model_dump())
        self.journeys_table.put_item(Item=journey.model_dump(by_alias=True))
        return journey

    def update_journey(self, journey_id: str, payload: JourneyCreate) -> Optional[Journey]:
        existing = self.get_journey(journey_id)
        if not existing:
            return None
        updated = Journey(journeyId=journey_id, status=existing.status, **payload.model_dump())
        self.journeys_table.put_item(Item=updated.model_dump(by_alias=True))
        return updated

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
        self.connections_table.put_item(Item={**conn.model_dump(), "recordType": "CONN"})
        return conn

    def get_connection(self, connection_id: str) -> Optional[Connection]:
        item = self.connections_table.get_item(Key={"connectionId": connection_id}).get("Item")
        if not item or item.get("recordType", "CONN") != "CONN":
            return None
        return Connection(**item)

    def list_connections(self, user_id: Optional[str] = None) -> list[Connection]:
        if user_id:
            resp = self.connections_table.scan(
                FilterExpression=(Attr("requesterId").eq(user_id) | Attr("receiverId").eq(user_id))
            )
        else:
            resp = self.connections_table.scan(FilterExpression=Attr("requesterId").exists())
        results: list[Connection] = []
        for item in resp.get("Items", []):
            if item.get("recordType", "CONN") != "CONN":
                continue
            c = Connection(**item)
            if c.status == "accepted" and user_id:
                peer_id = c.receiverId if c.requesterId == user_id else c.requesterId
                c.peerSafeContact = self.get_safe_contact(peer_id)
            results.append(c)
        return results

    def update_connection(self, connection_id: str, status: str) -> Optional[Connection]:
        existing = self.get_connection(connection_id)
        if not existing:
            return None
        self.connections_table.update_item(
            Key={"connectionId": connection_id},
            UpdateExpression="SET #s = :val",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":val": status},
        )
        existing.status = status  # type: ignore[assignment]
        return existing

    def block_user(self, blocker_id: str, blocked_user_id: str, reason: str = "") -> None:
        self.connections_table.put_item(
            Item={
                "connectionId": f"BLOCK#{blocker_id}#{blocked_user_id}",
                "recordType": "BLOCK",
                "blockerId": blocker_id,
                "blockedUserId": blocked_user_id,
                "reason": reason,
            }
        )

    def list_blocked_user_ids(self, blocker_id: str) -> list[str]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("BLOCK") & Attr("blockerId").eq(blocker_id)
        ).get("Items", [])
        return [i["blockedUserId"] for i in items]

    def list_messages(self, connection_id: str) -> list[ChatMessage]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("MSG") & Attr("parentConnId").eq(connection_id)
        ).get("Items", [])
        msgs = [ChatMessage(**i) for i in items]
        msgs.sort(key=lambda m: m.createdAt)
        return msgs

    def add_message(self, connection_id: str, sender_id: str, sender_name: str, body: str) -> ChatMessage:
        msg = ChatMessage(
            messageId=f"msg_{uuid.uuid4().hex[:8]}",
            connectionId=connection_id,
            senderId=sender_id,
            senderName=sender_name,
            body=body.strip(),
            createdAt=datetime.now(timezone.utc).isoformat(),
        )
        self.connections_table.put_item(
            Item={
                **msg.model_dump(),
                "connectionId": f"MSG#{msg.messageId}",
                "parentConnId": connection_id,
                "recordType": "MSG",
            }
        )
        return msg

    def create_safety_share(self, journey_id: str, user_id: str, hub_summary: str) -> SafetyShareResponse:
        sid = f"share_{uuid.uuid4().hex[:10]}"
        now = datetime.now(timezone.utc)
        expires = (now + timedelta(hours=24)).isoformat()
        self.connections_table.put_item(
            Item={
                "connectionId": f"SHARE#{sid}",
                "recordType": "SHARE",
                "shareId": sid,
                "journeyId": journey_id,
                "userId": user_id,
                "hubSummary": hub_summary,
                "createdAt": now.isoformat(),
                "expiresAt": expires,
            }
        )
        return SafetyShareResponse(
            shareId=sid,
            journeyId=journey_id,
            sharePath=f"/safety/{sid}",
            hubSummary=hub_summary,
            expiresAt=expires,
        )

    def get_safety_share(self, share_id: str) -> Optional[dict]:
        item = self.connections_table.get_item(Key={"connectionId": f"SHARE#{share_id}"}).get("Item")
        if not item:
            return None
        return {
            "shareId": item["shareId"],
            "journeyId": item["journeyId"],
            "hubSummary": item["hubSummary"],
            "expiresAt": item["expiresAt"],
            "createdAt": item["createdAt"],
        }

    def list_tips(
        self,
        location: Optional[str] = None,
        category: Optional[str] = None,
        max_minutes: Optional[int] = None,
    ) -> list[TravelTip]:
        if location:
            loc_id, _ = normalize_location(location)
            resp = self.tips_table.query(KeyConditionExpression=Key("locationId").eq(loc_id))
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
