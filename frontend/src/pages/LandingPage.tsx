import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { MagnetButton, SplitText } from '../components/ReactBits';
import { RouteCorridor3D } from '../components/RouteCorridor3D';
import { ScrollytellingSection } from '../components/ScrollytellingSection';
import {
  NumberCountUp,
  RotatingWord,
  ScrambleDecode,
} from '../components/TextAnimations';

interface LandingPageProps {
  motionPaused: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({ motionPaused }) => {
  return (
    <div>
      {/* Deep Atlas Indigo Hero Band */}
      <section className="atlas-grid-bg border-b border-[#0F172A] bg-[#162032] py-16 text-white sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.06fr_0.94fr]">
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-xs text-slate-300">
              <span className="border-l-2 border-emerald-400 pl-2.5 font-medium text-emerald-300">
                <ScrambleDecode text="HYD → COK → KYJ" />
              </span>
              <span className="text-slate-400">· Deterministic leg matching</span>
            </div>

            <h1 className="font-serif-display text-4xl font-medium leading-[1.06] text-white sm:text-6xl">
              <SplitText text="You don't have to go to the same place to travel together" />
            </h1>

            <p className="mt-6 max-w-[52ch] text-base leading-relaxed text-slate-300">
              Find travellers sharing your{' '}
              <RotatingWord
                words={['same flight', 'same train', 'same auto', 'same layover']}
                className="font-semibold text-emerald-300 underline decoration-emerald-400/50 underline-offset-4"
              />{' '}
              across multi-modal Indian routes, with time-filtered tips at every transfer
              station.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/plan">
                <MagnetButton
                  type="button"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D6E52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b5c45]"
                >
                  Plan multi-leg journey
                  <ArrowRight className="h-4 w-4" />
                </MagnetButton>
              </Link>

              <Link
                to="/hubs"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-white hover:bg-white/10"
              >
                Explore transfer hubs
                <ArrowUpRight className="h-4 w-4 text-slate-300" />
              </Link>
            </div>

            <div className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6 font-mono">
              <div>
                <div className="text-xl font-semibold text-white">
                  <NumberCountUp target={150} suffix="m" />
                </div>
                <div className="mt-0.5 text-xs text-slate-400">Rail overlap</div>
              </div>
              <div>
                <div className="text-xl font-semibold text-emerald-300">
                  <NumberCountUp target={45} suffix="m" />
                </div>
                <div className="mt-0.5 text-xs text-slate-400">Layover filter</div>
              </div>
              <div>
                <div className="text-xl font-semibold text-amber-300">100%</div>
                <div className="mt-0.5 text-xs text-slate-400">Explainable</div>
              </div>
            </div>
          </div>

          <div>
            <RouteCorridor3D paused={motionPaused} />
          </div>
        </div>
      </section>

      {/* Scroll-Driven Partial-Overlap Story */}
      <ScrollytellingSection />

      {/* Editorial Privacy & FAQ Index (Hairline-separated, no repetitive cards) */}
      <section className="mx-auto max-w-6xl border-t border-[#DDE3EC] px-4 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#526075]">
              03 / Privacy &amp; FAQ
            </p>
            <h2 className="mt-3 font-serif-display text-3xl font-medium text-[#162032]">
              Built for introductions, not surveillance
            </h2>
          </div>

          <div className="divide-y divide-[#DDE3EC] border-t border-[#DDE3EC] lg:border-t-0">
            <div className="py-5 first:pt-0">
              <h3 className="text-sm font-semibold text-[#162032]">
                Why not match by final destination?
              </h3>
              <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-[#526075]">
                Someone going to Amritapuri and someone going to Oachira share the same
                Hyderabad–Kochi flight and Kochi–Kayamkulam train. Leg-level matching
                finds those real overlaps.
              </p>
            </div>

            <div className="py-5">
              <h3 className="text-sm font-semibold text-[#162032]">
                Are phone numbers or live GPS shared?
              </h3>
              <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-[#526075]">
                No. Wayline requires 18+ confirmation, hides contact details, runs no
                session replay, and only enables a connection after mutual acceptance.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
