import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import NetImport from 'vanta/dist/vanta.net.min';
import { HeroGlobeToCorridor } from '../components/HeroGlobeToCorridor';
import { ScrollytellingSection } from '../components/ScrollytellingSection';
import CountUp from '../components/motion/CountUp';
import SplitText from '../components/motion/SplitText';
import { gsap, prefersReduced, useGSAP } from '../lib/gsap';

type NetFn = (options: Record<string, unknown>) => { destroy?: () => void } | undefined;
const Net = ((NetImport as { default?: NetFn } | undefined)?.default ?? NetImport) as NetFn;

const EXAMPLE_TRIPS = [
  {
    key: 'a',
    name: 'Trip A · @blue_elephant',
    color: 'var(--color-accent)',
    legs: [
      { from: 'Hyderabad', to: 'Kochi', mode: 'Flight · 6E-642', time: '08:00–09:55' },
      { from: 'Kochi', to: 'Kayamkulam', mode: 'Train · 16305-ERS', time: '12:00–14:30' },
      { from: 'Kayamkulam', to: 'Kollam', mode: 'Bus · Final leg', time: '14:45–15:25' },
    ],
  },
  {
    key: 'b',
    name: 'Trip B · @pink_panther',
    color: 'var(--color-accent-2)',
    legs: [
      { from: 'Hyderabad', to: 'Kochi', mode: 'Flight · 6E-642', time: '08:00–09:55' },
      { from: 'Kochi', to: 'Kayamkulam', mode: 'Train · 16305-ERS', time: '12:00–14:30' },
      { from: 'Kayamkulam', to: 'Oachira', mode: 'Auto · Final leg', time: '14:50–15:15' },
    ],
  },
];

const SCOREBOARD = [
  {
    rank: '01',
    best: true,
    handle: '@pink_panther',
    route: 'Hyderabad → Kochi → Kayamkulam → Oachira',
    score: 82,
    legs: '2 of 3',
    gap: '0 min',
    overlap: 'Flight 6E-642 + Train 16305',
    reason: 'Same flight and train from Hyderabad to Kayamkulam with matching times.',
  },
  {
    rank: '02',
    best: false,
    handle: '@amber_tiger',
    route: 'Bengaluru → Kochi → Kollam',
    score: 62,
    legs: '1 of 3',
    gap: '0 min',
    overlap: 'Train 16305-ERS',
    reason: 'Shares the Kochi → Kollam train leg.',
  },
  {
    rank: '03',
    best: false,
    handle: '@mint_dolphin',
    route: 'Hyderabad → Kochi → Alappuzha',
    score: 62,
    legs: '1 of 3',
    gap: '0 min',
    overlap: 'Flight 6E-642',
    reason: 'Shares the Hyderabad → Kochi flight and transfers through Kochi.',
  },
];

const TAGLINE_LINES = ['Two trips.', 'One shared route.'];

export function LandingPage() {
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
          backgroundColor: 0x0d1117,
          color: 0x2f81f7,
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
              Going somewhere?
            </p>

            <h1 className="mt-5 text-balance text-[42px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[58px] lg:text-[68px]">
              <span className="block text-[var(--color-fg)]">Find people</span>
              <span className="block text-[var(--color-accent)]">travelling your way.</span>
            </h1>

            <p className="mt-6 max-w-[540px] text-pretty text-[17px] leading-relaxed text-[var(--color-muted)] sm:text-[18px]">
              Share your trip, see who overlaps on flights, trains, or buses, and get useful tips at your stops along the way.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/plan"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-5 py-3 text-sm font-semibold text-[var(--color-on-accent)] hover:brightness-105"
              >
                Add your trip <ArrowRight className="size-4" />
              </Link>
              <a
                href="#scoring"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-5 py-3 text-sm font-medium text-[var(--color-fg)] hover:bg-[var(--color-surface-2)]"
              >
                See how it works <ArrowDown className="size-4" />
              </a>
            </div>
          </div>

          <div className="relative">
            <div className="depth relative overflow-hidden rounded-[16px] bg-[var(--color-surface)]">
              <HeroGlobeToCorridor />

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-line)] px-5 py-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--color-faint)]">Top match</p>
                  <p className="mt-0.5 truncate font-mono text-lg font-semibold tracking-tight text-[var(--color-fg)]">
                    @pink_panther
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[var(--color-muted)]">
                    2 of 3 legs match · Flight + Train
                  </p>
                </div>
                <div className="flex items-baseline gap-1">
                  <CountUp
                    to={82}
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

      {/* 2. THE GAP */}
      <section ref={problemRef} className="relative border-t border-[var(--color-line)] py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1180px] gap-12 px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-sm font-medium text-[var(--color-accent)]">Why leg by leg</p>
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
              You do not need the same final destination to share a ride. Wayline compares each travel leg and highlights the exact part you have in common.
            </p>

            <dl className="mt-8 border-y border-[var(--color-line)]">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] py-3.5">
                <dt className="text-sm text-[var(--color-muted)]">trips on the same route</dt>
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

          <div className="flex flex-col gap-10">
            {EXAMPLE_TRIPS.map((trip) => (
              <div key={trip.key} className="border-t border-[var(--color-line-strong)] pt-5">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: trip.color }} />
                    <h3 className="font-mono text-base font-semibold text-[var(--color-fg)]">{trip.name}</h3>
                  </div>
                  <span className="font-mono text-xs text-[var(--color-muted)]">{trip.legs.length} legs</span>
                </div>

                <ol
                  className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-line)] border-l-2 pl-4"
                  style={{ borderLeftColor: trip.color }}
                >
                  {trip.legs.map((leg, i) => (
                    <li key={`${trip.key}-${i}`} className="gap-leg py-2 sm:py-0 sm:px-4 first:sm:pl-0">
                      <p className="font-mono text-[11px] text-[var(--color-faint)]">
                        {String(i + 1).padStart(2, '0')} · {leg.mode}
                      </p>
                      <p className="mt-1.5 text-sm font-semibold text-[var(--color-fg)]">
                        {leg.from} <span className="font-normal text-[var(--color-faint)]">→</span> {leg.to}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">{leg.time}</p>
                    </li>
                  ))}
                </ol>
              </div>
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
            Every match shows the exact legs you share, and every stop shows practical tips from people who passed through recently.
          </p>
        </div>
      </section>

      {/* 4. SCROLLYTELING CONVERGENCE + 4-RULE INTERACTIVE EXPLORER */}
      <ScrollytellingSection />

      {/* 5. RANKED MATCHES */}
      <section className="border-t border-[var(--color-line)] py-20 sm:py-28">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[var(--color-accent)]">Ranked results</p>
              <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
                <SplitText
                  text="Clear matches, ranked by route fit."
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
            <p className="font-mono text-xs text-[var(--color-faint)]">Anonymous @tags until you both accept.</p>
          </div>

          <div className="mt-10 overflow-x-auto border-y border-[var(--color-line-strong)]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-line-strong)] font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)]">
                  <th className="py-3 pr-4 font-medium">Traveller</th>
                  <th className="py-3 pr-4 font-medium">Match</th>
                  <th className="py-3 pr-4 font-medium">Shared legs</th>
                  <th className="py-3 pr-4 font-medium">Time gap</th>
                  <th className="py-3 font-medium">Why it matches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {SCOREBOARD.map((row) => (
                  <tr
                    key={row.rank}
                    className={row.best ? 'bg-[var(--color-surface)]' : 'hover:bg-[var(--color-surface)]/50'}
                  >
                    <td className="py-4 pr-4 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[var(--color-faint)]">{row.rank}</span>
                        <span className="font-mono text-base font-semibold text-[var(--color-fg)]">{row.handle}</span>
                        {row.best && (
                          <span className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[var(--color-accent)] text-[var(--color-on-accent)]">
                            Top match
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">{row.route}</p>
                    </td>
                    <td className="py-4 pr-4 align-top min-w-[160px]">
                      <div className="flex items-baseline gap-0.5">
                        <CountUp
                          to={row.score}
                          duration={1.15}
                          className={`text-2xl font-semibold leading-none tabular-nums ${
                            row.best ? 'text-[var(--color-accent)]' : 'text-[var(--color-fg)]'
                          }`}
                        />
                        <span className="font-mono text-xs text-[var(--color-muted)]">%</span>
                      </div>
                      <div className="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-[var(--color-raised)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${row.score}%`,
                            backgroundColor: row.best ? 'var(--color-accent)' : 'var(--color-accent-2)',
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-4 pr-4 align-top font-mono text-sm font-semibold tabular-nums text-[var(--color-fg)]">
                      {row.legs}
                      <span className="block font-normal text-xs text-[var(--color-accent-2)] mt-0.5">
                        {row.overlap}
                      </span>
                    </td>
                    <td className="py-4 pr-4 align-top font-mono text-sm tabular-nums text-[var(--color-muted)]">
                      {row.gap}
                    </td>
                    <td className="py-4 align-top text-sm text-[var(--color-muted)] max-w-xs">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. BOTTOM CTA */}
      <section className="relative overflow-hidden border-t border-[var(--color-line)] py-20 sm:py-28">
        <div ref={netRef} aria-hidden className="absolute inset-0 opacity-30" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[var(--color-bg)]/55" />

        <div className="relative mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <h2 className="text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl">
              <SplitText
                text="Add your trip."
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
              Enter your travel legs to find people on your route, or browse tips for your next transfer stop.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/plan"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--color-accent)] px-5 py-3 text-sm font-semibold text-[var(--color-on-accent)] hover:brightness-105"
              >
                Add your trip <ArrowRight className="size-4" />
              </Link>
              <Link
                to="/hubs"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-5 py-3 text-sm font-medium text-[var(--color-fg)] hover:bg-[var(--color-surface-2)]"
              >
                Browse travel tips
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
