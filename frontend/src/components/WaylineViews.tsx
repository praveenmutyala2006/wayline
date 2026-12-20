import { Check, CheckCircle2, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import type { JourneyLeg, MatchResult, TransportMode } from '../types/wayline';
import CountUp from './motion/CountUp';

const MODE_LABEL: Record<TransportMode, string> = {
  flight: 'Flight',
  train: 'Train',
  bus: 'Bus',
  auto: 'Auto',
  cab: 'Cab',
};

const MODE_COLOR: Record<TransportMode, string> = {
  flight: 'var(--color-accent)',
  train: 'var(--color-accent-2)',
  bus: 'var(--color-accent-3)',
  auto: 'var(--color-muted)',
  cab: 'var(--color-success)',
};

export function JourneyTimeline({ legs }: { legs: JourneyLeg[] }) {
  return (
    <ol className="relative space-y-0 border-l border-[var(--color-line-strong)] pl-5 ml-2">
      {legs.map((leg, idx) => (
        <li key={leg.legId || `${leg.from}-${leg.to}-${idx}`} className="relative pb-4 last:pb-0">
          <span
            aria-hidden
            className="absolute -left-[25px] top-1.5 size-2.5 rounded-full border-2 border-[var(--color-bg)]"
            style={{ backgroundColor: MODE_COLOR[leg.mode] || 'var(--color-accent)' }}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--color-fg)]">
              {leg.from} <span className="font-normal text-[var(--color-faint)]">→</span> {leg.to}
            </p>
            <span className="font-mono text-xs text-[var(--color-muted)] tabular-nums">
              {leg.departureTime}–{leg.arrivalTime}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--color-faint)]">
            {MODE_LABEL[leg.mode]}
            {leg.serviceId ? ` · ${leg.serviceId}` : ''}
          </p>
        </li>
      ))}
    </ol>
  );
}

interface CompanionComparisonTableProps {
  userOrigin: string;
  userDestination: string;
  match: MatchResult;
  requestState?: 'none' | 'pending' | 'accepted' | 'queued';
  onConnect: (match: MatchResult) => void;
}

export function CompanionComparisonTable({
  userOrigin,
  userDestination,
  match,
  requestState = 'none',
  onConnect,
}: CompanionComparisonTableProps) {
  const primary = match.sharedSegments[0];
  const score = match.matchScore ?? 75;
  const isTopMatch = score >= 80;
  const accentColor = isTopMatch ? 'var(--color-accent)' : 'var(--color-accent-2)';
  const handle = match.otherPublicHandle || match.otherTravellerName;

  return (
    <article
      className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 transition-colors"
      style={{
        ['--depth-edge' as string]: isTopMatch ? 'rgb(47 129 247 / 0.35)' : 'var(--color-line-strong)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--color-line)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isTopMatch && (
              <span className="rounded-md bg-[var(--color-accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-on-accent)]">
                Top match
              </span>
            )}
            <h3 className="font-mono text-base font-semibold text-[var(--color-fg)] tracking-tight">
              {handle}
            </h3>
            <span className="text-xs text-[var(--color-faint)]">{match.otherTravellerTag}</span>
          </div>
          <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">
            {match.otherOrigin} → {match.otherDestination}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="flex items-baseline justify-end gap-0.5">
              <CountUp
                to={score}
                trigger="load"
                duration={0.85}
                className="text-3xl font-semibold leading-none tracking-[-0.04em] tabular-nums"
                style={{ color: accentColor }}
              />
              <span className="font-mono text-xs text-[var(--color-muted)]">%</span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-faint)]">
              match
            </p>
          </div>

          {requestState === 'accepted' ? (
            <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-success)]/15 px-3 py-2 text-xs font-semibold text-[var(--color-success)]">
              <CheckCircle2 className="size-3.5" /> Connected
            </span>
          ) : requestState === 'pending' || requestState === 'queued' ? (
            <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-2 text-xs font-semibold text-[var(--color-accent)]">
              <Check className="size-3.5" /> Request sent
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onConnect(match)}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--color-on-accent)] hover:brightness-105"
            >
              <UserPlus className="size-3.5" /> Send request
            </button>
          )}
        </div>
      </div>

      {match.ruleBreakdown && match.ruleBreakdown.length > 0 && (
        <div className="grid gap-2 py-3 border-b border-[var(--color-line)] sm:grid-cols-4">
          {match.ruleBreakdown.map((rule) => (
            <div key={rule.key} className="rounded-lg bg-[var(--color-surface-2)] px-3 py-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--color-faint)]">
                  {rule.label}
                </span>
                <span className="font-mono text-xs font-semibold text-[var(--color-fg)] tabular-nums">
                  {rule.score}/{rule.maxScore}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--color-muted)]">{rule.detail}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--color-line)] font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)]">
              <th className="pb-2 pr-4 font-medium">Trip detail</th>
              <th className="pb-2 pr-4 font-medium">You</th>
              <th className="pb-2 font-medium font-mono">{handle}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)] text-xs">
            <tr>
              <td className="py-2 pr-4 text-[var(--color-faint)]">Start</td>
              <td className="py-2 pr-4 font-medium text-[var(--color-fg)]">{userOrigin}</td>
              <td className="py-2 font-medium text-[var(--color-fg)]">{match.otherOrigin}</td>
            </tr>
            <tr>
              <td className="py-2 pr-4 text-[var(--color-faint)]">Destination</td>
              <td className="py-2 pr-4 font-medium text-[var(--color-fg)]">{userDestination}</td>
              <td className="py-2 font-medium text-[var(--color-fg)]">{match.otherDestination}</td>
            </tr>
            {primary && (
              <tr>
                <td className="py-2 pr-4 text-[var(--color-faint)]">Shared leg</td>
                <td colSpan={2} className="py-2 font-mono font-semibold text-[var(--color-accent)]">
                  {primary.from} → {primary.to} ({MODE_LABEL[primary.mode]} · {primary.overlapStart}–{primary.overlapEnd})
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {primary && (
        <ul className="mt-3 space-y-1 text-xs text-[var(--color-muted)]">
          {primary.reasons.map((r) => (
            <li key={r} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--color-accent-2)]" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function PrivacyGuaranteeNote() {
  return (
    <div className="flex items-start gap-3 rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)]/50 p-4 text-xs text-[var(--color-muted)]">
      <Lock className="mt-0.5 size-4 shrink-0 text-[var(--color-accent)]" />
      <p>
        <strong className="font-semibold text-[var(--color-fg)] inline-flex items-center gap-1">
          <ShieldCheck className="size-3.5 text-[var(--color-success)]" /> Privacy protected:
        </strong>{' '}
        Your name and contact details stay hidden until both people accept a connection request.
      </p>
    </div>
  );
}
