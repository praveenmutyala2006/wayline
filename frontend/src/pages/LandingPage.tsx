import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RouteCorridor3D } from '../components/RouteCorridor3D';
import { ScrollytellingSection } from '../components/ScrollytellingSection';
import {
  NumberCountUp,
  RotatingWord,
  ScrambleDecode,
} from '../components/TextAnimations';

const SAMPLE_SCOREBOARD = [
  {
    rank: '01',
    name: 'Ananya Nair',
    origin: 'Hyderabad',
    transfer: 'Kochi',
    destination: 'Oachira',
    sharedLegs: '2 of 3',
    gap: '0m',
    overlap: '265m',
    score: 85,
    reason: 'Shares Flight 6E-642 (HYD → COK) and Train 16305-ERS (COK → KYJ).',
  },
  {
    rank: '02',
    name: 'Rohan Menon',
    origin: 'Bengaluru',
    transfer: 'Kochi',
    destination: 'Kollam',
    sharedLegs: '1 of 3',
    gap: '10m',
    overlap: '150m',
    score: 70,
    reason: 'Boards the same onward train 16305-ERS at Kochi (COK → KYJ).',
  },
  {
    rank: '03',
    name: 'Meera Krishnan',
    origin: 'Hyderabad',
    transfer: 'Kochi',
    destination: 'Alappuzha',
    sharedLegs: '1 of 3',
    gap: '0m',
    overlap: '115m',
    score: 70,
    reason: 'Shares Flight 6E-642 (HYD → COK) with overlapping transfer window.',
  },
];

interface LandingPageProps {
  motionPaused: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({ motionPaused }) => {
  return (
    <div>
      {/* Clean Daylight Architectural Hero */}
      <section className="border-b border-[var(--color-border)] bg-[var(--color-surface)] py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="mb-4 flex items-center gap-3 font-mono text-xs text-[var(--color-text-muted)]">
              <span className="border-l-2 border-[var(--color-accent)] pl-2.5 font-semibold text-[var(--color-accent)]">
                <ScrambleDecode text="HYD → COK → KYJ" />
              </span>
              <span>Multi-modal leg coordination</span>
            </div>

            <h1 className="font-serif-display text-4xl font-medium leading-[1.08] text-[var(--color-text)] sm:text-5xl">
              You don&apos;t have to go to the same place to travel together
            </h1>

            <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-[var(--color-text-muted)]">
              Discover people sharing your{' '}
              <RotatingWord
                words={['same flight', 'same train', 'same auto', 'same layover']}
                className="font-semibold text-[var(--color-accent)] underline decoration-[var(--color-accent)]/40 underline-offset-4"
              />{' '}
              across Indian multi-leg trips, paired with time-filtered transfer-point
              knowledge.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/plan"
                className="inline-flex items-center gap-2 rounded bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)]"
              >
                Plan multi-leg journey
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/hubs"
                className="rounded border border-[var(--color-border)] bg-white px-5 py-2.5 text-sm font-medium text-[var(--color-text)] hover:border-[var(--color-border-strong)]"
              >
                Explore transfer hubs
              </Link>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-[var(--color-border)] pt-6 font-mono">
              <div>
                <dt className="text-[11px] text-[var(--color-text-muted)]">Rail overlap</dt>
                <dd className="mt-0.5 text-xl font-semibold text-[var(--color-text)]">
                  <NumberCountUp target={150} suffix="m" />
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--color-text-muted)]">Layover filter</dt>
                <dd className="mt-0.5 text-xl font-semibold text-[var(--color-success)]">
                  <NumberCountUp target={45} suffix="m" />
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--color-text-muted)]">Rule engine</dt>
                <dd className="mt-0.5 text-xl font-semibold text-[var(--color-accent)]">
                  100%
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <RouteCorridor3D paused={motionPaused} />
          </div>
        </div>
      </section>

      {/* Scroll-Driven Corridor + Interactive Rule Explorer */}
      <ScrollytellingSection />

      {/* Structured Ranked Comparison Table (Primer / Carbon style — no card stack) */}
      <section className="mx-auto max-w-6xl border-t border-[var(--color-border)] px-4 py-16 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
              02 / Ranked match ledger
            </p>
            <h2 className="mt-2 font-serif-display text-3xl font-medium text-[var(--color-text)]">
              Deterministic comparison across travellers
            </h2>
          </div>
          <span className="font-mono text-xs text-[var(--color-text-muted)]">
            Same trip in · Same order &amp; reasons out
          </span>
        </div>

        <div className="overflow-x-auto border border-[var(--color-border)] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)] font-mono text-xs text-[var(--color-text-muted)]">
                <th className="px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Traveller</th>
                <th className="px-4 py-3 font-medium">Origin → Transfer → Dest</th>
                <th className="px-4 py-3 font-medium">Shared legs</th>
                <th className="px-4 py-3 font-medium">Overlap</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Why matched</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {SAMPLE_SCOREBOARD.map((row) => (
                <tr key={row.rank} className="hover:bg-[var(--color-surface)]">
                  <td className="px-4 py-3.5 font-mono text-xs text-[var(--color-text-muted)]">
                    {row.rank}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[var(--color-text)]">
                    {row.name}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[var(--color-text)]">
                    {row.origin} → {row.transfer} → {row.destination}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[var(--color-text)]">
                    {row.sharedLegs}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-[var(--color-text)]">
                    {row.overlap}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[var(--color-success)]">
                    {row.score}%
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[var(--color-text-muted)]">
                    {row.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Privacy & FAQ Index */}
      <section className="mx-auto max-w-6xl border-t border-[var(--color-border)] px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
              03 / Privacy &amp; FAQ
            </p>
            <h2 className="mt-2 font-serif-display text-3xl font-medium text-[var(--color-text)]">
              Built for introductions, not surveillance
            </h2>
          </div>

          <div className="divide-y divide-[var(--color-border)]">
            <div className="pb-5">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Why compare legs instead of final destinations?
              </h3>
              <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-[var(--color-text-muted)]">
                Someone going to Amritapuri and someone going to Oachira share the same
                Hyderabad–Kochi flight and Kochi–Kayamkulam train. Leg-level matching
                finds those real overlaps.
              </p>
            </div>
            <div className="pt-5">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                When are contact handles revealed?
              </h3>
              <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-[var(--color-text-muted)]">
                Only after both travellers mutually accept a connection request. Disconnecting
                or blocking immediately revokes access.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
