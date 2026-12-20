import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Search, Clock, Share2, Users, Wallet, ArrowLeft } from 'lucide-react';
import { SAMPLE_LEGS, useWayline } from '../context/WaylineContext';
import type { JourneyLeg, MatchResult, SafetyShare, TransportMode } from '../types/wayline';
import { waylineApi } from '../services/api';
import {
  JourneyTimeline,
  CompanionComparisonTable,
  PrivacyGuaranteeNote,
} from '../components/WaylineViews';

const MODES: TransportMode[] = ['flight', 'train', 'bus', 'auto', 'cab'];

const ROUTE_PRESETS: { label: string; legs: JourneyLeg[] }[] = [
  { label: 'Sample: Hyderabad → Kollam', legs: SAMPLE_LEGS },
  {
    label: 'Sample: Mumbai → Pune',
    legs: [
      { legId: 'leg_1', mode: 'train', from: 'Mumbai', to: 'Lonavala', serviceId: '12123-DEC', departureTime: '07:10', arrivalTime: '09:15' },
      { legId: 'leg_2', mode: 'bus', from: 'Lonavala', to: 'Pune', serviceId: 'MSRTC-EV', departureTime: '09:40', arrivalTime: '11:05' },
    ],
  },
  {
    label: 'Sample: Delhi → Jaipur',
    legs: [
      { legId: 'leg_1', mode: 'train', from: 'Delhi', to: 'Jaipur', serviceId: '12015-AJM', departureTime: '06:05', arrivalTime: '10:35' },
    ],
  },
];

function shiftTime(time: string, minutes: number): string {
  if (!minutes) return time;
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const total = (h * 60 + m + minutes + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function PlannerPage() {
  const {
    user,
    travelDate,
    setTravelDate,
    legs,
    setLegs,
    savedJourneys,
    activeJourney,
    setActiveJourney,
    matches,
    setMatches,
    delayMinutes,
    setDelayMinutes,
    connections,
    refreshJourneys,
    refreshConnections,
    statusMessage,
    setStatusMessage,
  } = useWayline();

  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [timeFlexibility, setTimeFlexibility] = useState(45);
  const [budgetMax, setBudgetMax] = useState(1500);
  const [companionsNeeded, setCompanionsNeeded] = useState('1–2');
  const [safetyShare, setSafetyShare] = useState<SafetyShare | null>(null);

  useEffect(() => {
    setIsAdultConfirmed(Boolean(user));
  }, [user]);

  const updateLeg = (idx: number, field: keyof JourneyLeg, value: string) => {
    setLegs((prev) => prev.map((leg, i) => (i === idx ? { ...leg, [field]: value } : leg)));
  };

  const addLeg = () => {
    const last = legs[legs.length - 1];
    setLegs((prev) => [
      ...prev,
      {
        legId: `leg_${prev.length + 1}`,
        from: last ? last.to : 'Kochi',
        to: 'Kollam',
        mode: 'train',
        departureTime: last ? last.arrivalTime : '14:00',
        arrivalTime: '16:00',
        serviceId: '',
      },
    ]);
  };

  const removeLeg = (idx: number) => {
    if (legs.length <= 1) return;
    setLegs((prev) => prev.filter((_, i) => i !== idx));
  };

  const runSaveAndMatch = async (overrideDelay?: number) => {
    const effectiveDelay = overrideDelay ?? delayMinutes;
    setFormError('');
    setStatusMessage('');

    if (!user) {
      setFormError('Sign in first to save a trip and find people on your route.');
      return;
    }
    if (!isAdultConfirmed) {
      setFormError('Confirm you are 18 or older to continue.');
      return;
    }
    if (legs.some((l) => !l.from.trim() || !l.to.trim())) {
      setFormError('Enter both a starting stop and destination for each leg (or pick a sample route above).');
      return;
    }

    setLoading(true);
    try {
      const shiftedLegs = legs.map((leg) => ({
        ...leg,
        departureTime: shiftTime(leg.departureTime, effectiveDelay),
        arrivalTime: shiftTime(leg.arrivalTime, effectiveDelay),
      }));

      const [cMin, cMax] = companionsNeeded.split('–').map(Number);
      const created = await waylineApi.createJourney({
        userId: user.userId,
        travellerName: user.displayName,
        travellerTag: user.travellerTag,
        origin: shiftedLegs[0].from,
        destination: shiftedLegs[shiftedLegs.length - 1].to,
        travelDate,
        confirmAdult: isAdultConfirmed,
        radiusKm: 50,
        budgetMax,
        maxWaitMinutes: timeFlexibility,
        companionsMin: cMin || 1,
        companionsMax: cMax || cMin || 2,
        legs: shiftedLegs,
      });

      setActiveJourney(created);
      const foundMatches = await waylineApi.getMatches(created.journeyId, timeFlexibility, effectiveDelay);
      setMatches(foundMatches);
      await refreshJourneys();
      setStatusMessage(
        foundMatches.length
          ? `Trip saved. Found ${foundMatches.length} ${foundMatches.length === 1 ? 'person' : 'people'} on your route.`
          : 'Trip saved. No matches on this date yet.'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save your trip. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTrip = async (journeyId: string) => {
    try {
      await waylineApi.cancelJourney(journeyId);
      if (activeJourney?.journeyId === journeyId) {
        setActiveJourney(null);
        setMatches([]);
      }
      await refreshJourneys();
      setStatusMessage('Trip removed.');
    } catch {
      setFormError('Could not remove trip.');
    }
  };

  const handleConnect = async (match: MatchResult) => {
    if (!user || !activeJourney) return;
    const primary = match.sharedSegments[0];
    if (!primary) return;
    try {
      await waylineApi.createConnection({
        requesterId: user.userId,
        requesterName: user.publicHandle || user.displayName,
        receiverId: match.otherUserId,
        receiverName: match.otherPublicHandle || match.otherTravellerName,
        journeyId: activeJourney.journeyId,
        targetJourneyId: match.otherJourneyId,
        matchedSegment: primary,
      });
      await refreshConnections();
      setStatusMessage(
        `Request sent to ${match.otherPublicHandle || match.otherTravellerName}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not send request. Try again.');
    }
  };

  const getRequestState = (match: MatchResult): 'none' | 'pending' | 'accepted' | 'queued' => {
    if (!user || !activeJourney) return 'none';
    const existing = connections.find(
      (c) =>
        (c.journeyId === activeJourney.journeyId && c.receiverId === match.otherUserId) ||
        (c.targetJourneyId === activeJourney.journeyId && c.requesterId === match.otherUserId)
    );
    if (!existing) return 'none';
    if (existing.status === 'accepted') return 'accepted';
    if (existing.status === 'pending') return 'pending';
    if (existing.status === 'queued') return 'queued';
    return 'none';
  };

  const userOrigin = legs[0]?.from || 'Origin';
  const userDestination = legs[legs.length - 1]?.to || 'Destination';

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            My trips
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Add your travel legs to find people sharing part of your route.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ROUTE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setActiveJourney(null);
                setMatches([]);
                setLegs(preset.legs);
              }}
              className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-fg)]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-[12px] border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 px-4 py-3 text-sm text-[var(--color-success)]">
          {statusMessage}
        </div>
      )}
      {formError && (
        <div className="rounded-[12px] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-3 text-sm text-[var(--color-danger)]">
          {formError}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[410px_1fr] items-start">
        <section className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 space-y-4">
          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1">
                Travel date
              </label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm text-[var(--color-fg)]"
              />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => runSaveAndMatch()}
              className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--color-on-accent)] hover:brightness-105 disabled:opacity-50"
            >
              <Search className="size-3.5" />
              {loading ? 'Finding...' : 'Save & find people'}
            </button>
          </div>

          <div className="space-y-3 pt-1">
            {legs.map((leg, idx) => (
              <div
                key={leg.legId || idx}
                className="rounded-[12px] border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase text-[var(--color-accent)]">
                    Leg {idx + 1}
                  </span>
                  {legs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLeg(idx)}
                      className="rounded p-1 text-[var(--color-faint)] hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)]"
                      aria-label={`Remove leg ${idx + 1}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={leg.mode}
                    onChange={(e) => updateLeg(idx, 'mode', e.target.value)}
                    className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-2 py-1.5 text-xs capitalize"
                  >
                    {MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <input
                    value={leg.from}
                    onChange={(e) => updateLeg(idx, 'from', e.target.value)}
                    placeholder="From"
                    className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-2 py-1.5 text-xs"
                  />
                  <input
                    value={leg.to}
                    onChange={(e) => updateLeg(idx, 'to', e.target.value)}
                    placeholder="To"
                    className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-2 py-1.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={leg.serviceId || ''}
                    onChange={(e) => updateLeg(idx, 'serviceId', e.target.value)}
                    placeholder="Service no."
                    className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    value={leg.departureTime}
                    onChange={(e) => updateLeg(idx, 'departureTime', e.target.value)}
                    placeholder="Dep HH:MM"
                    className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    value={leg.arrivalTime}
                    onChange={(e) => updateLeg(idx, 'arrivalTime', e.target.value)}
                    placeholder="Arr HH:MM"
                    className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-2 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addLeg}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[var(--color-line-strong)] py-2 text-xs font-medium text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
          >
            <Plus className="size-3.5" /> Add leg
          </button>

          <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
            <input
              type="checkbox"
              checked={isAdultConfirmed}
              onChange={(e) => setIsAdultConfirmed(e.target.checked)}
              className="accent-[var(--color-accent)]"
            />
            I confirm I am 18 or older.
          </label>
        </section>

        <section className="space-y-5">
          <div className="depth relative grid gap-4 rounded-[16px] bg-[var(--color-surface)] p-4 sm:grid-cols-3">
            <div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                <Clock className="size-3 text-[var(--color-success)]" /> Time flexibility:{' '}
                <strong className="text-[var(--color-fg)]">±{timeFlexibility} min</strong>
              </label>
              <input
                type="range"
                min={15}
                max={90}
                step={15}
                value={timeFlexibility}
                onChange={async (e) => {
                  const nextTol = Number(e.target.value);
                  setTimeFlexibility(nextTol);
                  if (user && activeJourney) {
                    try {
                      const m = await waylineApi.getMatches(activeJourney.journeyId, nextTol, delayMinutes);
                      setMatches(m);
                    } catch {
                      // ignore
                    }
                  }
                }}
                className="w-full accent-[var(--color-accent)]"
              />
              <p className="mt-1 text-[11px] text-[var(--color-faint)]">
                Max gap between departure times
              </p>
            </div>

            <div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                <Wallet className="size-3 text-[var(--color-accent-2)]" /> Max shared fare:{' '}
                <strong className="text-[var(--color-fg)]">₹{budgetMax}</strong>
              </label>
              <input
                type="range"
                min={300}
                max={5000}
                step={100}
                value={budgetMax}
                onChange={(e) => setBudgetMax(Number(e.target.value))}
                className="w-full accent-[var(--color-accent-2)]"
              />
              <p className="mt-1 text-[11px] text-[var(--color-faint)]">
                Filters out incompatible fare ranges
              </p>
            </div>

            <div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                <Users className="size-3 text-[var(--color-accent-3)]" /> Group size
              </label>
              <select
                value={companionsNeeded}
                onChange={(e) => setCompanionsNeeded(e.target.value)}
                className="w-full rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-2.5 py-1.5 text-xs"
              >
                <option value="1">1 person</option>
                <option value="1–2">1–2 people</option>
                <option value="2–4">2–4 people</option>
              </select>
              <p className="mt-1 text-[11px] text-[var(--color-faint)]">
                People you want to travel with
              </p>
            </div>
          </div>

          {activeJourney && user && (
            <div className="depth relative flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--color-surface)] p-4">
              <div className="text-xs">
                <p className="font-semibold text-[var(--color-fg)]">Share trip status</p>
                {safetyShare ? (
                  <p className="text-[var(--color-muted)]">
                    Link:{' '}
                    <Link to={safetyShare.sharePath} className="font-mono text-[var(--color-accent)] underline">
                      {safetyShare.sharePath}
                    </Link>
                  </p>
                ) : (
                  <p className="text-[var(--color-muted)]">
                    Create a view-only link for family or friends.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await waylineApi.createSafetyShare(activeJourney.journeyId);
                  setSafetyShare(res);
                }}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-accent)]/15"
              >
                <Share2 className="size-3.5" /> {safetyShare ? 'Refresh link' : 'Share link'}
              </button>
            </div>
          )}

          {!activeJourney ? (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5">
                <h2 className="text-sm font-semibold text-[var(--color-fg)] mb-4">Your route preview</h2>
                {legs.some((l) => l.from.trim() && l.to.trim()) ? (
                  <JourneyTimeline legs={legs} />
                ) : (
                  <p className="text-xs text-[var(--color-muted)]">
                    Enter your starting stop and destination on the left, or click a sample route above to preview.
                  </p>
                )}
              </div>

              <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[var(--color-fg)]">
                  Saved trips ({savedJourneys.length})
                </h2>
                {!user ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    <Link to="/auth" className="font-semibold text-[var(--color-accent)] underline">
                      Sign in
                    </Link>{' '}
                    to save trips and see people on your route.
                  </p>
                ) : savedJourneys.length === 0 ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    No saved trips yet. Click <strong>Save & find people</strong> to start.
                  </p>
                ) : (
                  <ul className="max-h-72 overflow-y-auto divide-y divide-[var(--color-line)] pr-1">
                    {savedJourneys.map((j) => (
                      <li key={j.journeyId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--color-fg)]">
                            {j.origin} → {j.destination}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--color-faint)]">
                            {j.travelDate} · {j.legs.length} legs
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              setFormError('');
                              try {
                                setActiveJourney(j);
                                setLegs(j.legs);
                                setTravelDate(j.travelDate);
                                const m = await waylineApi.getMatches(j.journeyId, timeFlexibility, delayMinutes);
                                setMatches(m);
                              } catch (err) {
                                setFormError(err instanceof Error ? err.message : 'Could not load matches.');
                              }
                            }}
                            className="rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-2.5 py-1 font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)]"
                          >
                            Matches
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTrip(j.journeyId)}
                            aria-label="Delete saved trip"
                            className="rounded-lg p-1.5 text-[var(--color-faint)] hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)]"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveJourney(null);
                      setMatches([]);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                  >
                    <ArrowLeft className="size-3" /> All trips
                  </button>
                  <h2 className="text-lg font-semibold text-[var(--color-fg)]">
                    People on your route ({matches.length})
                  </h2>
                </div>

                <div className="inline-flex items-center rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] p-0.5 text-xs">
                  <span className="px-2 text-[var(--color-faint)] inline-flex items-center gap-1">
                    <Clock className="size-3 text-[var(--color-accent-3)]" /> Delay
                  </span>
                  {[0, 15, 30].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={async () => {
                        setDelayMinutes(min);
                        if (!user || !activeJourney) return;
                        try {
                          const m = await waylineApi.getMatches(activeJourney.journeyId, timeFlexibility, min);
                          setMatches(m);
                        } catch (err) {
                          setFormError(err instanceof Error ? err.message : 'Could not recalculate matches.');
                        }
                      }}
                      className={`rounded-lg px-2.5 py-1 font-mono font-medium ${
                        delayMinutes === min
                          ? 'bg-[var(--color-accent-3)] text-[var(--color-on-accent)]'
                          : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
                      }`}
                    >
                      {min === 0 ? 'On time' : `+${min}m`}
                    </button>
                  ))}
                </div>
              </div>

              {matches.length === 0 ? (
                <div className="rounded-[16px] border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
                  No matches found for {travelDate}. Try another date or adjust your fare/group size.
                </div>
              ) : (
                <div className="space-y-4">
                  {matches.map((match) => (
                    <CompanionComparisonTable
                      key={`${match.otherJourneyId}-${match.otherUserId}`}
                      userOrigin={userOrigin}
                      userDestination={userDestination}
                      match={match}
                      requestState={getRequestState(match)}
                      onConnect={handleConnect}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          <PrivacyGuaranteeNote />
        </section>
      </div>
    </div>
  );
}
