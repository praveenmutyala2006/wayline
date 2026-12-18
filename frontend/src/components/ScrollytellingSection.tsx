import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type RuleId = 'route' | 'time' | 'mode' | 'transfer';

const RULES_DATA: {
  id: RuleId;
  label: string;
  pts: string;
  summary: string;
  highlightLegs: number[];
}[] = [
  {
    id: 'route',
    label: 'Route overlap',
    pts: '45 pts',
    summary: 'Shares HYD → COK (Flight) and COK → KYJ (Train) before splitting at Kayamkulam.',
    highlightLegs: [0, 1],
  },
  {
    id: 'time',
    label: 'Time fit',
    pts: '25 pts',
    summary: 'Same flight 6E-642 (08:00) and train 16305-ERS (12:00) within ±45m tolerance.',
    highlightLegs: [0, 1],
  },
  {
    id: 'mode',
    label: 'Same mode',
    pts: '15 pts',
    summary: 'Flight-to-flight and train-to-train matched separately — never merged across modes.',
    highlightLegs: [0, 1],
  },
  {
    id: 'transfer',
    label: 'Transfer hub',
    pts: '15 pts',
    summary: 'Both arrive at Kochi (COK) with a 125m window; Ernakulam tips filtered to fit.',
    highlightLegs: [1],
  },
];

export const ScrollytellingSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeRule, setActiveRule] = useState<RuleId>('route');

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.route-beam-path',
        { strokeDashoffset: 360 },
        {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: '.route-split-visual',
            start: 'top 85%',
            end: 'bottom 45%',
            scrub: 0.4,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const currentRule = RULES_DATA.find((r) => r.id === activeRule) ?? RULES_DATA[0];

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6"
    >
      <div className="mb-10 border-b border-[var(--color-border)] pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--color-text-muted)]">
          01 / Partial-overlap principle
        </p>
        <h2 className="mt-2 font-serif-display text-3xl font-medium text-[var(--color-text)] sm:text-4xl">
          Same corridor, different destinations, exact shared legs
        </h2>
        <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-[var(--color-text-muted)] sm:text-base">
          Wayline decomposes every trip into deterministic legs—never merging a flight
          and a train into one opaque score.
        </p>
      </div>

      {/* Scroll-Scrubbed Corridor + Interactive 4-Rule Explorer */}
      <div className="route-split-visual grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="border border-[var(--color-border)] bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-[var(--color-border)] pb-2.5 font-mono text-[11px] text-[var(--color-text-muted)]">
            <span>CORRIDOR DIAGRAM</span>
            <span>HYD → COK → KYJ</span>
          </div>
          <svg
            viewBox="0 0 640 210"
            className="w-full overflow-visible"
            role="img"
            aria-label="Diagram showing Traveller A and Traveller B sharing Hyderabad to Kochi by Flight and Kochi to Kayamkulam by Train before diverging"
          >
            <defs>
              <linearGradient id="primerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0550AE" />
                <stop offset="50%" stopColor="#1A7F37" />
                <stop offset="100%" stopColor="#1A7F37" />
              </linearGradient>
            </defs>

            <path
              d="M 40 105 L 240 105 L 430 105"
              fill="none"
              stroke="#D0D7DE"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              className="route-beam-path"
              d="M 40 105 L 240 105 L 430 105"
              fill="none"
              stroke="url(#primerGrad)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="360"
            />

            <path
              d="M 430 105 C 490 105, 510 55, 585 55"
              fill="none"
              stroke="#1F2328"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
            <path
              d="M 430 105 C 490 105, 510 155, 585 155"
              fill="none"
              stroke="#9A6700"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />

            <circle cx="40" cy="105" r="8" fill="#FFFFFF" stroke="#0550AE" strokeWidth="3" />
            <text x="40" y="138" textAnchor="middle" fill="#1F2328" fontSize="12" fontFamily="Geist Mono">
              HYD
            </text>

            <circle cx="240" cy="105" r="9" fill="#FFFFFF" stroke="#1A7F37" strokeWidth="3" />
            <text x="240" y="78" textAnchor="middle" fill="#59636E" fontSize="11" fontFamily="Geist Mono">
              Transfer hub
            </text>
            <text x="240" y="138" textAnchor="middle" fill="#1F2328" fontSize="12" fontFamily="Geist Mono">
              COK (Kochi)
            </text>

            <circle cx="430" cy="105" r="8" fill="#FFFFFF" stroke="#1A7F37" strokeWidth="3" />
            <text x="430" y="138" textAnchor="middle" fill="#1F2328" fontSize="12" fontFamily="Geist Mono">
              KYJ (Split)
            </text>

            <circle cx="585" cy="55" r="6" fill="#1F2328" />
            <text x="585" y="36" textAnchor="middle" fill="#1F2328" fontSize="11" fontFamily="Geist Mono">
              Amritapuri (A)
            </text>

            <circle cx="585" cy="155" r="6" fill="#9A6700" />
            <text x="585" y="180" textAnchor="middle" fill="#9A6700" fontSize="11" fontFamily="Geist Mono">
              Oachira (B)
            </text>
          </svg>

          <div className="mt-4 grid gap-2 border-t border-[var(--color-border)] pt-4 sm:grid-cols-3 font-mono text-[11px]">
            {[
              { idx: 0, label: 'Leg 1 · HYD → COK', sub: 'Flight 6E-642' },
              { idx: 1, label: 'Leg 2 · COK → KYJ', sub: 'Train 16305-ERS' },
              { idx: 2, label: 'Leg 3 · KYJ → Final', sub: 'Amritapuri / Oachira' },
            ].map((chip) => {
              const active = currentRule.highlightLegs.includes(chip.idx);
              return (
                <div
                  key={chip.idx}
                  className={`border px-3 py-2 transition-colors ${
                    active
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/[0.06] text-[var(--color-text)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]'
                  }`}
                >
                  <div className="font-semibold">{chip.label}</div>
                  <div>{chip.sub}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-muted)]">
            Inspect scoring rules (100-pt deterministic engine)
          </div>
          <div className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] bg-white">
            {RULES_DATA.map((r) => {
              const selected = r.id === activeRule;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRule(r.id)}
                  className={`flex w-full items-center justify-between px-4 py-3 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--color-text)] text-white'
                      : 'hover:bg-[var(--color-surface)]'
                  }`}
                >
                  <span className="text-sm font-medium">{r.label}</span>
                  <span
                    className={`font-mono text-xs ${
                      selected ? 'text-white' : 'text-[var(--color-accent)]'
                    }`}
                  >
                    {r.pts}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-l-4 border-[var(--color-accent)] border-y border-r border-y-[var(--color-border)] border-r-[var(--color-border)] bg-white p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-accent)]">
              {currentRule.label} · {currentRule.pts}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
              {currentRule.summary}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
