import React from 'react';
import { Clock, Send, ShieldAlert } from 'lucide-react';
import type { JourneyLeg, MatchResult } from '../types/wayline';
import type { TransferInsight } from '../services/api';

/**
 * Specialized representation 1: Vertical numbered Journey Timeline
 * (replaces stacked leg cards).
 */
export const JourneyTimeline: React.FC<{ legs: JourneyLeg[] }> = ({ legs }) => {
  if (legs.length === 0) return null;

  return (
    <ol className="relative ml-3 border-l border-[var(--color-border)] pl-6 space-y-5">
      {legs.map((leg, idx) => (
        <li key={leg.legId} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[31px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white font-mono text-[10px] font-semibold text-[var(--color-text)]"
          >
            {idx + 1}
          </span>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--color-text)]">
              {leg.from} → {leg.to}
            </span>
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              {leg.departureTime}–{leg.arrivalTime}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs text-[var(--color-text-muted)]">
            {leg.mode.toUpperCase()}
            {leg.serviceId ? ` · ${leg.serviceId}` : ''}
          </p>
        </li>
      ))}
    </ol>
  );
};

/**
 * Specialized representation 2: Structured Companion Comparison Table
 * (Detail | Your Journey | Other Traveller) + Rule Breakdown.
 */
export const CompanionComparisonTable: React.FC<{
  userOrigin: string;
  userDestination: string;
  match: MatchResult;
  onConnect: (match: MatchResult) => void;
  onBlock: (userId: string, name: string) => void;
}> = ({ userOrigin, userDestination, match, onConnect, onBlock }) => {
  const primary = match.sharedSegments[0];

  return (
    <article className="border border-[var(--color-border)] bg-white">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              {match.otherTravellerName}
            </h3>
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              · {match.otherTravellerTag}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {typeof match.matchScore === 'number' && (
            <span className="border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-success)]">
              {match.matchScore}% match
            </span>
          )}
          <button
            type="button"
            onClick={() => onConnect(match)}
            className="inline-flex items-center gap-1.5 rounded bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)]"
          >
            <Send className="h-3.5 w-3.5" />
            Connect
          </button>
          <button
            type="button"
            onClick={() => onBlock(match.otherUserId, match.otherTravellerName)}
            title="Block & report user"
            aria-label={`Block and report ${match.otherTravellerName}`}
            className="inline-flex items-center rounded border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs text-[var(--color-text-muted)] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)]"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Side-by-side Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
              <th className="px-4 py-2 font-mono font-medium">Detail</th>
              <th className="px-4 py-2 font-mono font-medium">Your journey</th>
              <th className="px-4 py-2 font-mono font-medium">{match.otherTravellerName}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            <tr>
              <td className="px-4 py-2 font-medium text-[var(--color-text-muted)]">Origin</td>
              <td className="px-4 py-2 text-[var(--color-text)]">{userOrigin}</td>
              <td className="px-4 py-2 text-[var(--color-text)]">{match.otherOrigin}</td>
            </tr>
            <tr>
              <td className="px-4 py-2 font-medium text-[var(--color-text-muted)]">Destination</td>
              <td className="px-4 py-2 text-[var(--color-text)]">{userDestination}</td>
              <td className="px-4 py-2 text-[var(--color-text)]">{match.otherDestination}</td>
            </tr>
            {primary && (
              <tr>
                <td className="px-4 py-2 font-medium text-[var(--color-text-muted)]">Primary overlap</td>
                <td colSpan={2} className="px-4 py-2 font-mono font-semibold text-[var(--color-success)]">
                  {primary.from} → {primary.to} ({primary.mode.toUpperCase()} · {primary.overlapStart}–{primary.overlapEnd}, {primary.estimatedMinutes}m)
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Rule Breakdown & Reasons */}
      <div className="border-t border-[var(--color-border)] px-4 py-3 space-y-3">
        {match.ruleBreakdown && match.ruleBreakdown.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {match.ruleBreakdown.map((rule) => {
              const pct = Math.min(100, Math.round((rule.score / rule.maxScore) * 100));
              return (
                <div key={rule.key} className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-medium text-[var(--color-text)]">{rule.label}</span>
                    <span className="text-[var(--color-text-muted)]">
                      {rule.score}/{rule.maxScore}
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden bg-[var(--color-border)]">
                    <div
                      className="h-full origin-left bg-[var(--color-accent)] transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {match.sharedSegments.map((seg, i) => (
          <div key={i} className="text-xs text-[var(--color-text-muted)]">
            <span className="font-mono font-semibold text-[var(--color-text)]">
              {seg.from} → {seg.to} ({seg.mode}):
            </span>{' '}
            {seg.reasons.join(' ')}
          </div>
        ))}
      </div>
    </article>
  );
};

/**
 * Specialized representation 3: Contextual Transfer Information Panel
 * ("KOCHI · 125 MINUTE TRANSFER").
 */
export const ContextualTransferPanel: React.FC<{ insight: TransferInsight }> = ({
  insight,
}) => (
  <div className="border-l-4 border-[var(--color-warning)] border-y border-r border-y-[var(--color-border)] border-r-[var(--color-border)] bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2.5">
      <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-warning)]">
        <Clock className="h-3.5 w-3.5" />
        {insight.locationName} · {insight.layoverMinutes} minute transfer
      </div>
      <span className="font-mono text-xs text-[var(--color-text-muted)]">
        {insight.arrivingMode} ({insight.arrivalTime}) → {insight.departingMode} ({insight.departureTime})
      </span>
    </div>

    {insight.recommendedTips.length > 0 ? (
      <ul className="divide-y divide-[var(--color-border)] mt-1">
        {insight.recommendedTips.map((t) => (
          <li key={t.tipId} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-xs">
            <div>
              <span className="font-semibold text-[var(--color-text)]">{t.title}</span>{' '}
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                [{t.category}]
              </span>
              <p className="mt-0.5 text-[var(--color-text-muted)]">{t.description}</p>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-[var(--color-text-muted)]">
              ~{t.estimatedMinutesNeeded}m · {t.lastObservedAt}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="mt-2.5 text-xs text-[var(--color-text-muted)]">
        Tight {insight.layoverMinutes}-minute transfer — proceed directly to your next platform.
      </p>
    )}
  </div>
);
