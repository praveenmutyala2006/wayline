import { Clock, Lock, ShieldCheck, UserPlus, Ban, CheckCircle2, MapPin } from 'lucide-react';
import type { JourneyLeg, MatchResult, TransportMode } from '../types/wayline';
import type { TransferInsight } from '../services/api';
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
  onConnect: (match: MatchResult) => void;
  onBlock: (userId: string, name: string) => void;
}

export function CompanionComparisonTable({
  userOrigin,
  userDestination,
  match,
  onConnect,
  onBlock,
}: CompanionComparisonTableProps) {
  const primary = match.sharedSegments[0];
  const score = match.matchScore ?? 75;
  const isTopMatch = score >= 80;
  const accentColor = isTopMatch ? 'var(--color-accent)' : 'var(--color-accent-2)';

  return (
    <article
      className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 transition-colors"
      style={{
        ['--depth-edge' as string]: isTopMatch ? 'rgb(200 255 61 / 0.35)' : 'var(--color-line-strong)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--color-line)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isTopMatch && (
              <span className="rounded-md bg-[var(--color-accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-on-accent)]">
                Best overlap
              </span>
            )}
            <h3 className="text-base font-semibold text-[var(--color-fg)] tracking-[-0.015em]">
              {match.otherTravellerName}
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
                duration={0.95}
                className="text-3xl font-semibold leading-none tracking-[-0.04em] tabular-nums"
                style={{ color: accentColor }}
              />
              <span className="font-mono text-xs text-[var(--color-muted)]">%</span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-faint)]">
              match score
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onConnect(match)}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition hover:brightness-105"
            >
              <UserPlus className="size-3.5" /> Connect
            </button>
            <button
              type="button"
              onClick={() => onBlock(match.otherUserId, match.otherTravellerName)}
              title="Block user"
              className="inline-flex items-center rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-2 text-[var(--color-faint)] hover:text-[var(--color-danger)]"
            >
              <Ban className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-line)] text-[var(--color-faint)] font-mono uppercase tracking-[0.06em]">
              <th className="py-1.5 pr-4 font-medium">Detail</th>
              <th className="py-1.5 pr-4 font-medium">Your journey</th>
              <th className="py-1.5 font-medium">{match.otherTravellerName}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            <tr>
              <td className="py-2 pr-4 text-[var(--color-faint)]">Origin</td>
              <td className="py-2 pr-4 font-medium text-[var(--color-fg)]">{userOrigin}</td>
              <td className="py-2 font-medium text-[var(--color-fg)]">{match.otherOrigin}</td>
            </tr>
            <tr>
              <td className="py-2 pr-4 text-[var(--color-faint)]">Destination</td>
              <td className="py-2 pr-4 font-medium text-[var(--color-fg)]">{userDestination}</td>
              <td className="py-2 font-medium text-[var(--color-fg)]">{match.otherDestination}</td>
            </tr>
            <tr>
              <td className="py-2 pr-4 text-[var(--color-faint)]">Primary overlap</td>
              <td colSpan={2} className="py-2 font-mono font-medium" style={{ color: accentColor }}>
                {primary
                  ? `${primary.from} → ${primary.to} (${primary.mode.toUpperCase()} · ${primary.overlapStart}–${primary.overlapEnd}, ${primary.estimatedMinutes}m)`
                  : 'Shared transfer hub'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {match.ruleBreakdown && match.ruleBreakdown.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--color-line)]">
          {match.ruleBreakdown.map((rule) => {
            const pct = Math.round((rule.score / Math.max(1, rule.maxScore)) * 100);
            return (
              <div key={rule.key}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--color-muted)] truncate">{rule.label}</span>
                  <span className="font-mono font-semibold text-[var(--color-fg)] tabular-nums">
                    {rule.score}/{rule.maxScore}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: accentColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3 space-y-1 text-xs text-[var(--color-muted)]">
        {match.sharedSegments.map((seg, i) => (
          <p key={`${seg.from}-${seg.to}-${i}`}>
            <span className="font-semibold text-[var(--color-fg)]">
              {seg.from} → {seg.to} ({seg.mode}):
            </span>{' '}
            {seg.reasons.join(' ')}
          </p>
        ))}
      </div>

      <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-[var(--color-faint)]">
        <Lock className="size-3 text-[var(--color-success)]" />
        Contact details stay locked until mutual acceptance.
      </p>
    </article>
  );
}

export function ContextualTransferPanel({ insights }: { insights: TransferInsight[] }) {
  if (insights.length === 0) return null;

  return (
    <div className="space-y-4">
      {insights.map((insight) => (
        <div
          key={`${insight.locationId}-${insight.arrivingMode}-${insight.departingMode}`}
          className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5"
          style={{ ['--depth-edge' as string]: 'rgb(255 202 92 / 0.28)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-line)]">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-[var(--color-accent-3)]" />
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[var(--color-accent-3)]">
                {insight.locationName} · {insight.layoverMinutes} minute transfer
              </p>
            </div>
            <span className="font-mono text-xs text-[var(--color-muted)]">
              {insight.arrivingMode} ({insight.arrivalTime}) → {insight.departingMode} ({insight.departureTime})
            </span>
          </div>

          <div className="mt-3 divide-y divide-[var(--color-line)]">
            {insight.recommendedTips.map((tip) => (
              <div key={tip.tipId} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                <div>
                  <p className="font-semibold text-[var(--color-fg)]">{tip.title}</p>
                  <p className="mt-0.5 text-[var(--color-muted)]">{tip.description}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[var(--color-faint)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3 text-[var(--color-accent-3)]" /> {tip.estimatedMinutesNeeded}m needed
                    </span>
                    <span className="capitalize">{tip.category}</span>
                    <span>By {tip.authorName}</span>
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 font-mono text-[11px] text-[var(--color-success)]">
                  <CheckCircle2 className="size-3.5" /> {tip.helpfulCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PrivacyGuaranteeNote() {
  return (
    <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-4 py-3 text-xs text-[var(--color-muted)]">
      <ShieldCheck className="size-4 shrink-0 text-[var(--color-success)] mt-0.5" />
      <p>
        Backend mutual-consent privacy lock: contact handles remain masked until both travellers accept the connection request.
      </p>
    </div>
  );
}
