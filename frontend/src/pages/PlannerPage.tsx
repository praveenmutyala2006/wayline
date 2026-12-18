import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Sparkles, Clock, Shield, Share2, Users, Wallet } from 'lucide-react';
import { useWayline, DEFAULT_LEGS } from '../context/WaylineContext';
import type { JourneyLeg, MatchResult, SafetyShare, TransportMode } from '../types/wayline';
import type { TransferInsight } from '../services/api';
import { waylineApi } from '../services/api';
import { GlobePinpoint } from '../components/GlobePinpoint';
import {
  JourneyTimeline,
  CompanionComparisonTable,
  ContextualTransferPanel,
  PrivacyGuaranteeNote,
} from '../components/WaylineViews';

const MODES: TransportMode[] = ['flight', 'train', 'bus', 'auto', 'cab'];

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
    activeJourney,
    setActiveJourney,
    matches,
    setMatches,
    delayMinutes,
    setDelayMinutes,
    refreshJourneys,
    refreshConnections,
    blockUser,
    statusMessage,
    setStatusMessage,
  } = useWayline();

  const [isAdultConfirmed, setIsAdultConfirmed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [transferInsights, setTransferInsights] = useState<TransferInsight[]>([]);
  const [radiusKm, setRadiusKm] = useState(50);
  const [budgetMax, setBudgetMax] = useState(1500);
  const [companionsNeeded, setCompanionsNeeded] = useState('1–2');
  const [safetyShare, setSafetyShare] = useState<SafetyShare | null>(null);

  useEffect(() => {
    if (!activeJourney?.journeyId || !user) {
      setTransferInsights([]);
      return;
    }
    waylineApi
      .getTransferInsights(activeJourney.journeyId, delayMinutes)
      .then((res) => setTransferInsights(res))
      .catch(() => setTransferInsights([]));
  }, [activeJourney?.journeyId, activeJourney?.legs, delayMinutes, user]);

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
        to: 'Amritapuri',
        mode: 'bus',
        departureTime: last ? last.arrivalTime : '15:00',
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
      setFormError('Please sign in first to save journeys and run matching.');
      return;
    }
    if (!isAdultConfirmed) {
      setFormError('You must confirm you are 18+ to use Wayline.');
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
        radiusKm,
        budgetMax,
        maxWaitMinutes: 60,
        companionsMin: cMin || 1,
        companionsMax: cMax || cMin || 2,
        legs: shiftedLegs,
      });

      setActiveJourney(created);
      const foundMatches = await waylineApi.getMatches(created.journeyId, 45, effectiveDelay);
      setMatches(foundMatches);
      await refreshJourneys();
      setStatusMessage(
        `Saved journey & found ${foundMatches.length} partial-overlap matches for ${created.origin} → ${created.destination}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save journey or compute matches.');
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (match: MatchResult) => {
    if (!user || !activeJourney) return;
    const primary = match.sharedSegments[0];
    if (!primary) return;
    try {
      await waylineApi.createConnection({
        requesterId: user.userId,
        requesterName: user.displayName,
        receiverId: match.otherUserId,
        receiverName: match.otherTravellerName,
        journeyId: activeJourney.journeyId,
        targetJourneyId: match.otherJourneyId,
        matchedSegment: primary,
      });
      await refreshConnections();
      setStatusMessage(
        `Connection request sent to ${match.otherTravellerName}. Contact stays locked until mutual acceptance.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not send connection request.');
    }
  };

  const userOrigin = legs[0]?.from || 'Hyderabad';
  const userDestination = legs[legs.length - 1]?.to || 'Amritapuri';

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-accent)]">
            Journey Planner
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            Multi-leg itinerary & overlap comparison
          </h1>
        </div>
        {user ? (
          <p className="font-mono text-xs text-[var(--color-muted)]">
            Signed in: <strong className="text-[var(--color-fg)]">{user.displayName}</strong> ({user.travellerTag})
          </p>
        ) : (
          <Link
            to="/auth"
            className="rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[var(--color-on-accent)]"
          >
            Sign in to save & match
          </Link>
        )}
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

      <div className="grid gap-8 lg:grid-cols-[400px_1fr] items-start">
        <section className="space-y-6">
          <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--color-fg)]">1. Edit itinerary legs</h2>
              <button
                type="button"
                onClick={() => setLegs(DEFAULT_LEGS)}
                className="font-mono text-xs text-[var(--color-accent-2)] hover:underline"
              >
                Reset preset
              </button>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1.5">
                Travel date
              </label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm text-[var(--color-fg)]"
              />
            </div>

            <div className="space-y-3">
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
                        className="text-[var(--color-faint)] hover:text-[var(--color-danger)]"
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
                      placeholder="Service ID"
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
              <Plus className="size-3.5" /> Add travel leg
            </button>

            <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
              <input
                type="checkbox"
                checked={isAdultConfirmed}
                onChange={(e) => setIsAdultConfirmed(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              I confirm I am 18+ (adult-only prototype).
            </label>

            <button
              type="button"
              disabled={loading}
              onClick={() => runSaveAndMatch()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-accent)] transition hover:brightness-105 disabled:opacity-50"
            >
              <Sparkles className="size-4" />
              {loading ? 'Computing matches...' : 'Save journey & find overlaps'}
            </button>
          </div>

          <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--color-fg)] mb-4">Journey timeline preview</h2>
            <JourneyTimeline legs={legs} />
          </div>

          <GlobePinpoint radiusKm={radiusKm} />
        </section>

        <section className="space-y-6">
          {/* Step 3 Constraints: Masked Radius, Budget, Wait & Companion Range */}
          <div className="depth relative grid gap-4 rounded-[16px] bg-[var(--color-surface)] p-4 sm:grid-cols-3">
            <div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                <Shield className="size-3 text-[var(--color-success)]" /> Masked radius:{' '}
                <strong className="text-[var(--color-fg)]">{radiusKm} km</strong>
              </label>
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                <Wallet className="size-3 text-[var(--color-accent-2)]" /> Approx budget:{' '}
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
            </div>

            <div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                <Users className="size-3 text-[var(--color-accent-3)]" /> Companions needed
              </label>
              <select
                value={companionsNeeded}
                onChange={(e) => setCompanionsNeeded(e.target.value)}
                className="w-full rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-2.5 py-1.5 text-xs"
              >
                <option value="1">1 companion</option>
                <option value="1–2">1–2 companions</option>
                <option value="2–4">2–4 group</option>
              </select>
            </div>
          </div>

          {activeJourney && user && (
            <div className="depth relative flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[var(--color-surface)] p-4">
              <div className="text-xs">
                <p className="font-semibold text-[var(--color-fg)]">Friends & Family Live Corridor Share</p>
                {safetyShare ? (
                  <p className="text-[var(--color-muted)]">
                    Active link:{' '}
                    <Link to={safetyShare.sharePath} className="font-mono text-[var(--color-accent)] underline">
                      {safetyShare.sharePath}
                    </Link>{' '}
                    ({safetyShare.hubSummary})
                  </p>
                ) : (
                  <p className="text-[var(--color-muted)]">
                    Generate a read-only corridor link for trusted friends or family.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await waylineApi.createSafetyShare(activeJourney.journeyId);
                  setSafetyShare(res);
                }}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)]"
              >
                <Share2 className="size-3.5" /> {safetyShare ? 'Refresh safety link' : 'Share with family'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[var(--color-fg)]">
              2. Companion comparisons ({matches.length})
            </h2>

            <div className="inline-flex items-center rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] p-0.5 text-xs">
              <span className="px-2 text-[var(--color-faint)] inline-flex items-center gap-1">
                <Clock className="size-3 text-[var(--color-accent-3)]" /> Delay
              </span>
              {[0, 15, 30].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => {
                    setDelayMinutes(min);
                    if (user) runSaveAndMatch(min);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-mono font-medium transition-colors ${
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
              {user
                ? 'Click "Save journey & find overlaps" to score compatible multi-leg travellers.'
                : 'Sign in with a demo account or create an account to compute live overlaps.'}
            </div>
          ) : (
            <div className="space-y-4">
              {matches.map((match) => (
                <CompanionComparisonTable
                  key={`${match.otherJourneyId}-${match.otherUserId}`}
                  userOrigin={userOrigin}
                  userDestination={userDestination}
                  match={match}
                  onConnect={handleConnect}
                  onBlock={blockUser}
                />
              ))}
            </div>
          )}

          {transferInsights.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-lg font-semibold text-[var(--color-fg)]">
                3. Contextual transfer knowledge
              </h2>
              <ContextualTransferPanel insights={transferInsights} />
            </div>
          )}

          <PrivacyGuaranteeNote />
        </section>
      </div>
    </div>
  );
}
