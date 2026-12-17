import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MarkerHighlight, SplitHalves } from './TextAnimations';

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
      gsap.from('.editorial-col', {
        y: 18,
        opacity: 0,
        duration: 0.45,
        stagger: 0.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '.editorial-strip',
          start: 'top 84%',
          once: true,
        },
      });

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
      className="mx-auto max-w-6xl px-4 py-20 sm:px-6"
    >
      {/* Editorial Header */}
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6 border-b border-[#DDE3EC] pb-8">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#526075]">
            01 / Partial-overlap principle
          </p>
          <h2 className="mt-3 font-serif-display text-3xl font-medium leading-[1.12] text-[#162032] sm:text-4xl">
            Same corridor, different destinations,{' '}
            <MarkerHighlight>exact shared legs</MarkerHighlight>
          </h2>
          <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-[#526075] sm:text-base">
            Destination-only apps miss travellers who diverge at Kayamkulam. Wayline
            decomposes every trip into deterministic legs—never merging a flight and a
            train into one fuzzy score.
          </p>
        </div>

        <SplitHalves
          topText="SHARED"
          revealText="DIVERGING AT KYJ"
          className="border-l-2 border-[#0D6E52] bg-white px-5"
        />
      </div>

      {/* Scroll-Scrubbed SVG Corridor + Interactive 4-Rule Explorer */}
      <div className="route-split-visual mb-14 grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="border border-[#DDE3EC] bg-white p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between border-b border-[#DDE3EC] pb-3 font-mono text-[11px] text-[#526075]">
            <span>SCROLL-SCRUBBED CORRIDOR</span>
            <span>HYD → COK → KYJ</span>
          </div>
          <svg
            viewBox="0 0 640 220"
            className="w-full overflow-visible"
            role="img"
            aria-label="Diagram showing Traveller A and Traveller B sharing Hyderabad to Kochi by Flight and Kochi to Kayamkulam by Train before diverging"
          >
            <defs>
              <linearGradient id="atlasGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1D4ED8" />
                <stop offset="50%" stopColor="#0D6E52" />
                <stop offset="100%" stopColor="#0D6E52" />
              </linearGradient>
            </defs>

            <path
              d="M 40 110 L 240 110 L 430 110"
              fill="none"
              stroke="#DDE3EC"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              className="route-beam-path"
              d="M 40 110 L 240 110 L 430 110"
              fill="none"
              stroke="url(#atlasGrad)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="360"
            />

            <path
              d="M 430 110 C 490 110, 510 55, 585 55"
              fill="none"
              stroke="#162032"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
            <path
              d="M 430 110 C 490 110, 510 165, 585 165"
              fill="none"
              stroke="#D97706"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />

            <circle cx="40" cy="110" r="8" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="3" />
            <text x="40" y="144" textAnchor="middle" fill="#162032" fontSize="12" fontFamily="Geist Mono">
              HYD
            </text>

            <circle cx="240" cy="110" r="9" fill="#FFFFFF" stroke="#0D6E52" strokeWidth="3" />
            <text x="240" y="84" textAnchor="middle" fill="#526075" fontSize="11" fontFamily="Geist Mono">
              Transfer hub
            </text>
            <text x="240" y="144" textAnchor="middle" fill="#162032" fontSize="12" fontFamily="Geist Mono">
              COK (Kochi)
            </text>

            <circle cx="430" cy="110" r="8" fill="#FFFFFF" stroke="#0D6E52" strokeWidth="3" />
            <text x="430" y="144" textAnchor="middle" fill="#162032" fontSize="12" fontFamily="Geist Mono">
              KYJ (Split)
            </text>

            <circle cx="585" cy="55" r="6" fill="#162032" />
            <text x="585" y="36" textAnchor="middle" fill="#162032" fontSize="11" fontFamily="Geist Mono">
              Amritapuri (A)
            </text>

            <circle cx="585" cy="165" r="6" fill="#D97706" />
            <text x="585" y="190" textAnchor="middle" fill="#B45309" fontSize="11" fontFamily="Geist Mono">
              Oachira (B)
            </text>
          </svg>

          {/* Leg Chips highlighted by selected rule */}
          <div className="mt-5 grid gap-2 border-t border-[#DDE3EC] pt-4 sm:grid-cols-3 font-mono text-[11px]">
            {[
              { idx: 0, label: 'Leg 1 · HYD → COK', sub: 'Flight 6E-642' },
              { idx: 1, label: 'Leg 2 · COK → KYJ', sub: 'Train 16305-ERS' },
              { idx: 2, label: 'Leg 3 · KYJ → Final', sub: 'Amritapuri / Oachira' },
            ].map((chip) => {
              const active = currentRule.highlightLegs.includes(chip.idx);
              return (
                <div
                  key={chip.idx}
                  className={`rounded-lg border px-3 py-2 transition-colors ${
                    active
                      ? 'border-[#0D6E52] bg-[#0D6E52]/[0.07] text-[#162032]'
                      : 'border-[#DDE3EC] bg-[#F4F6F9] text-[#526075]'
                  }`}
                >
                  <div className="font-semibold">{chip.label}</div>
                  <div>{chip.sub}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive 4-Rule Breakdown Explorer */}
        <div className="space-y-3">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#526075]">
            Click a rule to inspect legs (100-pt deterministic engine)
          </div>
          <div className="divide-y divide-[#DDE3EC] border border-[#DDE3EC] bg-white">
            {RULES_DATA.map((r) => {
              const selected = r.id === activeRule;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRule(r.id)}
                  className={`flex w-full items-center justify-between px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-[#162032] text-white' : 'hover:bg-[#F4F6F9]'
                  }`}
                >
                  <span className="text-sm font-medium">{r.label}</span>
                  <span
                    className={`font-mono text-xs ${
                      selected ? 'text-emerald-300' : 'text-[#0D6E52]'
                    }`}
                  >
                    {r.pts}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-l-2 border-[#0D6E52] bg-white py-3 pl-4 pr-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#0D6E52]">
              {currentRule.label} · {currentRule.pts}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#526075]">
              {currentRule.summary}
            </p>
          </div>
        </div>
      </div>

      {/* Editorial 3-Column Strip */}
      <div className="editorial-strip grid border-y border-[#DDE3EC] md:grid-cols-3 md:divide-x md:divide-[#DDE3EC]">
        <div className="editorial-col py-6 md:pr-8">
          <span className="font-mono text-[11px] text-[#526075]">01 · Mode separation</span>
          <h3 className="mt-2 font-display text-base font-semibold text-[#162032]">
            Multi-modal leg registry
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#526075]">
            Flights, trains, buses, and shared autos stay separated by mode. You only
            match on legs that overlap in the same direction.
          </p>
        </div>

        <div className="editorial-col border-t border-[#DDE3EC] py-6 md:border-t-0 md:px-8">
          <span className="font-mono text-[11px] text-[#526075]">02 · Layover context</span>
          <h3 className="mt-2 font-display text-base font-semibold text-[#162032]">
            45-minute transfer radar
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#526075]">
            Waiting at Ernakulam Junction? Filter community tips by station, category,
            and how many minutes you actually have before departure.
          </p>
        </div>

        <div className="editorial-col border-t border-[#DDE3EC] py-6 md:border-t-0 md:pl-8">
          <span className="font-mono text-[11px] text-[#526075]">03 · Consent first</span>
          <h3 className="mt-2 font-display text-base font-semibold text-[#162032]">
            Mutual consent &amp; privacy
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#526075]">
            No public GPS tracking and no exposed phone numbers. A match is only an
            introduction until both travellers accept.
          </p>
        </div>
      </div>
    </section>
  );
};
