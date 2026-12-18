import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldCheck, MapPin, Clock, ArrowLeft } from 'lucide-react';
import { waylineApi } from '../services/api';

export function SafetySharePage() {
  const { shareId } = useParams<{ shareId: string }>();
  const [data, setData] = useState<{
    shareId: string;
    journeyId: string;
    hubSummary: string;
    expiresAt: string;
    createdAt: string;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shareId) return;
    waylineApi
      .getSafetyShare(shareId)
      .then((res) => setData(res))
      .catch(() => setError('Safety share link not found or expired.'));
  }, [shareId]);

  return (
    <div className="mx-auto max-w-[760px] px-6 py-12 space-y-6">
      <Link
        to="/plan"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)]"
      >
        <ArrowLeft className="size-3.5" /> Back to Planner
      </Link>

      <div className="depth relative rounded-[18px] bg-[var(--color-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[var(--color-success)]">
          <ShieldCheck className="size-5" />
          <p className="font-mono text-xs uppercase tracking-[0.08em] font-semibold">
            Friends & Family Safety Corridor
          </p>
        </div>

        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--color-fg)]">
          Live Transit Checkpoints (Read-Only)
        </h1>

        {error ? (
          <p className="text-sm text-[var(--color-danger)]">{error}</p>
        ) : !data ? (
          <p className="text-sm text-[var(--color-muted)]">Loading corridor status...</p>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[12px] bg-[var(--color-surface-2)] p-4 border border-[var(--color-line-strong)]">
              <p className="font-mono text-[11px] uppercase text-[var(--color-faint)]">Shared Corridor</p>
              <p className="mt-1 flex items-center gap-2 text-base font-semibold text-[var(--color-accent)]">
                <MapPin className="size-4 shrink-0" />
                {data.hubSummary}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 font-mono text-xs">
              <div className="rounded-[12px] bg-[var(--color-surface-2)] p-3.5">
                <span className="text-[var(--color-faint)] block">Share ID</span>
                <span className="text-[var(--color-fg)] mt-1 block">{data.shareId}</span>
              </div>
              <div className="rounded-[12px] bg-[var(--color-surface-2)] p-3.5">
                <span className="text-[var(--color-faint)] flex items-center gap-1">
                  <Clock className="size-3 text-[var(--color-accent-3)]" /> Expires
                </span>
                <span className="text-[var(--color-fg)] mt-1 block">{data.expiresAt.slice(0, 16).replace('T', ' ')} UTC</span>
              </div>
            </div>

            <p className="text-xs text-[var(--color-muted)]">
              Privacy protection: This link shows only transit hub checkpoints for trusted friends & family. Personal contact handles and companion identities remain masked.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
