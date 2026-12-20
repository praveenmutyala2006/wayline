export type TransportMode = 'flight' | 'train' | 'bus' | 'auto' | 'cab';

export type TipCategory =
  | 'food'
  | 'waiting'
  | 'charging'
  | 'restrooms'
  | 'transport'
  | 'transfer'
  | 'shops'
  | 'other';

export interface JourneyLeg {
  legId: string;
  mode: TransportMode;
  from: string;
  to: string;
  serviceId?: string | null;
  departureTime: string;
  arrivalTime: string;
  intermediateStops?: string[];
}

export interface Journey {
  journeyId: string;
  userId: string;
  travellerName: string;
  travellerTag: string;
  origin: string;
  destination: string;
  travelDate: string;
  status: 'active' | 'cancelled';
  legs: JourneyLeg[];
}

export interface MatchedSegment {
  from: string;
  to: string;
  mode: TransportMode;
  serviceId?: string | null;
  overlapStart: string;
  overlapEnd: string;
  estimatedMinutes: number;
  matchType: 'exact_service' | 'route_corridor' | 'transfer_hub';
  reasons: string[];
}

export interface RuleBreakdownItem {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  detail: string;
}

export interface MatchResult {
  matchId: string;
  otherJourneyId: string;
  otherUserId: string;
  otherTravellerName: string;
  otherPublicHandle?: string;
  otherTravellerTag: string;
  otherOrigin: string;
  otherDestination: string;
  otherLegsSummary: string[];
  sharedSegments: MatchedSegment[];
  overallSummary: string;
  matchScore?: number;
  rulesHash?: string;
  ruleBreakdown?: RuleBreakdownItem[];
}

export interface Connection {
  connectionId: string;
  requesterId: string;
  requesterName: string;
  requesterHandle?: string;
  receiverId: string;
  receiverName: string;
  receiverHandle?: string;
  journeyId: string;
  targetJourneyId: string;
  matchedSegment: MatchedSegment;
  status: 'pending' | 'accepted' | 'declined' | 'queued' | 'withdrawn' | 'disconnected';
  createdAt: string;
  peerSafeContact?: string | null;
  peerDisplayName?: string | null;
}

export interface UserPublic {
  userId: string;
  email: string;
  displayName: string;
  publicHandle?: string;
  travellerTag: string;
  safeContact: string;
}

export interface AuthResponse {
  token: string;
  user: UserPublic;
}

export interface TravelTip {
  tipId: string;
  locationId: string;
  locationName: string;
  category: TipCategory;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  lastObservedAt: string;
  helpfulCount: number;
  estimatedMinutesNeeded: number;
  distanceKm?: number;
  sourceType?: 'user' | 'external';
  externalUrl?: string | null;
}

export interface NearbyPlace {
  id: string;
  name: string;
  category: string;
  distanceKm: number;
  mapUrl: string;
}

export interface NearbyPlacesResponse {
  hub: string;
  hubLabel: string;
  radiusKm: number;
  source: 'external_osm' | 'external_curated';
  places: NearbyPlace[];
}

export interface ChatMessage {
  messageId: string;
  connectionId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface SafetyShare {
  shareId: string;
  journeyId: string;
  sharePath: string;
  hubSummary: string;
  expiresAt: string;
}
