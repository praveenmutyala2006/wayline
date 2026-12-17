import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bus,
  Car,
  Clock,
  Compass,
  Plane,
  Plus,
  Send,
  ShieldAlert,
  Train,
  Trash2,
} from 'lucide-react';
import { MagnetButton, SpotlightCard } from '../components/ReactBits';
import { DEFAULT_LEGS, DEMO_PROFILES, useWayline } from '../context/WaylineContext';
import { waylineApi, type TransferInsight } from '../services/api';
import type { JourneyLeg, MatchResult, TransportMode } from '../types/wayline';

const MODE_ICONS: Record<TransportMode, React.ReactNode> = {
  flight: <Plane className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.5} />,
  train: <Train className="h-4 w-4 text-[#0D6E52]" strokeWidth={1.5} />,
  bus: <Bus className="h-4 w-4 text-[#D97706]" strokeWidth={1.5} />,
  auto: <Compass className="h-4 w-4 text-[#162032]" strokeWidth={1.5} />,
  cab: <Car className="h-4 w-4 text-[#526075]" strokeWidth={1.5} />,
};

export const PlannerPage: React.FC = () => {
  const {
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
    setConnections,
    blockedUserIds,
    blockUser,
    statusMessage,
    setStatusMessage,
  } = useWayline();

  const [ageConfirmed, setAgeConfirmed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [editingJourneyId, setEditingJourneyId] = useState<string | null>(null);
  const [transferInsights, setTransferInsights] = useState<TransferInsight[]>([]);
  const delayReqIdRef = useRef(0);

  const visibleMatches = matches.filter((m) => !blockedUserIds.includes(m.otherUserId));

  const addLeg = () => {
    const prevTo = legs.length > 0 ? legs[legs.length - 1].to : 'Kochi';
    setLegs((prev) => [
      ...prev,
      {
        legId: `leg_${Date.now()}`,
        mode: 'train',
        from: prevTo,
        to: 'Kayamkulam',
        serviceId: '',
        departureTime: '15:00',
        arrivalTime: '16:30',
      },
    ]);
  };

  const updateLeg = (idx: number, field: keyof JourneyLeg, value: string) => {
    setLegs((prev) =>
      prev.map((leg, i) => (i === idx ? { ...leg, [field]: value } : leg))
    );
  };

  const removeLeg = (idx: number) => {
    if (legs.length <= 1) return;
    setLegs((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFindMatches = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ageConfirmed) {
      setStatusMessage('Please confirm you are 18+ to use Wayline matching.');
      return;
    }
    setLoading(true);
    setStatusMessage('');
    try {
      const origin = legs[0]?.from || 'Hyderabad';
      const destination = legs[legs.length - 1]?.to || 'Amritapuri';
      const payload = {
        userId: currentUserId,
        travellerName: travellerName.trim() || 'Aarav Sharma',
        travellerTag: travellerTag.trim() || 'Traveller',
        origin,
        destination,
        travelDate,
        confirmAdult: ageConfirmed,
        legs,
      };
      const saved = editingJourneyId
        ? await waylineApi.updateJourney(editingJourneyId, payload)
        : await waylineApi.createJourney(payload);
      setEditingJourneyId(null);
      setActiveJourney(saved);
      await refreshJourneys();
      const [found, insights] = await Promise.all([
        waylineApi.getMatches(saved.journeyId, 45, delayMinutes),
        waylineApi.getTransferInsights(saved.journeyId, delayMinutes),
      ]);
      setMatches(found);
      setTransferInsights(insights);
      setStatusMessage(
        `${editingJourneyId ? 'Updated' : 'Saved'} journey & found ${found.length} partial-overlap ${found.length === 1 ? 'match' : 'matches'} for ${origin} → ${destination}.`
      );
    } catch {
      setStatusMessage(
        'Backend API not reachable on :8002. Start uvicorn to run live matching.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelayChange = async (nextDelay: number) => {
    setDelayMinutes(nextDelay);
    if (!activeJourney) return;
    const reqId = ++delayReqIdRef.current;
    try {
      const [found, insights] = await Promise.all([
        waylineApi.getMatches(activeJourney.journeyId, 45, nextDelay),
        waylineApi.getTransferInsights(activeJourney.journeyId, nextDelay),
      ]);
      if (reqId !== delayReqIdRef.current) return;
      setMatches(found);
      setTransferInsights(insights);
    } catch {
      if (reqId !== delayReqIdRef.current) return;
      setStatusMessage('Could not recalculate matches for the selected delay.');
    }
  };

  const handleCancelActiveJourney = async () => {
    if (!activeJourney) return;
    try {
      await waylineApi.cancelJourney(activeJourney.journeyId, currentUserId);
      setActiveJourney(null);
      setMatches([]);
      await refreshJourneys();
      setStatusMessage('Journey cancelled and excluded from matching.');
    } catch {
      setStatusMessage('Could not cancel journey.');
    }
  };

  const handleSendConnection = async (match: MatchResult) => {
    if (!activeJourney || match.sharedSegments.length === 0) return;
    try {
      const conn = await waylineApi.createConnection({
        requesterId: activeJourney.userId,
        requesterName: activeJourney.travellerName,
        receiverId: match.otherUserId,
        receiverName: match.otherTravellerName,
        journeyId: activeJourney.journeyId,
        targetJourneyId: match.otherJourneyId,
        matchedSegment: match.sharedSegments[0],
      });
      setConnections((prev) => {
        const exists = prev.some((c) => c.connectionId === conn.connectionId);
        return exists ? prev : [conn, ...prev];
      });
      setStatusMessage(`Connection request sent to ${match.otherTravellerName}.`);
    } catch {
      setStatusMessage('Could not send connection request.');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DDE3EC] pb-6">
        <div>
          <p className="font-mono text-xs text-[#526075]">Journey Planner</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#162032]">
            Build your multi-leg itinerary
          </h1>
          <p className="mt-2 text-sm text-[#526075]">
            Enter each flight, train, bus, or auto leg separately to discover exact partial
            overlaps with other travellers.
          </p>
        </div>

        <div>
          <label htmlFor="profile-switch" className="mb-1 block font-mono text-[11px] text-[#526075]">
            Active traveller account
          </label>
          <select
            id="profile-switch"
            value={currentUserId}
            onChange={(e) => switchProfile(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#162032]"
          >
            {DEMO_PROFILES.map((p) => (
              <option key={p.userId} value={p.userId}>
                {p.name} ({p.tag})
              </option>
            ))}
          </select>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 rounded-xl border border-[#0D6E52]/30 bg-[#0D6E52]/10 px-4 py-3 text-sm font-medium text-[#0D6E52]"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <SpotlightCard className="p-6">
          <form onSubmit={handleFindMatches} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-[#162032]">
                1. Itinerary legs
              </h2>
              <button
                type="button"
                onClick={() => setLegs(DEFAULT_LEGS)}
                className="rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-1.5 font-mono text-xs text-[#526075] hover:text-[#162032]"
              >
                Reset HYD → COK → KYJ → Amritapuri
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="wl-name" className="mb-1 block text-xs font-medium text-[#526075]">
                  Traveller name
                </label>
                <input
                  id="wl-name"
                  type="text"
                  required
                  value={travellerName}
                  onChange={(e) => setTravellerName(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                />
              </div>
              <div>
                <label htmlFor="wl-tag" className="mb-1 block text-xs font-medium text-[#526075]">
                  Role / Campus
                </label>
                <input
                  id="wl-tag"
                  type="text"
                  value={travellerTag}
                  onChange={(e) => setTravellerTag(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                />
              </div>
              <div>
                <label htmlFor="wl-date" className="mb-1 block text-xs font-medium text-[#526075]">
                  Travel date
                </label>
                <input
                  id="wl-date"
                  type="date"
                  required
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                />
              </div>
            </div>

            <div className="space-y-3">
              {legs.map((leg, idx) => (
                <div
                  key={leg.legId}
                  className="rounded-xl border border-[#DDE3EC] bg-[#F4F6F9] p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-2 font-mono text-xs font-semibold text-[#162032]">
                      {MODE_ICONS[leg.mode]}
                      Leg {idx + 1}
                    </span>
                    {legs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLeg(idx)}
                        aria-label={`Remove leg ${idx + 1}`}
                        className="text-[#526075] hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div>
                      <label htmlFor={`mode-${leg.legId}`} className="mb-1 block text-[11px] text-[#526075]">
                        Mode
                      </label>
                      <select
                        id={`mode-${leg.legId}`}
                        value={leg.mode}
                        onChange={(e) => updateLeg(idx, 'mode', e.target.value as TransportMode)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#162032]"
                      >
                        <option value="flight">Flight</option>
                        <option value="train">Train</option>
                        <option value="bus">Bus</option>
                        <option value="auto">Auto</option>
                        <option value="cab">Cab</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`from-${leg.legId}`} className="mb-1 block text-[11px] text-[#526075]">
                        From
                      </label>
                      <input
                        id={`from-${leg.legId}`}
                        type="text"
                        required
                        value={leg.from}
                        onChange={(e) => updateLeg(idx, 'from', e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#162032]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`to-${leg.legId}`} className="mb-1 block text-[11px] text-[#526075]">
                        To
                      </label>
                      <input
                        id={`to-${leg.legId}`}
                        type="text"
                        required
                        value={leg.to}
                        onChange={(e) => updateLeg(idx, 'to', e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#162032]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`svc-${leg.legId}`} className="mb-1 block text-[11px] text-[#526075]">
                        Service ID
                      </label>
                      <input
                        id={`svc-${leg.legId}`}
                        type="text"
                        placeholder="e.g. 6E-642"
                        value={leg.serviceId || ''}
                        onChange={(e) => updateLeg(idx, 'serviceId', e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs text-[#162032]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                      <div>
                        <label htmlFor={`dep-${leg.legId}`} className="mb-1 block text-[11px] text-[#526075]">
                          Dep
                        </label>
                        <input
                          id={`dep-${leg.legId}`}
                          type="time"
                          required
                          value={leg.departureTime}
                          onChange={(e) => updateLeg(idx, 'departureTime', e.target.value)}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 font-mono text-xs text-[#162032]"
                        />
                      </div>
                      <div>
                        <label htmlFor={`arr-${leg.legId}`} className="mb-1 block text-[11px] text-[#526075]">
                          Arr
                        </label>
                        <input
                          id={`arr-${leg.legId}`}
                          type="time"
                          required
                          value={leg.arrivalTime}
                          onChange={(e) => updateLeg(idx, 'arrivalTime', e.target.value)}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 font-mono text-xs text-[#162032]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#DDE3EC] bg-[#F4F6F9] px-3.5 py-2.5 text-xs text-[#526075]">
              <input
                id="wl-age-gate"
                type="checkbox"
                required
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#0D6E52]"
              />
              <label htmlFor="wl-age-gate" className="leading-relaxed">
                I confirm I am <strong className="text-[#162032]">18+ years old</strong>{' '}
                (adult-only prototype). Wayline facilitates introductions only and does
                not expose phone numbers or live GPS.
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={addLeg}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#162032] hover:border-[#162032]"
              >
                <Plus className="h-4 w-4" />
                Add travel leg
              </button>

              <MagnetButton
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D6E52] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5c45] disabled:opacity-60"
              >
                {loading
                  ? 'Matching...'
                  : editingJourneyId
                  ? 'Update & re-match'
                  : 'Find partial-route matches'}
              </MagnetButton>
            </div>
          </form>
        </SpotlightCard>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#162032]">
              2. Explainable overlap matches ({visibleMatches.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Departure delay simulation"
                className="inline-flex rounded-lg border border-[#DDE3EC] bg-white p-0.5 font-mono text-[11px]"
              >
                {[0, 15, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDelayChange(d)}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      delayMinutes === d
                        ? 'bg-[#162032] text-white'
                        : 'text-[#526075] hover:text-[#162032]'
                    }`}
                  >
                    {d === 0 ? 'On time' : `+${d}m delay`}
                  </button>
                ))}
              </div>
              {activeJourney && (
                <button
                  type="button"
                  onClick={handleCancelActiveJourney}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-mono text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  Cancel active journey
                </button>
              )}
            </div>
          </div>

          {savedJourneys.length > 0 && (
            <div className="rounded-xl border border-[#DDE3EC] bg-white p-4">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[#526075]">
                Saved journeys ({savedJourneys.length})
              </p>
              <div className="space-y-2">
                {savedJourneys.slice(0, 3).map((j) => (
                  <div
                    key={j.journeyId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#162032]">
                      {j.origin} → {j.destination} · {j.travelDate}{' '}
                      <span className="font-mono text-[11px] text-[#526075]">
                        ({j.status})
                      </span>
                    </span>
                    {j.status === 'active' && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingJourneyId(j.journeyId);
                            setTravelDate(j.travelDate);
                            setLegs(j.legs);
                            setStatusMessage(`Editing ${j.origin} → ${j.destination}. Update legs and click "Update & re-match".`);
                          }}
                          className="font-mono text-[11px] font-medium text-[#526075] hover:text-[#162032] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setActiveJourney(j);
                            const [m, insights] = await Promise.all([
                              waylineApi.getMatches(j.journeyId, 45, delayMinutes),
                              waylineApi.getTransferInsights(j.journeyId, delayMinutes),
                            ]);
                            setMatches(m);
                            setTransferInsights(insights);
                          }}
                          className="font-mono text-[11px] font-semibold text-[#0D6E52] hover:underline"
                        >
                          Load matches
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {visibleMatches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white/80 p-8 text-center text-sm text-[#526075]">
              Submit your multi-leg itinerary on the left to run the deterministic
              matching engine against seeded travellers.
            </div>
          ) : (
            visibleMatches.map((match) => (
              <SpotlightCard key={match.matchId} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-display text-base font-semibold text-[#162032]">
                        {match.otherTravellerName}
                      </h3>
                      <span className="rounded-md bg-[#F4F6F9] px-2 py-0.5 text-xs text-[#526075]">
                        {match.otherTravellerTag}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#526075]">
                      Full route: {match.otherOrigin} → {match.otherDestination}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {typeof match.matchScore === 'number' && (
                      <div className="text-right font-mono">
                        <div className="text-2xl font-semibold leading-none text-[#0D6E52]">
                          {match.matchScore}%
                        </div>
                        <div className="text-[10px] text-[#526075]">
                          {match.rulesHash || 'wl-1.0.0'}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSendConnection(match)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#162032] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#23324d]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Connect
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        blockUser(match.otherUserId, match.otherTravellerName)
                      }
                      title="Block & report user"
                      aria-label={`Block and report ${match.otherTravellerName}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-2.5 py-2 text-xs text-[#526075] hover:border-rose-400 hover:text-rose-600"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {match.ruleBreakdown && match.ruleBreakdown.length > 0 && (
                    <div className="grid gap-2 rounded-xl border border-[#DDE3EC] bg-[#F8FAFC] p-3 sm:grid-cols-2">
                      {match.ruleBreakdown.map((rule) => {
                        const pct = Math.min(100, Math.round((rule.score / rule.maxScore) * 100));
                        return (
                          <div key={rule.key} className="space-y-1">
                            <div className="flex items-center justify-between font-mono text-[11px]">
                              <span className="font-medium text-[#162032]">{rule.label}</span>
                              <span className="text-[#526075]">
                                {rule.score}/{rule.maxScore}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DDE3EC]">
                              <div
                                className={`h-full origin-left rounded-full transition-transform duration-300 ease-out ${
                                  rule.key === 'transfer' ? 'bg-[#D97706]' : 'bg-[#0D6E52]'
                                }`}
                                style={{ transform: `scaleX(${pct / 100})` }}
                              />
                            </div>
                            <p className="text-[11px] text-[#526075]">{rule.detail}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {match.sharedSegments.map((seg, i) => (
                    <div
                      key={`${match.matchId}-seg-${i}`}
                      className="rounded-xl border border-[#0D6E52]/25 bg-[#0D6E52]/[0.05] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-[#162032]">
                          {MODE_ICONS[seg.mode]}
                          {seg.from} → {seg.to}
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#0D6E52]">
                          {seg.overlapStart}–{seg.overlapEnd} ({seg.estimatedMinutes}m)
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-[#526075]">
                        {seg.reasons.map((r, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0D6E52]" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </SpotlightCard>
            ))
          )}

          {transferInsights.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#162032]">
                  3. Your transfer layover insights
                </h3>
                <Link
                  to="/hubs"
                  className="font-mono text-xs font-medium text-[#0D6E52] hover:underline"
                >
                  Open full hub radar →
                </Link>
              </div>
              {transferInsights.map((ins, idx) => (
                <div
                  key={`${ins.locationId}-${idx}`}
                  className="rounded-xl border border-[#D97706]/30 bg-amber-50/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-display text-sm font-semibold text-[#162032]">
                      <Clock className="h-4 w-4 text-[#D97706]" />
                      {ins.locationName} · {ins.layoverMinutes}m layover
                    </span>
                    <span className="font-mono text-[11px] text-[#526075]">
                      {ins.arrivingMode} ({ins.arrivalTime}) → {ins.departingMode} ({ins.departureTime})
                    </span>
                  </div>
                  {ins.recommendedTips.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5 text-xs text-[#526075]">
                      {ins.recommendedTips.map((t) => (
                        <li key={t.tipId} className="flex items-baseline justify-between gap-2">
                          <span>
                            <strong className="text-[#162032]">{t.title}</strong> ({t.category})
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-[#B45309]">
                            ~{t.estimatedMinutesNeeded}m
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-[#526075]">
                      Tight {ins.layoverMinutes}m transfer — head directly to your next platform.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
