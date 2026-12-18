import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import NetImport from 'vanta/dist/vanta.net.min';
import { RouteCorridor3D } from '../components/RouteCorridor3D';
import { ScrollytellingSection } from '../components/ScrollytellingSection';
import { GlobePinpoint } from '../components/GlobePinpoint';
import CountUp from '../components/motion/CountUp';
import SplitText from '../components/motion/SplitText';
import { gsap, prefersReduced, useGSAP } from '../lib/gsap';

type NetFn = (options: Record<string, unknown>) => { destroy?: () => void } | undefined;
const Net = ((NetImport as { default?: NetFn } | undefined)?.default ?? NetImport) as NetFn;

const WINTER_TRIPS = [
  {
    key: 'a',
    name: 'Trip A · Aarav (You)',
    color: 'var(--color-accent)',
    legs: [
      { from: 'Hyderabad', to: 'Kochi', mode: 'Flight · 6E-642', time: '08:00–09:55' },
      { from: 'Kochi', to: 'Kayamkulam', mode: 'Train · 16305-ERS', time: '12:00–14:30' },
      { from: 'Kayamkulam', to: 'Amritapuri', mode: 'Auto · Final leg', time: '14:45–15:15' },
    ],
  },
  {
    key: 'b',
    name: 'Trip B · Ananya',
    color: 'var(--color-accent-2)',
    legs: [
      { from: 'Hyderabad', to: 'Kochi', mode: 'Flight · 6E-642', time: '08:15–10:10' },
      { from: 'Kochi', to: 'Kayamkulam', mode: 'Train · 16305-ERS', time: '12:00–14:30' },
      { from: 'Kayamkulam', to: 'Oachira', mode: 'Bus · Final leg', time: '14:50–15:20' },
    ],
  },
];

const SCOREBOARD = [
  {
    rank: '01',
    best: true,
    name: 'Ananya Nair',
    route: 'Hyderabad → Kochi → Kayamkulam → Oachira',
    score: 85,
    legs: '2 of 3',
    gap: '15 min',
    overlap: 'Flight + Train',
    reason: 'Same flight 6E-642 & train 16305-ERS; 15m departure window.',
  },
  {
    rank: '02',
    best: false,
    name: 'Rohan Menon',
    route: 'Hyderabad → Kochi → Kayamkulam → Kollam',
    score: 70,
    legs: '1 of 3',
    gap: '20 min',
    overlap: 'Train 16305-ERS',
    reason: 'Shares Kochi → Kayamkulam rail corridor with compatible transfer.',
  },
  {
    rank: '03',
    best: false,
    name: 'Meera Krishnan',
    route: 'Bengaluru → Kochi → Kayamkulam → Amritapuri',
    score: 62,
    legs: '1 of 3',
    gap: '35 min',
    overlap: 'Kayamkulam → Amritapuri',
    reason: 'Arrives Kochi from Bengaluru; shares onward rail & auto split.',
  },
];

const TAGLINE_LINES = ['Two trips home.', 'One shared corridor.'];

export function LandingPage({ scenePaused = false }: { scenePaused?: boolean }) {
  const problemRef = useRef<HTMLElement>(null);
  const taglineRef = useRef<HTMLElement>(null);
  const netRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.from('.gap-leg', {
        opacity: 0,
        y: 20,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: problemRef.current,
          start: 'top 68%',
          end: 'bottom 85%',
          scrub: 0.5,
        },
      });
    },
    { scope: problemRef }
  );

  // Word-by-word reading-line illumination
  useEffect(() => {
    const el = taglineRef.current;
    if (!el) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>('.tagline-word'));
    if (prefersReduced()) {
      words.forEach((w) => {
        w.dataset.on = 'true';
      });
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const readingLine = window.innerHeight * 0.68;
      words.forEach((w) => {
        w.dataset.on = w.getBoundingClientRect().top < readingLine ? 'true' : 'false';
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Lazy Vanta.js Net behind bottom CTA
  useEffect(() => {
    const host = netRef.current;
    if (prefersReduced() || !host) return;
    let effect: { destroy?: () => void } | undefined;
    const start = () => {
      if (effect) return;
      try {
        effect = Net({
          el: host,
          THREE,
          mouseControls: false,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          scale: 1,
          scaleMobile: 1,
          backgroundColor: 0x0b0f14,
          color: 0xf5b731,
          points: 7,
          maxDistance: 22,
          spacing: 17,
          showDots: true,
        });
      } catch {
        // Fallback flat background
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          start();
          observer.disconnect();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(host);
    return () => {
      observer.disconnect();
      effect?.destroy?.();
    };
  }, []);

  return (
    <div className="bg-[var(--color-bg)]">
      {/* 1. HERO */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-20 lg:pb-24">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div className="relative mx-auto grid max-w-[1180px] items-center gap-12 px-6 lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-14">
          <div>
            <p className="flex items-center gap-2.5 text-sm font-medium text-[var(--color-muted)]">
              <span aria-hidden className="size-2 rounded-full bg-[var(--color-accent)]" />
              Multi-modal travel, leg by leg
            </p>

            <h1 className="mt-5 text-balance text-[42px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[58px] lg:text-[68px]">
              <span className="block pb-2 -mb-2">
                <SplitText
                  text="Find the part"
                  tag="span"
                  trigger="load"
                  splitType="chars"
                  effect="rise"
                  delay={16}
                  duration={0.7}
                  textAlign="left"
                  className="text-[var(--color-fg)]"
                />
              </span>
              <span className="block pb-2 -mb-2 text-[var(--color-accent)]">
                <SplitText
                  text="of the trip you share."
                  tag="span"
                  trigger="load"
                  splitType="chars"
                  effect="rise"
                  delay={10}
                  duration={0.7}
                  textAlign="left"
                  className="text-[var(--color-accent)]"
                />
              </span>
            </h1>

            <p className="mt-6 max-w-[540px] text-pretty text-[17px] leading-relaxed text-[var(--color-muted)] sm:text-[18px]">
              Wayline compares multi-leg journeys leg by leg. It finds the corridor you share, scores it with four deterministic rules, and unlocks transfer-point tips.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/plan"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-5 py-3 text-sm font-semibold text-[var(--color-on-accent)] transition hover:brightness-105"
              >
                Open live planner <ArrowRight className="size-4" />
              </Link>
              <a
                href="#scoring"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-5 py-3 text-sm font-medium text-[var(--color-fg)] transition hover:bg-[var(--color-surface-2)]"
              >
                See how scoring works <ArrowDown className="size-4" />
              </a>
            </div>

            <p className="mt-4 font-mono text-xs text-[var(--color-faint)]">
              No generative AI guesswork · Same input, same deterministic match.
            </p>
          </div>

          <div className="relative">
            <div className="depth relative overflow-hidden rounded-[16px] bg-[var(--color-surface)]">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--color-line)] px-5 py-3.5">
                <p className="text-sm font-medium text-[var(--color-fg)]">Overlap preview</p>
                <p className="font-mono text-xs text-[var(--color-faint)]">Engine v1.0</p>
              </div>

              <RouteCorridor3D paused={scenePaused} />

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-line)] px-5 py-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--color-faint)]">Best match</p>
                  <p className="mt-0.5 truncate text-lg font-semibold tracking-[-0.02em] text-[var(--color-fg)]">
                    Ananya Nair
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[var(--color-muted)]">
                    2 of 3 legs shared · Flight 6E-642 + Train 16305
                  </p>
                </div>
                <div className="flex items-baseline gap-1">
                  <CountUp
                    to={85}
                    trigger="load"
                    duration={1.1}
                    className="text-5xl font-semibold leading-none tracking-[-0.04em] text-[var(--color-accent)] tabular-nums"
                  />
                  <span className="font-mono text-sm text-[var(--color-muted)]">%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THE WINTER GAP */}
      <section ref={problemRef} className="relative border-t border-[var(--color-line)] py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1180px] gap-12 px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-sm font-medium text-[var(--color-accent)]">The gap</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
              <SplitText
                text="Someone is going part of your way."
                tag="span"
                trigger="view"
                splitType="words"
                effect="rise"
                delay={22}
                duration={0.7}
                textAlign="left"
                className="text-[var(--color-fg)]"
              />
            </h2>
            <p className="mt-5 max-w-md text-pretty text-base leading-relaxed text-[var(--color-muted)]">
              Most travel apps only match identical final destinations, so shared flights, trains, and layovers stay invisible. Wayline starts with the legs you have in common.
            </p>

            <dl className="mt-8 border-y border-[var(--color-line)]">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] py-3.5">
                <dt className="text-sm text-[var(--color-muted)]">trips on the same corridor</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  <CountUp to={2} duration={0.9} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] py-3.5">
                <dt className="text-sm text-[var(--color-muted)]">legs compared</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  <CountUp to={6} duration={1.0} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-[var(--color-muted)]">legs that match</dt>
                <dd className="text-2xl font-semibold text-[var(--color-accent)] tabular-nums">
                  <CountUp to={2} duration={1.1} />
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-4">
            {WINTER_TRIPS.map((trip) => (
              <article key={trip.key} className="depth relative rounded-[18px] bg-[var(--color-surface)] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: trip.color }} />
                    <h3 className="text-base font-semibold text-[var(--color-fg)]">{trip.name}</h3>
                  </div>
                  <span className="font-mono text-xs text-[var(--color-muted)]">{trip.legs.length} legs</span>
                </div>

                <ol className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {trip.legs.map((leg, i) => (
                    <li key={`${trip.key}-${i}`} className="gap-leg rounded-[12px] bg-[var(--color-surface-2)] p-3.5">
                      <p className="font-mono text-[11px] text-[var(--color-faint)]">
                        {String(i + 1).padStart(2, '0')} · {leg.mode}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-[var(--color-fg)]">
                        {leg.from} <span className="font-normal text-[var(--color-faint)]">→</span> {leg.to}
                      </p>
                      <p className="mt-1.5 font-mono text-xs text-[var(--color-muted)]">{leg.time}</p>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. TAGLINE READING-LINE REVEAL */}
      <section ref={taglineRef} className="border-y border-[var(--color-line)] bg-[var(--color-surface)]/50 py-20 sm:py-28">
        <div className="mx-auto max-w-[1180px] px-6">
          <p className="text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.035em] sm:text-5xl lg:text-6xl">
            {TAGLINE_LINES.map((line, li) => (
              <span key={line} className="block">
                {line.split(' ').map((word, wi) => (
                  <span key={`${li}-${wi}`}>
                    <span className="tagline-word">{word}</span>{' '}
                  </span>
                ))}
              </span>
            ))}
          </p>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--color-muted)]">
            Every shared segment is explainable. Every transfer point surfaces verified local tips before you arrive.
          </p>
        </div>
      </section>

      {/* 4. SCROLLYTELING CONVERGENCE + 4-RULE INTERACTIVE EXPLORER */}
      <ScrollytellingSection />

      {/* 4.5. 4-STEP PRIVACY-FIRST FLOW + 3D GLOBE PINPOINT */}
      <section className="border-t border-[var(--color-line)] py-20 sm:py-28">
        <div className="mx-auto max-w-[1180px] px-6 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] items-center">
          <div className="space-y-6">
            <div>
              <p className="text-sm font-medium text-[var(--color-accent)]">Privacy-first workflow</p>
              <h2 className="mt-2 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
                Pinpoint your hub. Keep your profile bias-free.
              </h2>
              <p className="mt-4 text-base text-[var(--color-muted)] leading-relaxed">
                No public karma, no likes/dislikes, and no looks-based filtering. Match strictly by masked 50km corridor, budget, wait window, and a 3-way handshake.
              </p>
            </div>

            <ol className="space-y-3">
              {[
                {
                  step: '01',
                  title: 'Pseudonymous @tag profile',
                  desc: 'Unique @tag and display name only. Age/gender reserved for verification—never public rating or karma.',
                },
                {
                  step: '02',
                  title: '3D Globe + Pinpoint Me (50km masked)',
                  desc: 'Pinpoints your nearest transit hub inside a 50km masked radius; exact coordinates are never broadcast.',
                },
                {
                  step: '03',
                  title: 'Budget, wait window & companion range',
                  desc: 'Adjust radius (10–150km), approximate fare budget, wait tolerance, and group size.',
                },
                {
                  step: '04',
                  title: '3-Way Handshake + Negotiation Chat',
                  desc: 'Broadcast intent → Companion agrees → You Accept, Reject, or Queue → Unlock chat & family safety share.',
                },
              ].map((item) => (
                <li
                  key={item.step}
                  className="depth relative flex items-start gap-3.5 rounded-[14px] bg-[var(--color-surface)] p-4"
                >
                  <span className="font-mono text-xs font-semibold text-[var(--color-accent)] mt-0.5">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-fg)]">{item.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <GlobePinpoint radiusKm={50} />
        </div>
      </section>

      {/* 5. RANKED SCOREBOARD */}
      <section className="border-t border-[var(--color-line)] py-20 sm:py-28">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[var(--color-accent)]">The scoreboard</p>
              <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
                <SplitText
                  text="Why Ananya wins, and why Rohan still matters."
                  tag="span"
                  trigger="view"
                  splitType="words"
                  effect="rise"
                  delay={22}
                  duration={0.7}
                  textAlign="left"
                  className="text-[var(--color-fg)]"
                />
              </h2>
            </div>
            <p className="font-mono text-xs text-[var(--color-faint)]">Same input. Same order. Same reasons.</p>
          </div>

          <div className="mt-10 flex flex-col gap-3">
            {SCOREBOARD.map((row) => (
              <article
                key={row.rank}
                className={`depth relative rounded-[18px] p-5 sm:p-6 ${
                  row.best ? 'bg-[var(--color-surface-2)]' : 'bg-[var(--color-surface)]'
                }`}
                style={{
                  ['--depth-edge' as string]: row.best ? 'rgb(200 255 61 / 0.35)' : 'var(--color-line-strong)',
                }}
              >
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.8fr)_minmax(0,1.45fr)] lg:items-start lg:gap-8">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[var(--color-faint)]">{row.rank}</span>
                      {row.best && (
                        <span className="rounded-md bg-[var(--color-accent)] px-2 py-0.5 text-xs font-semibold text-[var(--color-on-accent)]">
                          Best match
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[var(--color-fg)]">
                      {row.name}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">{row.route}</p>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm text-[var(--color-muted)]">Match score</span>
                      <span className="flex items-baseline gap-0.5">
                        <CountUp
                          to={row.score}
                          duration={1.15}
                          className={`text-3xl font-semibold leading-none tracking-[-0.03em] tabular-nums ${
                            row.best ? 'text-[var(--color-accent)]' : 'text-[var(--color-fg)]'
                          }`}
                        />
                        <span className="font-mono text-xs text-[var(--color-muted)]">%</span>
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${row.score}%`,
                          backgroundColor: row.best ? 'var(--color-accent)' : 'var(--color-accent-2)',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <dl className="grid grid-cols-3 gap-3">
                      <div>
                        <dt className="text-xs text-[var(--color-faint)]">Shared legs</dt>
                        <dd className="mt-1 text-base font-semibold tabular-nums">{row.legs}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[var(--color-faint)]">Time gap</dt>
                        <dd className="mt-1 text-base font-semibold tabular-nums">{row.gap}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[var(--color-faint)]">Corridor</dt>
                        <dd className="mt-1 text-sm font-semibold text-[var(--color-accent-2)]">{row.overlap}</dd>
                      </div>
                    </dl>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">{row.reason}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. BOTTOM CTA WITH VANTA.JS NET + AWS ARCHITECTURE */}
      <section className="relative overflow-hidden border-t border-[var(--color-line)] py-20 sm:py-28">
        <div ref={netRef} aria-hidden className="absolute inset-0 opacity-30" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[var(--color-bg)]/55" />

        <div className="relative mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--color-accent)]">Wayline</p>
            <h2 className="mt-3 text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl">
              <SplitText
                text="Find your overlap."
                tag="span"
                trigger="view"
                splitType="words, chars"
                effect="rise"
                delay={18}
                duration={0.75}
                textAlign="left"
                className="text-[var(--color-accent)]"
              />
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--color-muted)]">
              Run your multi-leg itinerary through the deterministic matcher, test +15m/+30m delay shifts, and inspect verified transfer hub tips.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/plan"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-5 py-3 text-sm font-semibold text-[var(--color-on-accent)] transition hover:brightness-105"
              >
                Open Journey Planner <ArrowRight className="size-4" />
              </Link>
              <Link
                to="/hubs"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-5 py-3 text-sm font-medium text-[var(--color-fg)] transition hover:bg-[var(--color-surface-2)]"
              >
                Explore Transfer Hubs
              </Link>
            </div>

            <div className="mt-12 max-w-2xl rounded-[18px] border border-[var(--color-line)] bg-[var(--color-bg)]/75 p-5 backdrop-blur-sm sm:p-6">
              <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-faint)]">
                How Wayline runs on AWS
              </p>
              <ol className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 font-mono text-xs text-[var(--color-fg)] sm:text-sm">
                {['Amplify Hosting', 'API Gateway', 'AWS Lambda', 'DynamoDB'].map((item, idx, arr) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1.5 border border-[var(--color-line)]">
                      {item}
                    </span>
                    {idx < arr.length - 1 && <ArrowRight className="size-3.5 text-[var(--color-faint)]" />}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs leading-relaxed text-[var(--color-muted)]">
                Mutual-consent privacy lock enforced on the backend. Adult-only (18+) prototype.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
