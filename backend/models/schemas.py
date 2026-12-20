from __future__ import annotations

from datetime import date as _date
import re
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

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
    intermediateStops: list[str] = Field(default_factory=list, max_length=10)

    @field_validator("departureTime", "arrivalTime")
    @classmethod
    def _validate_hhmm(cls, v: str) -> str:
        s = v.strip()
        if not re.match(r"^(?:[01]\d|2[0-3]):[0-5]\d$", s):
            raise ValueError("Time must be in HH:MM 24-hour format.")
        return s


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
    layoverIntent: Optional[str] = Field(default=None, max_length=60)
    visitablePlaces: list[str] = Field(default_factory=list, max_length=20)
    legs: list[JourneyLeg] = Field(..., min_length=1, max_length=12)

    @field_validator("travelDate")
    @classmethod
    def _validate_travel_date(cls, v: str) -> str:
        try:
            _date.fromisoformat(v.strip())
        except ValueError as exc:
            raise ValueError("travelDate must be YYYY-MM-DD.") from exc
        return v.strip()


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
    body: str = Field(..., min_length=1, max_length=2500)


class PublicKeyUpdate(BaseModel):
    publicKey: str = Field(..., min_length=20, max_length=1500)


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
    title: str = Field(..., min_length=3, max_length=120)
    description: str = Field(..., min_length=5, max_length=600)
    authorId: str
    authorName: str
    lastObservedAt: str
    estimatedMinutesNeeded: int = 15
    distanceKm: float = Field(default=0.5, ge=0.1, le=50.0)
    sourceType: Literal["user", "external"] = "user"
    externalUrl: Optional[str] = None


class TravelTip(TravelTipCreate):
    tipId: str
    helpfulCount: int = 0


class BlockCreate(BaseModel):
    blockerId: str
    blockedUserId: str
    reason: str = Field(default="", max_length=300)


class UserSignup(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    displayName: str = Field(..., min_length=1, max_length=80)
    publicHandle: Optional[str] = Field(default=None, max_length=32)
    travellerTag: str = Field(default="Traveller", max_length=60)
    safeContact: str = Field(..., min_length=1, max_length=120)
    confirmAdult: bool = False
    age: int = 18
    dob: Optional[str] = None
    gender: Optional[str] = Field(default=None, max_length=40)

    @field_validator("safeContact")
    @classmethod
    def _validate_phone(cls, v: str) -> str:
        digits = re.sub(r"[\s\-()]", "", v.strip())
        if not re.match(r"^\+?[1-9]\d{9,14}$", digits):
            raise ValueError("Enter a valid phone number (10 digits or +country code, e.g. +91 98765 43210).")
        return digits

    @field_validator("publicHandle")
    @classmethod
    def _validate_handle(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().lstrip("@").lower()
        if not re.match(r"^[a-z0-9_]{3,24}$", cleaned):
            raise ValueError("Handle must be 3-24 characters (letters, numbers, underscores).")
        return f"@{cleaned}"


def _normalize_handle(v: Optional[str]) -> Optional[str]:
    if v is None or not v.strip():
        return None
    cleaned = v.strip().lstrip("@").lower()
    if not re.match(r"^[a-z0-9_]{3,24}$", cleaned):
        raise ValueError("Handle must be 3-24 characters (letters, numbers, underscores).")
    return f"@{cleaned}"


class GoogleAuthRequest(BaseModel):
    credential: str
    dob: Optional[str] = None
    confirmAdult: bool = False
    publicHandle: Optional[str] = Field(default=None, max_length=32)
    safeContact: Optional[str] = Field(default=None, max_length=120)

    @field_validator("publicHandle")
    @classmethod
    def _validate_google_handle(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_handle(v)

    @field_validator("safeContact")
    @classmethod
    def _validate_google_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        digits = re.sub(r"[\s\-()]", "", v.strip())
        if not re.match(r"^\+?[1-9]\d{9,14}$", digits):
            raise ValueError("Enter a valid phone number (10 digits or +country code, e.g. +91 98765 43210).")
        return digits


class GoogleAgeVerifyRequest(BaseModel):
    accessToken: str


class ProfileUpdate(BaseModel):
    publicHandle: Optional[str] = Field(default=None, max_length=32)
    displayName: Optional[str] = None
    travellerTag: Optional[str] = None
    safeContact: Optional[str] = None

    @field_validator("publicHandle")
    @classmethod
    def _validate_profile_handle(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_handle(v)

    @field_validator("safeContact")
    @classmethod
    def _validate_profile_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        digits = re.sub(r"[\s\-()]", "", v.strip())
        if not re.match(r"^\+?[1-9]\d{9,14}$", digits):
            raise ValueError("Enter a valid phone number (10 digits or +country code, e.g. +91 98765 43210).")
        return digits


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

