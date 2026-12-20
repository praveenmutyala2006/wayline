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
from services.seed_data import get_demo_incoming_connections, get_seed_journeys, get_seed_tips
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
        j_seed_check = self.journeys_table.get_item(Key={"journeyId": "journey_seed_7"}).get("Item")
        if not j_seed_check:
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
                ("user_demo", "aarav@wayline.demo", "Aarav Sharma", "@blue_elephant", "Frequent rail & air traveller", "Telegram: @blue_elephant · Meet near Gate 1"),
                ("user_ananya", "ananya@wayline.demo", "Ananya Nair", "@pink_panther", "Intercity commuter", "Telegram: @pink_panther · Main Waiting Hall"),
                ("user_rohan", "rohan@wayline.demo", "Rohan Menon", "@amber_tiger", "Regional rail traveller", "Email: amber_tiger@wayline.demo · Coach B2"),
                ("user_meera", "meera@wayline.demo", "Meera Krishnan", "@mint_dolphin", "Solo traveller", "Telegram: @mint_dolphin · Feeder Stop"),
                ("user_karthik", "karthik@wayline.demo", "Karthik Varma", "@coral_peacock", "Local commuter", "Telegram: @coral_peacock · West Gate"),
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
        if not self.connections_table.get_item(Key={"connectionId": "conn_seed_1_user_demo"}).get("Item"):
            now_iso = datetime.now(timezone.utc).isoformat()
            for c in get_demo_incoming_connections("user_demo", "Aarav Sharma", "@blue_elephant", now_iso):
                self.connections_table.put_item(Item={**c, "recordType": "CONN"})

    def signup_user(self, payload: UserSignup) -> AuthResponse:
        email = payload.email.strip().lower()
        raw_handle = (payload.publicHandle or email.split("@")[0]).strip().lstrip("@").lower()
        public_handle = f"@{raw_handle}"
        if self.connections_table.get_item(Key={"connectionId": f"USER#{email}"}).get("Item"):
            raise ValueError("An account with this email already exists.")
        dup_handle = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("publicHandle").eq(public_handle),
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

    def revoke_session(self, token: str) -> None:
        import hashlib
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        self.connections_table.put_item(
            Item={
                "connectionId": f"REVOKED#{token_hash}",
                "recordType": "REVOKED",
                "revokedAt": datetime.now(timezone.utc).isoformat(),
            }
        )

    def get_user_by_token(self, token: str) -> Optional[UserPublic]:
        import hashlib
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        if self.connections_table.get_item(Key={"connectionId": f"REVOKED#{token_hash}"}).get("Item"):
            return None
        user = self._auth_helper._verify_stateless_token(token)
        if not user:
            return None
        row = self.connections_table.get_item(
            Key={"connectionId": f"USER#{user.email.strip().lower()}"}
        ).get("Item")
        if row:
            return UserPublic(
                userId=row["userId"],
                email=row["email"],
                displayName=row["displayName"],
                publicHandle=row.get("publicHandle", f"@{row['email'].split('@')[0]}"),
                travellerTag=row["travellerTag"],
                safeContact=row["safeContact"],
            )
        return user

    def get_safe_contact(self, user_id: str) -> Optional[str]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
        ).get("Items")
        return items[0]["safeContact"] if items else None

    def get_user_public_handle(self, user_id: str) -> str:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
        ).get("Items")
        if not items:
            return "@traveller"
        return items[0].get("publicHandle", f"@{items[0]['email'].split('@')[0]}")

    def get_user_display_name(self, user_id: str) -> Optional[str]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
        ).get("Items")
        return items[0]["displayName"] if items else None

    def set_user_public_key(self, user_id: str, public_key: str) -> None:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
        ).get("Items")
        if items:
            self.connections_table.update_item(
                Key={"connectionId": items[0]["connectionId"]},
                UpdateExpression="SET publicKey = :k",
                ExpressionAttributeValues={":k": public_key},
            )

    def get_user_public_key(self, user_id: str) -> Optional[str]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
        ).get("Items")
        return items[0].get("publicKey") if items else None

    def has_user_by_email(self, email: str) -> bool:
        norm_email = email.strip().lower()
        row = self.connections_table.get_item(Key={"connectionId": f"USER#{norm_email}"}).get("Item")
        return row is not None

    def google_auth_user(
        self,
        email: str,
        display_name: str,
        age: int,
        public_handle: Optional[str] = None,
        safe_contact: Optional[str] = None,
    ) -> AuthResponse:
        norm_email = email.strip().lower()
        row = self.connections_table.get_item(Key={"connectionId": f"USER#{norm_email}"}).get("Item")
        if row:
            user_pub = UserPublic(
                userId=row["userId"],
                email=row["email"],
                displayName=row["displayName"],
                publicHandle=row.get("publicHandle", f"@{norm_email.split('@')[0]}"),
                travellerTag=row["travellerTag"],
                safeContact=row["safeContact"],
            )
        else:
            uid = f"user_{uuid.uuid4().hex[:8]}"
            raw_h = (public_handle or f"anon_{norm_email.split('@')[0][:8]}").strip().lstrip("@").lower()
            handle = f"@{raw_h}"
            pw_hash = self._auth_helper._hash_password(uuid.uuid4().hex)
            contact = (safe_contact or norm_email).strip()
            self.connections_table.put_item(
                Item={
                    "connectionId": f"USER#{norm_email}",
                    "recordType": "USER",
                    "userId": uid,
                    "email": norm_email,
                    "passwordHash": pw_hash,
                    "displayName": display_name.strip(),
                    "publicHandle": handle,
                    "travellerTag": "Google-verified traveller",
                    "safeContact": contact,
                    "age": age,
                    "gender": "",
                }
            )
            user_pub = UserPublic(
                userId=uid,
                email=norm_email,
                displayName=display_name.strip(),
                publicHandle=handle,
                travellerTag="Google-verified traveller",
                safeContact=contact,
            )
            now_iso = datetime.now(timezone.utc).isoformat()
            for c in get_demo_incoming_connections(uid, display_name.strip(), handle, now_iso):
                self.connections_table.put_item(Item={**c, "recordType": "CONN"})
        return AuthResponse(token=self._auth_helper._issue_token(user_pub), user=user_pub)

    def list_journeys(self, user_id: Optional[str] = None) -> list[Journey]:
        if user_id:
            resp = self.journeys_table.scan(FilterExpression=Attr("userId").eq(user_id))
        else:
            resp = self.journeys_table.scan()
        return [Journey(**item) for item in resp.get("Items", []) if item.get("status", "active") == "active"]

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
            req_handle = self.get_user_public_handle(c.requesterId)
            rec_handle = self.get_user_public_handle(c.receiverId)
            c.requesterName = req_handle
            c.requesterHandle = req_handle
            c.receiverName = rec_handle
            c.receiverHandle = rec_handle
            if c.status == "accepted" and user_id:
                peer_id = c.receiverId if c.requesterId == user_id else c.requesterId
                c.peerSafeContact = self.get_safe_contact(peer_id)
                c.peerDisplayName = self.get_user_display_name(peer_id)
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

    def unblock_user(self, blocker_id: str, blocked_user_id: str) -> None:
        self.connections_table.delete_item(
            Key={"connectionId": f"BLOCK#{blocker_id}#{blocked_user_id}"}
        )

    def update_user_profile(
        self,
        user_id: str,
        public_handle: Optional[str] = None,
        display_name: Optional[str] = None,
        traveller_tag: Optional[str] = None,
        safe_contact: Optional[str] = None,
    ) -> Optional[UserPublic]:
        items = self.connections_table.scan(
            FilterExpression=Attr("recordType").eq("USER") & Attr("userId").eq(user_id),
        ).get("Items", [])
        if not items:
            return None
        row = items[0]
        current_handle = row.get("publicHandle", f"@{row['email'].split('@')[0]}")
        new_handle = current_handle
        if public_handle and public_handle.strip():
            cand = f"@{public_handle.strip().lstrip('@').lower()}"
            if cand != current_handle:
                dup = self.connections_table.scan(
                    FilterExpression=Attr("recordType").eq("USER") & Attr("publicHandle").eq(cand),
                ).get("Items", [])
                if any(d.get("userId") != user_id for d in dup):
                    raise ValueError(f"Public handle {cand} is already taken.")
                new_handle = cand
        new_name = display_name.strip() if display_name and display_name.strip() else row["displayName"]
        new_tag = traveller_tag.strip() if traveller_tag and traveller_tag.strip() else row["travellerTag"]
        new_contact = safe_contact.strip() if safe_contact and safe_contact.strip() else row["safeContact"]
        self.connections_table.update_item(
            Key={"connectionId": row["connectionId"]},
            UpdateExpression="SET publicHandle = :h, displayName = :n, travellerTag = :t, safeContact = :c",
            ExpressionAttributeValues={":h": new_handle, ":n": new_name, ":t": new_tag, ":c": new_contact},
        )
        # Sync active journeys' publicHandle in DynamoDB
        if new_handle != current_handle:
            j_items = self.journeys_table.scan(FilterExpression=Attr("userId").eq(user_id)).get("Items", [])
            for ji in j_items:
                self.journeys_table.update_item(
                    Key={"journeyId": ji["journeyId"]},
                    UpdateExpression="SET publicHandle = :h",
                    ExpressionAttributeValues={":h": new_handle},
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
        if item["expiresAt"] <= datetime.now(timezone.utc).isoformat():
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

        items = [TravelTip(**item) for item in resp.get("Items", []) if not item.get("isHidden")]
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
        self.tips_table.put_item(Item=tip.model_dump())
        return tip

    def vote_tip_helpful(self, tip_id: str, user_id: Optional[str] = None) -> Optional[TravelTip]:
        resp = self.tips_table.scan(FilterExpression=Attr("tipId").eq(tip_id))
        items = resp.get("Items", [])
        if not items or items[0].get("isHidden"):
            return None
        item = items[0]
        if user_id:
            vote_key = f"TIPVOTE#{user_id}#{tip_id}"
            if self.connections_table.get_item(Key={"connectionId": vote_key}).get("Item"):
                return TravelTip(**item)
            self.connections_table.put_item(
                Item={"connectionId": vote_key, "recordType": "TIPVOTE", "userId": user_id, "tipId": tip_id, "vote": "helpful"}
            )
        new_count = int(item.get("helpfulCount", 0)) + 1
        self.tips_table.update_item(
            Key={"locationId": item["locationId"], "tipId": tip_id},
            UpdateExpression="SET helpfulCount = :val",
            ExpressionAttributeValues={":val": new_count},
        )
        item["helpfulCount"] = new_count
        return TravelTip(**item)

    def dislike_tip(self, tip_id: str, user_id: Optional[str] = None) -> Optional[dict]:
        resp = self.tips_table.scan(FilterExpression=Attr("tipId").eq(tip_id))
        items = resp.get("Items", [])
        if not items:
            return None
        item = items[0]
        if user_id:
            vote_key = f"TIPVOTE#{user_id}#{tip_id}"
            if self.connections_table.get_item(Key={"connectionId": vote_key}).get("Item"):
                return {"tipId": tip_id, "removed": bool(item.get("isHidden"))}
            self.connections_table.put_item(
                Item={"connectionId": vote_key, "recordType": "TIPVOTE", "userId": user_id, "tipId": tip_id, "vote": "dislike"}
            )
        new_dc = int(item.get("dislikeCount", 0)) + 1
        likes = int(item.get("helpfulCount", 0))
        should_hide = (likes > 0 and new_dc > likes * 0.6) or (likes == 0 and new_dc >= 2)
        self.tips_table.update_item(
            Key={"locationId": item["locationId"], "tipId": tip_id},
            UpdateExpression="SET dislikeCount = :dc, isHidden = :ih",
            ExpressionAttributeValues={":dc": new_dc, ":ih": should_hide},
        )
        return {"tipId": tip_id, "removed": should_hide}
