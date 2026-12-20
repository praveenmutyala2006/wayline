from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

TransportMode = Literal["flight", "train", "bus", "auto", "cab"]
JourneyStatus = Literal["active", "cancelled"]
ConnectionStatus = Literal["pending", "accepted", "declined", "queued", "withdrawn", "disconnected"]
TipCategory = Literal[
    "food",
    "waiting",
    "charging",
    "restrooms",
    "transport",
    "transfer",
    "shops",
    "other",
]


class JourneyLeg(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    legId: str
    mode: TransportMode
    from_loc: str = Field(alias="from")
    to_loc: str = Field(alias="to")
    serviceId: Optional[str] = None
    departureTime: str  # HH:MM (24h)
    arrivalTime: str  # HH:MM (24h)
    intermediateStops: list[str] = Field(default_factory=list)


class JourneyCreate(BaseModel):
    userId: str
    travellerName: str
    publicHandle: str = "@traveller"
    travellerTag: str = "Traveller"
    origin: str
    destination: str
    travelDate: str  # YYYY-MM-DD
    confirmAdult: bool = True
    radiusKm: int = Field(default=50, ge=5, le=250)
    budgetMax: int = Field(default=5000, ge=100, le=100000)
    maxWaitMinutes: int = Field(default=60, ge=5, le=240)
    companionsMin: int = Field(default=1, ge=1, le=10)
    companionsMax: int = Field(default=3, ge=1, le=10)
    visitablePlaces: list[str] = Field(default_factory=list)
    legs: list[JourneyLeg]


class Journey(JourneyCreate):
    journeyId: str
    status: JourneyStatus = "active"


class MatchedSegment(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    from_loc: str = Field(alias="from")
    to_loc: str = Field(alias="to")
    mode: TransportMode
    serviceId: Optional[str] = None
    overlapStart: str
    overlapEnd: str
    estimatedMinutes: int
    matchType: Literal["exact_service", "route_corridor", "transfer_hub"]
    reasons: list[str]


class RuleBreakdownItem(BaseModel):
    key: str
    label: str
    score: float
    maxScore: int
    detail: str


class MatchResult(BaseModel):
    matchId: str
    otherJourneyId: str
    otherUserId: str
    otherTravellerName: str
    otherPublicHandle: str = "@traveller"
    otherTravellerTag: str
    otherOrigin: str
    otherDestination: str
    otherLegsSummary: list[str]
    sharedSegments: list[MatchedSegment]
    overallSummary: str
    matchScore: int = 0
    rulesHash: str = "wl-1.0.0"
    ruleBreakdown: list[RuleBreakdownItem] = Field(default_factory=list)


class ConnectionCreate(BaseModel):
    requesterId: str
    requesterName: str
    receiverId: str
    receiverName: str
    journeyId: str
    targetJourneyId: str
    matchedSegment: dict


class Connection(ConnectionCreate):
    connectionId: str
    requesterHandle: str = "@traveller"
    receiverHandle: str = "@traveller"
    status: ConnectionStatus = "pending"
    createdAt: str
    peerSafeContact: Optional[str] = None
    peerDisplayName: Optional[str] = None


class ConnectionUpdate(BaseModel):
    status: Literal["accepted", "declined", "queued", "withdrawn", "disconnected"]


class ChatMessageCreate(BaseModel):
    body: str = Field(..., min_length=1, max_length=500)


class ChatMessage(BaseModel):
    messageId: str
    connectionId: str
    senderId: str
    senderName: str
    body: str
    createdAt: str


class SafetyShareResponse(BaseModel):
    shareId: str
    journeyId: str
    sharePath: str
    hubSummary: str
    expiresAt: str


class TravelTipCreate(BaseModel):
    locationId: str
    locationName: str
    category: TipCategory
    title: str
    description: str
    authorId: str
    authorName: str
    lastObservedAt: str
    estimatedMinutesNeeded: int = 15
    sourceType: Literal["user", "external"] = "user"
    externalUrl: Optional[str] = None


class TravelTip(TravelTipCreate):
    tipId: str
    helpfulCount: int = 0


class BlockCreate(BaseModel):
    blockerId: str
    blockedUserId: str
    reason: str = ""


class UserSignup(BaseModel):
    email: str
    password: str
    displayName: str
    publicHandle: Optional[str] = None
    travellerTag: str = "Traveller"
    safeContact: str
    confirmAdult: bool = False
    age: int = 18
    dob: Optional[str] = None
    gender: Optional[str] = None


class GoogleAuthRequest(BaseModel):
    credential: str
    dob: str
    confirmAdult: bool = False


class ProfileUpdate(BaseModel):
    displayName: Optional[str] = None
    travellerTag: Optional[str] = None
    safeContact: Optional[str] = None


class UserLogin(BaseModel):
    email: str
    password: str


class UserPublic(BaseModel):
    userId: str
    email: str
    displayName: str
    publicHandle: str = "@wayline"
    travellerTag: str
    safeContact: str


class AuthResponse(BaseModel):
    token: str
    user: UserPublic

