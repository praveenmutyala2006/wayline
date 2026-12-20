import React, { createContext, useContext, useEffect, useState } from 'react';
import { getAuthToken, setAuthToken, waylineApi } from '../services/api';
import { getOrCreateKeyPair } from '../lib/e2ee';
import type {
  Connection,
  Journey,
  JourneyLeg,
  MatchResult,
  UserPublic,
} from '../types/wayline';

export const DEFAULT_LEGS: JourneyLeg[] = [
  {
    legId: 'leg_1',
    mode: 'train',
    from: '',
    to: '',
    serviceId: '',
    departureTime: '08:00',
    arrivalTime: '10:00',
  },
];

export const SAMPLE_LEGS: JourneyLeg[] = [
  {
    legId: 'leg_1',
    mode: 'flight',
    from: 'Hyderabad',
    to: 'Kochi',
    serviceId: '6E-642',
    departureTime: '08:00',
    arrivalTime: '09:55',
  },
  {
    legId: 'leg_2',
    mode: 'train',
    from: 'Kochi',
    to: 'Kayamkulam',
    serviceId: '16305-ERS',
    departureTime: '12:00',
    arrivalTime: '14:30',
  },
  {
    legId: 'leg_3',
    mode: 'bus',
    from: 'Kayamkulam',
    to: 'Kollam',
    serviceId: '',
    departureTime: '14:45',
    arrivalTime: '15:25',
  },
];

export const DEMO_ACCOUNTS = [
  { email: 'aarav@wayline.demo', handle: '@blue_elephant', tag: 'Frequent rail & air traveller' },
  { email: 'ananya@wayline.demo', handle: '@pink_panther', tag: 'Intercity commuter' },
  { email: 'rohan@wayline.demo', handle: '@amber_tiger', tag: 'Regional rail traveller' },
];

interface WaylineContextValue {
  user: UserPublic | null;
  authLoading: boolean;
  loginWithCredentials: (email: string, password: string) => Promise<void>;
  googleSignIn: (payload: {
    credential: string;
    dob?: string;
    confirmAdult?: boolean;
    publicHandle?: string;
    safeContact?: string;
  }) => Promise<{ needsSetup: boolean; email?: string; name?: string }>;
  updateProfile: (payload: {
    publicHandle?: string;
    displayName?: string;
    travellerTag?: string;
    safeContact?: string;
  }) => Promise<void>;
  signupAccount: (payload: {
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
  }) => Promise<void>;
  logout: () => void;
  travelDate: string;
  setTravelDate: (v: string) => void;
  legs: JourneyLeg[];
  setLegs: React.Dispatch<React.SetStateAction<JourneyLeg[]>>;
  savedJourneys: Journey[];
  refreshJourneys: () => Promise<void>;
  activeJourney: Journey | null;
  setActiveJourney: (j: Journey | null) => void;
  matches: MatchResult[];
  setMatches: (m: MatchResult[]) => void;
  delayMinutes: number;
  setDelayMinutes: (d: number) => void;
  connections: Connection[];
  setConnections: React.Dispatch<React.SetStateAction<Connection[]>>;
  refreshConnections: () => Promise<void>;
  blockedUserIds: string[];
  blockUser: (userId: string, name: string) => Promise<void>;
  unblockUser: (userId: string) => Promise<void>;
  statusMessage: string;
  setStatusMessage: (m: string) => void;
}

const WaylineContext = createContext<WaylineContextValue | null>(null);

export const WaylineProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [travelDate, setTravelDate] = useState('2026-12-22');
  const [legs, setLegs] = useState<JourneyLeg[]>(DEFAULT_LEGS);
  const [savedJourneys, setSavedJourneys] = useState<Journey[]>([]);
  const [activeJourney, setActiveJourney] = useState<Journey | null>(null);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [delayMinutes, setDelayMinutes] = useState<number>(0);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState('');

  const loadUserData = async () => {
    try {
      const [jList, cList, bList] = await Promise.all([
        waylineApi.listJourneys(),
        waylineApi.listConnections(),
        waylineApi.listBlocks(),
      ]);
      setSavedJourneys(jList);
      setConnections(cList);
      setBlockedUserIds(bList.blockedUserIds);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    if (!user) return;
    getOrCreateKeyPair(user.userId)
      .then((pair) => {
        if (pair?.pub) {
          return waylineApi.setPublicKey(JSON.stringify(pair.pub));
        }
      })
      .catch(() => {});
  }, [user?.userId]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    waylineApi
      .me()
      .then((u) => {
        setUser(u);
        return loadUserData();
      })
      .catch(() => {
        setAuthToken(null);
        setUser(null);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const loginWithCredentials = async (email: string, password: string) => {
    const auth = await waylineApi.login({ email, password });
    setAuthToken(auth.token);
    setUser(auth.user);
    setActiveJourney(null);
    setMatches([]);
    setDelayMinutes(0);
    await loadUserData();
    setStatusMessage(`Signed in as ${auth.user.publicHandle || auth.user.displayName}.`);
  };

  const signupAccount = async (payload: {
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
  }) => {
    const auth = await waylineApi.signup(payload);
    setAuthToken(auth.token);
    setUser(auth.user);
    setActiveJourney(null);
    setMatches([]);
    setDelayMinutes(0);
    await loadUserData();
    setStatusMessage(`Account created. Welcome, ${auth.user.publicHandle || auth.user.displayName}.`);
  };

  const googleSignIn = async (payload: {
    credential: string;
    dob?: string;
    confirmAdult?: boolean;
    publicHandle?: string;
    safeContact?: string;
  }): Promise<{ needsSetup: boolean; email?: string; name?: string }> => {
    const res = await waylineApi.googleAuth(payload);
    if (!('token' in res)) {
      return { needsSetup: true, email: res.email, name: res.name };
    }
    setAuthToken(res.token);
    setUser(res.user);
    setActiveJourney(null);
    setMatches([]);
    setDelayMinutes(0);
    await loadUserData();
    setStatusMessage(`Signed in with Google as ${res.user.publicHandle}.`);
    return { needsSetup: false };
  };

  const updateProfile = async (payload: {
    publicHandle?: string;
    displayName?: string;
    travellerTag?: string;
    safeContact?: string;
  }) => {
    const updated = await waylineApi.updateProfile(payload);
    setUser(updated);
    setStatusMessage('Profile updated.');
  };

  const logout = () => {
    if (getAuthToken()) {
      waylineApi.logout().catch(() => {});
    }
    setAuthToken(null);
    setUser(null);
    setSavedJourneys([]);
    setActiveJourney(null);
    setMatches([]);
    setConnections([]);
    setBlockedUserIds([]);
    setDelayMinutes(0);
    setStatusMessage('Signed out.');
  };

  const refreshJourneys = async () => {
    if (!getAuthToken()) return;
    const list = await waylineApi.listJourneys();
    setSavedJourneys(list);
  };

  const refreshConnections = async () => {
    if (!getAuthToken()) return;
    const list = await waylineApi.listConnections();
    setConnections(list);
  };

  const blockUser = async (userId: string, name: string) => {
    if (!user) return;
    try {
      await waylineApi.blockUser(user.userId, userId, 'Reported from match list');
    } catch {
      // still hide locally if offline
    }
    setBlockedUserIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    setStatusMessage(`Blocked ${name}.`);
  };

  const unblockUser = async (userId: string) => {
    if (!user) return;
    await waylineApi.unblockUser(userId);
    setBlockedUserIds((prev) => prev.filter((id) => id !== userId));
    setStatusMessage('User unblocked.');
  };

  return (
    <WaylineContext.Provider
      value={{
        user,
        authLoading,
        loginWithCredentials,
        googleSignIn,
        updateProfile,
        signupAccount,
        logout,
        travelDate,
        setTravelDate,
        legs,
        setLegs,
        savedJourneys,
        refreshJourneys,
        activeJourney,
        setActiveJourney,
        matches,
        setMatches,
        delayMinutes,
        setDelayMinutes,
        connections,
        setConnections,
        refreshConnections,
        blockedUserIds,
        blockUser,
        unblockUser,
        statusMessage,
        setStatusMessage,
      }}
    >
      {children}
    </WaylineContext.Provider>
  );
};

export const useWayline = () => {
  const ctx = useContext(WaylineContext);
  if (!ctx) throw new Error('useWayline must be used inside WaylineProvider');
  return ctx;
};
