import type {
  Connection,
  Journey,
  JourneyLeg,
  MatchResult,
  TravelTip,
} from '../types/wayline';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface CreateJourneyPayload {
  userId: string;
  travellerName: string;
  travellerTag: string;
  origin: string;
  destination: string;
  travelDate: string;
  confirmAdult?: boolean;
  legs: JourneyLeg[];
}

export interface TransferInsight {
  locationId: string;
  locationName: string;
  arrivingMode: string;
  departingMode: string;
  arrivalTime: string;
  departureTime: string;
  layoverMinutes: number;
  recommendedTips: TravelTip[];
}

export const waylineApi = {
  health: () => request<{ status: string }>('/health'),
  listJourneys: (userId?: string) =>
    request<Journey[]>(userId ? `/journeys?userId=${encodeURIComponent(userId)}` : '/journeys'),
  createJourney: (payload: CreateJourneyPayload) =>
    request<Journey>('/journeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateJourney: (journeyId: string, payload: CreateJourneyPayload) =>
    request<Journey>(`/journeys/${journeyId}`, {
      method: 'PUT',
      headers: { 'X-User-Id': payload.userId },
      body: JSON.stringify(payload),
    }),
  cancelJourney: (journeyId: string, userId?: string) =>
    request<Journey>(`/journeys/${journeyId}`, {
      method: 'DELETE',
      headers: userId ? { 'X-User-Id': userId } : {},
    }),
  getMatches: (journeyId: string, toleranceMinutes = 45, delayMinutes = 0) =>
    request<MatchResult[]>(
      `/journeys/${journeyId}/matches?toleranceMinutes=${toleranceMinutes}&delayMinutes=${delayMinutes}`
    ),
  getTransferInsights: (journeyId: string, delayMinutes = 0) =>
    request<TransferInsight[]>(
      `/journeys/${journeyId}/transfer-insights?delayMinutes=${delayMinutes}`
    ),
  blockUser: (blockerId: string, blockedUserId: string, reason = '') =>
    request<{ status: string; blockedUserId: string }>('/blocks', {
      method: 'POST',
      body: JSON.stringify({ blockerId, blockedUserId, reason }),
    }),
  listBlocks: (userId: string) =>
    request<{ blockedUserIds: string[] }>(`/blocks?userId=${encodeURIComponent(userId)}`),
  listConnections: (userId?: string) =>
    request<Connection[]>(
      userId ? `/connections?userId=${encodeURIComponent(userId)}` : '/connections'
    ),
  createConnection: (payload: Omit<Connection, 'connectionId' | 'status' | 'createdAt'>) =>
    request<Connection>('/connections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateConnection: (
    connectionId: string,
    status: 'accepted' | 'declined' | 'withdrawn'
  ) =>
    request<Connection>(`/connections/${connectionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  listTips: (params?: { location?: string; category?: string; maxMinutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.location) qs.set('location', params.location);
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.maxMinutes) qs.set('maxMinutes', String(params.maxMinutes));
    const q = qs.toString();
    return request<TravelTip[]>(`/tips${q ? `?${q}` : ''}`);
  },
  createTip: (
    payload: Omit<TravelTip, 'tipId' | 'helpfulCount'>
  ) =>
    request<TravelTip>('/tips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  voteTipHelpful: (tipId: string) =>
    request<TravelTip>(`/tips/${tipId}/helpful`, { method: 'POST' }),
};
