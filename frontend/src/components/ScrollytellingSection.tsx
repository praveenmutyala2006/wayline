import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Plane, Train } from 'lucide-react';
import { MarkerHighlight, SplitHalves } from './TextAnimations';

gsap.registerPlugin(ScrollTrigger);

export const ScrollytellingSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);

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
        { strokeDashoffset: 320 },
        {
          strokeDashoffset: 0,
          duration: 1.1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.route-split-visual',
            start: 'top 82%',
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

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

      {/* Visual Route Split — Asymmetric Panel */}
      <div className="route-split-visual mb-14 grid items-center gap-10 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="border border-[#DDE3EC] bg-white p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between border-b border-[#DDE3EC] pb-3 font-mono text-[11px] text-[#526075]">
            <span>TIMETABLE CORRIDOR DIAGRAM</span>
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
              strokeDasharray="320"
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
        </div>

        {/* Timetable Metadata + Layover Callout (no generic rounded card) */}
        <div className="space-y-6">
          <div className="border-l-2 border-[#0D6E52] pl-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#0D6E52]">
              <span>Deterministic match</span>
              <span>Explainable</span>
            </div>
            <div className="mt-3 space-y-2.5 text-sm text-[#526075]">
              <div className="flex items-center gap-2.5">
                <Plane className="h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.5} />
                <span>
                  <strong className="font-medium text-[#162032]">Leg 1:</strong> HYD → COK (
                  <code className="font-mono text-xs text-[#1D4ED8]">6E-642</code>)
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Train className="h-4 w-4 shrink-0 text-[#0D6E52]" strokeWidth={1.5} />
                <span>
                  <strong className="font-medium text-[#162032]">Leg 2:</strong> COK → KYJ (
                  <code className="font-mono text-xs text-[#0D6E52]">16305-ERS</code>)
                </span>
              </div>
            </div>
          </div>

          <div className="border-l-2 border-[#D97706] bg-white/80 py-3 pl-5 pr-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#B45309]">
              02 / Transfer callout
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-serif-display text-2xl font-medium text-[#162032]">
                45 min
              </span>
              <span className="font-mono text-xs text-[#526075]">
                Ernakulam Junction
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#526075]">
              Community travel notes filtered by exact station, walking time, and
              observed date.
            </p>
          </div>
        </div>
      </div>

      {/* Editorial 3-Column Strip with Hairline Dividers (No repetitive rounded cards) */}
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
