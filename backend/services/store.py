from __future__ import annotations

import uuid
from datetime import datetime, timezone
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


class InMemoryStore:
    """
    Clean repository abstraction with realistic seeded India multi-modal data
    (Hyderabad -> Kochi -> Kayamkulam / Oachira / Amritapuri / Kollam).
    Can be swapped with DynamoDBRepository when deployed to AWS.
    """

    def __init__(self) -> None:
        self.journeys: dict[str, Journey] = {}
        self.connections: dict[str, Connection] = {}
        self.tips: dict[str, TravelTip] = {}
        self._seed()

    def _seed(self) -> None:
        seeded_journeys = [
            Journey(
                journeyId="journey_seed_1",
                userId="user_ananya",
                travellerName="Ananya Nair",
                travellerTag="B.Tech CSE · Amritapuri",
                origin="Hyderabad",
                destination="Oachira",
                travelDate="2026-12-22",
                status="active",
                legs=[
                    {
                        "legId": "leg_s1_1",
                        "mode": "flight",
                        "from": "Hyderabad",
                        "to": "Kochi",
                        "serviceId": "6E-642",
                        "departureTime": "08:00",
                        "arrivalTime": "09:55",
                    },
                    {
                        "legId": "leg_s1_2",
                        "mode": "train",
                        "from": "Kochi",
                        "to": "Oachira",
                        "serviceId": "16305-ERS",
                        "departureTime": "12:00",
                        "arrivalTime": "14:45",
                    },
                ],
            ),
            Journey(
                journeyId="journey_seed_2",
                userId="user_rohan",
                travellerName="Rohan Menon",
                travellerTag="M.Tech · Kollam",
                origin="Bengaluru",
                destination="Kollam",
                travelDate="2026-12-22",
                status="active",
                legs=[
                    {
                        "legId": "leg_s2_1",
                        "mode": "flight",
                        "from": "Bengaluru",
                        "to": "Kochi",
                        "serviceId": "AI-512",
                        "departureTime": "09:10",
                        "arrivalTime": "10:30",
                    },
                    {
                        "legId": "leg_s2_2",
                        "mode": "train",
                        "from": "Kochi",
                        "to": "Kollam",
                        "serviceId": "16305-ERS",
                        "departureTime": "12:00",
                        "arrivalTime": "15:20",
                    },
                ],
            ),
            Journey(
                journeyId="journey_seed_3",
                userId="user_meera",
                travellerName="Meera Krishnan",
                travellerTag="Solo Traveller · Alappuzha",
                origin="Hyderabad",
                destination="Alappuzha",
                travelDate="2026-12-22",
                status="active",
                legs=[
                    {
                        "legId": "leg_s3_1",
                        "mode": "flight",
                        "from": "Hyderabad",
                        "to": "Kochi",
                        "serviceId": "6E-642",
                        "departureTime": "08:00",
                        "arrivalTime": "09:55",
                    },
                    {
                        "legId": "leg_s3_2",
                        "mode": "bus",
                        "from": "Kochi",
                        "to": "Alappuzha",
                        "serviceId": "KSRTC-SF-12",
                        "departureTime": "11:30",
                        "arrivalTime": "13:15",
                    },
                ],
            ),
            Journey(
                journeyId="journey_seed_4",
                userId="user_karthik",
                travellerName="Karthik Varma",
                travellerTag="Student · Amritapuri",
                origin="Kayamkulam",
                destination="Amritapuri",
                travelDate="2026-12-22",
                status="active",
                legs=[
                    {
                        "legId": "leg_s4_1",
                        "mode": "auto",
                        "from": "Kayamkulam",
                        "to": "Amritapuri",
                        "serviceId": None,
                        "departureTime": "14:40",
                        "arrivalTime": "15:15",
                    }
                ],
            ),
        ]
        for j in seeded_journeys:
            self.journeys[j.journeyId] = j

        seeded_tips = [
            TravelTip(
                tipId="tip_001",
                locationId="kochi",
                locationName="Kochi (Ernakulam Junction / COK)",
                category="food",
                title="Quick Kerala Sadhya & Filter Coffee near Platform 1",
                description="Clean vegetarian meals 3 mins walk outside the main Ernakulam South east gate. Fast service for 30-45 min layovers.",
                authorId="user_ananya",
                authorName="Ananya Nair",
                lastObservedAt="2026-12-15",
                helpfulCount=14,
                estimatedMinutesNeeded=20,
            ),
            TravelTip(
                tipId="tip_002",
                locationId="kochi",
                locationName="Kochi (Ernakulam Junction / COK)",
                category="charging",
                title="AC Waiting Hall Charging Pods (Platform 1)",
                description="20+ working Type-C and 3-pin sockets along the back wall of the upper-class waiting lounge; ₹20/hr entry.",
                authorId="user_rohan",
                authorName="Rohan Menon",
                lastObservedAt="2026-12-16",
                helpfulCount=19,
                estimatedMinutesNeeded=15,
            ),
            TravelTip(
                tipId="tip_003",
                locationId="kochi",
                locationName="Kochi (Ernakulam Junction / COK)",
                category="transfer",
                title="COK Airport Feeder Bus to Aluva Metro / Ernakulam",
                description="KSRTC electric feeder departs every 20 mins right outside T1 Arrival Gate 3. Saves ₹600 vs airport cab.",
                authorId="user_meera",
                authorName="Meera Krishnan",
                lastObservedAt="2026-12-14",
                helpfulCount=27,
                estimatedMinutesNeeded=35,
            ),
            TravelTip(
                tipId="tip_004",
                locationId="kayamkulam",
                locationName="Kayamkulam Junction",
                category="transport",
                title="Shared Auto Stand to Vallikavu / Amritapuri",
                description="Exit via the main West gate; shared autos to Vallikavu bridge wait near the tea stall. ₹40 per seat when 3 students split.",
                authorId="user_karthik",
                authorName="Karthik Varma",
                lastObservedAt="2026-12-16",
                helpfulCount=22,
                estimatedMinutesNeeded=10,
            ),
            TravelTip(
                tipId="tip_005",
                locationId="kayamkulam",
                locationName="Kayamkulam Junction",
                category="waiting",
                title="Shaded Seating & Drinking Water near Coach B2–B4",
                description="Best shaded benches and filtered water kiosk are mid-platform away from the crowded main footbridge.",
                authorId="user_ananya",
                authorName="Ananya Nair",
                lastObservedAt="2026-12-10",
                helpfulCount=9,
                estimatedMinutesNeeded=5,
            ),
        ]
        for t in seeded_tips:
            self.tips[t.tipId] = t

    def list_journeys(self, user_id: Optional[str] = None) -> list[Journey]:
        items = list(self.journeys.values())
        if user_id:
            items = [j for j in items if j.userId == user_id]
        return items

    def get_journey(self, journey_id: str) -> Optional[Journey]:
        return self.journeys.get(journey_id)

    def create_journey(self, payload: JourneyCreate) -> Journey:
        jid = f"journey_{uuid.uuid4().hex[:8]}"
        journey = Journey(journeyId=jid, status="active", **payload.model_dump())
        self.journeys[jid] = journey
        return journey

    def cancel_journey(self, journey_id: str) -> Optional[Journey]:
        j = self.journeys.get(journey_id)
        if not j:
            return None
        j.status = "cancelled"
        return j

    def create_connection(self, payload: ConnectionCreate) -> Connection:
        # Prevent duplicate pending/accepted connection for same journey pair
        for c in self.connections.values():
            if (
                c.requesterId == payload.requesterId
                and c.receiverId == payload.receiverId
                and c.journeyId == payload.journeyId
                and c.targetJourneyId == payload.targetJourneyId
                and c.status in ("pending", "accepted")
            ):
                return c

        cid = f"conn_{uuid.uuid4().hex[:8]}"
        conn = Connection(
            connectionId=cid,
            status="pending",
            createdAt=datetime.now(timezone.utc).isoformat(),
            **payload.model_dump(),
        )
        self.connections[cid] = conn
        return conn

    def list_connections(self, user_id: Optional[str] = None) -> list[Connection]:
        items = list(self.connections.values())
        if user_id:
            items = [c for c in items if c.requesterId == user_id or c.receiverId == user_id]
        return items

    def update_connection(self, connection_id: str, status: str) -> Optional[Connection]:
        c = self.connections.get(connection_id)
        if not c:
            return None
        c.status = status  # type: ignore[assignment]
        return c

    def list_tips(
        self,
        location: Optional[str] = None,
        category: Optional[str] = None,
        max_minutes: Optional[int] = None,
    ) -> list[TravelTip]:
        items = list(self.tips.values())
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
        self.tips[tid] = tip
        return tip

    def vote_tip_helpful(self, tip_id: str) -> Optional[TravelTip]:
        tip = self.tips.get(tip_id)
        if not tip:
            return None
        tip.helpfulCount += 1
        return tip


store = InMemoryStore()
