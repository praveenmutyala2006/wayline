import type {
  AuthResponse,
  ChatMessage,
  Connection,
  Journey,
  JourneyLeg,
  MatchResult,
  NearbyPlacesResponse,
  SafetyShare,
  TravelTip,
  UserPublic,
} from '../types/wayline';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getAuthToken(): string | null {
  return localStorage.getItem('wayline_token');
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem('wayline_token', token);
  } else {
    localStorage.removeItem('wayline_token');
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });
  if (!res.ok) {
    const errText = await res.text();
    let message = `Request failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.detail) message = String(parsed.detail);
    } catch {
      if (errText) message = errText;
    }
    throw new Error(message);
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
  radiusKm?: number;
  budgetMax?: number;
  maxWaitMinutes?: number;
  companionsMin?: number;
  companionsMax?: number;
  visitablePlaces?: string[];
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
  signup: (payload: {
    email: string;
    password: string;
    displayName: string;
    publicHandle?: string;
    travellerTag: string;
    safeContact: string;
    confirmAdult: boolean;
    age?: number;
    dob?: string;
    gender?: string;
  }) =>
    request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  googleAuth: (payload: {
    credential: string;
    dob?: string;
    confirmAdult?: boolean;
    publicHandle?: string;
    safeContact?: string;
  }) =>
    request<AuthResponse | { needsSetup: true; email: string; name?: string }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  googleVerifyAge: (accessToken: string) =>
    request<{ dob: string; age: number; isAdult: boolean }>('/auth/google-verify-age', {
      method: 'POST',
      body: JSON.stringify({ accessToken }),
    }),
  logout: () =>
    request<{ status: string }>('/auth/logout', { method: 'POST' }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<UserPublic>('/auth/me'),
  updateProfile: (payload: {
    publicHandle?: string;
    displayName?: string;
    travellerTag?: string;
    safeContact?: string;
  }) =>
    request<UserPublic>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  suggestHandle: () => request<{ suggestions: string[] }>('/auth/suggest-handle'),
  listJourneys: () => request<Journey[]>('/journeys'),
  createJourney: (payload: CreateJourneyPayload) =>
    request<Journey>('/journeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateJourney: (journeyId: string, payload: CreateJourneyPayload) =>
    request<Journey>(`/journeys/${journeyId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cancelJourney: (journeyId: string) =>
    request<Journey>(`/journeys/${journeyId}`, { method: 'DELETE' }),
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
  listBlocks: () => request<{ blockedUserIds: string[] }>('/blocks'),
  unblockUser: (blockedUserId: string) =>
    request<{ status: string; blockedUserId: string }>(`/blocks/${blockedUserId}`, {
      method: 'DELETE',
    }),
  listConnections: () => request<Connection[]>('/connections'),
  createConnection: (
    payload: Omit<Connection, 'connectionId' | 'status' | 'createdAt' | 'peerSafeContact'>
  ) =>
    request<Connection>('/connections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateConnection: (
    connectionId: string,
    status: 'accepted' | 'declined' | 'queued' | 'withdrawn' | 'disconnected'
  ) =>
    request<Connection>(`/connections/${connectionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  setPublicKey: (publicKey: string) =>
    request<{ status: string }>('/auth/public-key', {
      method: 'POST',
      body: JSON.stringify({ publicKey }),
    }),
  getPeerKey: (connectionId: string) =>
    request<{ peerPublicKey: string | null }>(`/connections/${connectionId}/peer-key`),
  listMessages: (connectionId: string) =>
    request<ChatMessage[]>(`/connections/${connectionId}/messages`),
  sendMessage: (connectionId: string, body: string) =>
    request<ChatMessage>(`/connections/${connectionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  createSafetyShare: (journeyId: string) =>
    request<SafetyShare>(`/journeys/${journeyId}/safety-share`, { method: 'POST' }),
  getSafetyShare: (shareId: string) =>
    request<{ shareId: string; journeyId: string; hubSummary: string; expiresAt: string; createdAt: string }>(
      `/safety-share/${shareId}`
    ),
  listNearbyPlaces: (hub: string, radiusKm: number) =>
    request<NearbyPlacesResponse>(`/hubs/nearby?hub=${encodeURIComponent(hub)}&radiusKm=${radiusKm}`),
  listTips: (params?: { location?: string; category?: string; maxMinutes?: number }) => {
    const qs = new URLSearchParams();
    if (params?.location) qs.set('location', params.location);
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.maxMinutes) qs.set('maxMinutes', String(params.maxMinutes));
    const q = qs.toString();
    return request<TravelTip[]>(`/tips${q ? `?${q}` : ''}`);
  },
  createTip: (payload: Omit<TravelTip, 'tipId' | 'helpfulCount'>) =>
    request<TravelTip>('/tips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  voteTipHelpful: (tipId: string) =>
    request<TravelTip>(`/tips/${tipId}/helpful`, { method: 'POST' }),
  dislikeTip: (tipId: string) =>
    request<{ tipId: string; removed: boolean }>(`/tips/${tipId}/dislike`, { method: 'POST' }),
};
