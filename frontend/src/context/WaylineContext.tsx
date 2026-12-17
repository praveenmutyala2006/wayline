import React, { createContext, useContext, useEffect, useState } from 'react';
import { waylineApi } from '../services/api';
import type { Connection, Journey, JourneyLeg, MatchResult } from '../types/wayline';

export const DEFAULT_LEGS: JourneyLeg[] = [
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
    mode: 'auto',
    from: 'Kayamkulam',
    to: 'Amritapuri',
    serviceId: '',
    departureTime: '14:45',
    arrivalTime: '15:15',
  },
];

export const DEMO_PROFILES = [
  { userId: 'user_demo', name: 'Aarav Sharma', tag: 'B.Tech · Amritapuri' },
  { userId: 'user_ananya', name: 'Ananya Nair', tag: 'B.Tech CSE · Amritapuri' },
  { userId: 'user_rohan', name: 'Rohan Menon', tag: 'M.Tech · Kollam' },
];

interface WaylineContextValue {
  currentUserId: string;
  switchProfile: (userId: string) => void;
  travellerName: string;
  setTravellerName: (v: string) => void;
  travellerTag: string;
  setTravellerTag: (v: string) => void;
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
  blockedUserIds: string[];
  blockUser: (userId: string, name: string) => Promise<void>;
  statusMessage: string;
  setStatusMessage: (m: string) => void;
}

const WaylineContext = createContext<WaylineContextValue | null>(null);

export const WaylineProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUserId, setCurrentUserId] = useState('user_demo');
  const [travellerName, setTravellerName] = useState('Aarav Sharma');
  const [travellerTag, setTravellerTag] = useState('B.Tech · Amritapuri');
  const [travelDate, setTravelDate] = useState('2026-12-22');
  const [legs, setLegs] = useState<JourneyLeg[]>(DEFAULT_LEGS);
  const [savedJourneys, setSavedJourneys] = useState<Journey[]>([]);
  const [activeJourney, setActiveJourney] = useState<Journey | null>(null);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [delayMinutes, setDelayMinutes] = useState<number>(0);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState('');

  const refreshJourneys = async (uid = currentUserId) => {
    try {
      const list = await waylineApi.listJourneys(uid);
      setSavedJourneys(list);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    refreshJourneys(currentUserId);
    waylineApi.listConnections(currentUserId).then(setConnections).catch(() => {});
    waylineApi
      .listBlocks(currentUserId)
      .then((res) => setBlockedUserIds(res.blockedUserIds))
      .catch(() => {});
  }, [currentUserId]);

  const switchProfile = (userId: string) => {
    const profile = DEMO_PROFILES.find((p) => p.userId === userId);
    if (!profile) return;
    setCurrentUserId(profile.userId);
    setTravellerName(profile.name);
    setTravellerTag(profile.tag);
    setActiveJourney(null);
    setMatches([]);
    setDelayMinutes(0);
    setStatusMessage(`Switched active profile to ${profile.name}.`);
  };

  const blockUser = async (userId: string, name: string) => {
    try {
      await waylineApi.blockUser(currentUserId, userId, 'Reported from match list');
    } catch {
      // still hide locally if offline
    }
    setBlockedUserIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    setStatusMessage(`Blocked and reported ${name}. Hidden from matches.`);
  };

  return (
    <WaylineContext.Provider
      value={{
        currentUserId,
        switchProfile,
        travellerName,
        setTravellerName,
        travellerTag,
        setTravellerTag,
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
        blockedUserIds,
        blockUser,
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
