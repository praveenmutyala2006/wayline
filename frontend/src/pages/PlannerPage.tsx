import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Plus, Trash2 } from 'lucide-react';
import {
  CompanionComparisonTable,
  ContextualTransferPanel,
  JourneyTimeline,
} from '../components/WaylineViews';
import { DEFAULT_LEGS, useWayline } from '../context/WaylineContext';
import { waylineApi, type TransferInsight } from '../services/api';
import type { JourneyLeg, MatchResult, TransportMode } from '../types/wayline';

export const PlannerPage: React.FC = () => {
  const {
    user,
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
    if (!user) return;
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
        userId: user.userId,
        travellerName: user.displayName,
        travellerTag: user.travellerTag,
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
      setStatusMessage('Backend API not reachable on :8002.');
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
      await waylineApi.cancelJourney(activeJourney.journeyId);
      setActiveJourney(null);
      setMatches([]);
      setTransferInsights([]);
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

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <Lock className="mx-auto h-7 w-7 text-[var(--color-text-muted)]" strokeWidth={1.5} />
          <h1 className="mt-3 font-serif-display text-2xl font-medium text-[var(--color-text)]">
            Sign in to plan journeys &amp; see matches
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Your itineraries and personal contact details are protected behind
            authenticated sessions.
          </p>
          <Link
            to="/auth"
            className="mt-5 inline-block rounded bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)]"
          >
            Sign in or create account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
        <div>
          <p className="font-mono text-xs text-[var(--color-text-muted)]">Journey Planner</p>
          <h1 className="mt-1 font-serif-display text-3xl font-medium text-[var(--color-text)]">
            Multi-leg itinerary &amp; overlap comparison
          </h1>
        </div>
        <div className="font-mono text-xs text-[var(--color-text-muted)]">
          Signed in: <strong className="text-[var(--color-text)]">{user.displayName}</strong> ({user.travellerTag})
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 border-l-4 border-[var(--color-success)] bg-[var(--color-success-bg)]/60 px-4 py-2.5 text-sm font-medium text-[var(--color-text)]"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Left: Itinerary Form + Live Journey Timeline */}
        <div className="space-y-6">
          <form
            onSubmit={handleFindMatches}
            className="border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                1. Edit itinerary legs
              </h2>
              <button
                type="button"
                onClick={() => setLegs(DEFAULT_LEGS)}
                className="font-mono text-xs text-[var(--color-accent)] hover:underline"
              >
                Reset preset
              </button>
            </div>

            <div>
              <label htmlFor="wl-date" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                Travel date
              </label>
              <input
                id="wl-date"
                type="date"
                required
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm text-[var(--color-text)]"
              />
            </div>

            <div className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] bg-white">
              {legs.map((leg, idx) => (
                <div key={leg.legId} className="p-3 space-y-2">
                  <div className="flex items-center justify-between font-mono text-xs text-[var(--color-text-muted)]">
                    <span className="font-semibold text-[var(--color-text)]">LEG {idx + 1}</span>
                    {legs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLeg(idx)}
                        aria-label={`Remove leg ${idx + 1}`}
                        className="hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <select
                      aria-label={`Leg ${idx + 1} mode`}
                      value={leg.mode}
                      onChange={(e) => updateLeg(idx, 'mode', e.target.value as TransportMode)}
                      className="rounded border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="flight">Flight</option>
                      <option value="train">Train</option>
                      <option value="bus">Bus</option>
                      <option value="auto">Auto</option>
                      <option value="cab">Cab</option>
                    </select>
                    <input
                      aria-label={`Leg ${idx + 1} origin`}
                      type="text"
                      required
                      value={leg.from}
                      onChange={(e) => updateLeg(idx, 'from', e.target.value)}
                      className="rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      aria-label={`Leg ${idx + 1} destination`}
                      type="text"
                      required
                      value={leg.to}
                      onChange={(e) => updateLeg(idx, 'to', e.target.value)}
                      className="rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      aria-label={`Leg ${idx + 1} service ID`}
                      type="text"
                      placeholder="Service ID"
                      value={leg.serviceId || ''}
                      onChange={(e) => updateLeg(idx, 'serviceId', e.target.value)}
                      className="rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                    <input
                      aria-label={`Leg ${idx + 1} departure`}
                      type="time"
                      required
                      value={leg.departureTime}
                      onChange={(e) => updateLeg(idx, 'departureTime', e.target.value)}
                      className="rounded border border-[var(--color-border)] bg-white px-2 py-1.5 font-mono text-xs"
                    />
                    <input
                      aria-label={`Leg ${idx + 1} arrival`}
                      type="time"
                      required
                      value={leg.arrivalTime}
                      onChange={(e) => updateLeg(idx, 'arrivalTime', e.target.value)}
                      className="rounded border border-[var(--color-border)] bg-white px-2 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-start gap-2 text-xs text-[var(--color-text-muted)]">
              <input
                id="wl-age-gate"
                type="checkbox"
                required
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
              />
              <label htmlFor="wl-age-gate">
                I confirm I am <strong className="text-[var(--color-text)]">18+</strong> (adult-only prototype).
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={addLeg}
                className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-border-strong)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add leg
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
              >
                {loading
                  ? 'Matching...'
                  : editingJourneyId
                  ? 'Update & re-match'
                  : 'Find partial-route matches'}
              </button>
            </div>
          </form>

          {/* Specialized Timeline Representation */}
          <div className="border border-[var(--color-border)] bg-white p-5">
            <h2 className="mb-4 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Journey timeline preview
            </h2>
            <JourneyTimeline legs={legs} />
          </div>

          {savedJourneys.length > 0 && (
            <div className="border border-[var(--color-border)] bg-white p-4">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Saved journeys ({savedJourneys.length})
              </p>
              <div className="divide-y divide-[var(--color-border)]">
                {savedJourneys.slice(0, 4).map((j) => (
                  <div key={j.journeyId} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-medium text-[var(--color-text)]">
                      {j.origin} → {j.destination} · {j.travelDate} ({j.status})
                    </span>
                    {j.status === 'active' && (
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingJourneyId(j.journeyId);
                            setTravelDate(j.travelDate);
                            setLegs(j.legs);
                            setStatusMessage(`Editing ${j.origin} → ${j.destination}.`);
                          }}
                          className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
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
                          className="font-semibold text-[var(--color-accent)] hover:underline"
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
        </div>

        {/* Right: Structured Comparison Tables & Contextual Transfer Panels */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              2. Companion comparisons ({visibleMatches.length})
            </h2>
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Departure delay simulation"
                className="inline-flex border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 font-mono text-[11px]"
              >
                {[0, 15, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDelayChange(d)}
                    className={`px-2.5 py-1 font-medium ${
                      delayMinutes === d
                        ? 'bg-[var(--color-text)] text-white'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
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
                  className="border border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--color-danger)]"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {visibleMatches.length === 0 ? (
            <div className="border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-text-muted)]">
              Submit your itinerary on the left to compare legs against other travellers.
            </div>
          ) : (
            <div className="space-y-4">
              {visibleMatches.map((match) => (
                <CompanionComparisonTable
                  key={match.matchId}
                  userOrigin={legs[0]?.from || 'Hyderabad'}
                  userDestination={legs[legs.length - 1]?.to || 'Amritapuri'}
                  match={match}
                  onConnect={handleSendConnection}
                  onBlock={blockUser}
                />
              ))}
            </div>
          )}

          {transferInsights.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[var(--color-text)]">
                  3. Contextual transfer panels
                </h3>
                <Link
                  to="/hubs"
                  className="font-mono text-xs font-medium text-[var(--color-accent)] hover:underline"
                >
                  Open full hub directory →
                </Link>
              </div>
              {transferInsights.map((ins, idx) => (
                <ContextualTransferPanel key={`${ins.locationId}-${idx}`} insight={ins} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
