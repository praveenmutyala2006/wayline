import { useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { gsap, prefersReduced, useGSAP } from '../lib/gsap';
import CountUp from './motion/CountUp';
import SplitText from './motion/SplitText';

const RULES = [
  {
    key: 'route',
    index: '01',
    title: 'Shared route legs match',
    tag: 'Route overlap · 45 pts',
    body: 'Hyderabad → Kochi (Flight 6E-642) and Kochi → Kayamkulam (Train 16305-ERS) follow the same route in the same direction, even though final stops differ.',
    highlights: ['a-0', 'a-1', 'b-0', 'b-1'],
  },
  {
    key: 'time',
    index: '02',
    title: 'Departure times line up',
    tag: 'Time match · 25 pts',
    body: 'Departure times fall within a comfortable waiting window so neither person has to wait long at the station.',
    highlights: ['a-0', 'b-0'],
  },
  {
    key: 'mode',
    index: '03',
    title: 'Same transport mode',
    tag: 'Transport mode · 15 pts',
    body: 'Flights are matched with flights and trains with trains, so two different modes are never combined into one shared leg.',
    highlights: ['a-0', 'a-1', 'b-0', 'b-1'],
  },
  {
    key: 'transfer',
    index: '04',
    title: 'Shared transfer stop',
    tag: 'Transfer point · 15 pts',
    body: 'When two travellers pass through Kochi at the same time, they also see local food, charging, and transit tips that fit their layover.',
    highlights: ['a-1', 'b-1'],
  },
];

const DEMO_TRIPS = [
  {
    key: 'a',
    name: 'Trip A · @blue_elephant',
    color: 'var(--color-accent)',
    legs: [
      { from: 'Hyderabad', to: 'Kochi', mode: 'Flight · 6E-642', depart: '08:00', shared: true },
      { from: 'Kochi', to: 'Kayamkulam', mode: 'Train · 16305', depart: '12:00', shared: true },
      { from: 'Kayamkulam', to: 'Kollam', mode: 'Bus · Final leg', depart: '14:45', shared: false },
    ],
  },
  {
    key: 'b',
    name: 'Trip B · @pink_panther',
    color: 'var(--color-accent-2)',
    legs: [
      { from: 'Hyderabad', to: 'Kochi', mode: 'Flight · 6E-642', depart: '08:00', shared: true },
      { from: 'Kochi', to: 'Kayamkulam', mode: 'Train · 16305', depart: '12:00', shared: true },
      { from: 'Kayamkulam', to: 'Oachira', mode: 'Auto · Final leg', depart: '14:50', shared: false },
    ],
  },
];

export function ScrollytellingSection() {
  const wrap = useRef<HTMLDivElement>(null);
  const [activeRule, setActiveRule] = useState(0);

  useGSAP(
    () => {
      const root = wrap.current;
      if (!root) return;
      const pathA = root.querySelector<SVGPathElement>('.path-a');
      const pathB = root.querySelector<SVGPathElement>('.path-b');
      const dots = gsap.utils.toArray<SVGCircleElement>('.route-dot');
      const highlight = root.querySelector<SVGGElement>('.overlap-highlight');
      const rings = gsap.utils.toArray<SVGCircleElement>('.pulse-ring');
      const caption = root.querySelector<HTMLElement>('.caption-inner');
      if (!pathA || !pathB || !highlight || !caption) return;

      const lenA = pathA.getTotalLength();
      const lenB = pathB.getTotalLength();
      gsap.set(pathA, { strokeDasharray: lenA, strokeDashoffset: lenA });
      gsap.set(pathB, { strokeDasharray: lenB, strokeDashoffset: lenB });

      if (prefersReduced()) {
        gsap.set([pathA, pathB], { strokeDashoffset: 0 });
        gsap.set(dots, { opacity: 1 });
        gsap.set([highlight, caption], { opacity: 1, y: 0 });
        return;
      }

      gsap.set(dots, { opacity: 0 });
      gsap.set(highlight, { opacity: 0 });
      gsap.set(caption, { opacity: 0, y: 14 });
      gsap.set(rings, { attr: { r: 8 }, opacity: 0 });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.querySelector('.overlap-stage'),
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
        },
      });

      tl.to(pathA, { strokeDashoffset: 0, duration: 1.1, ease: 'power1.inOut' }, 0)
        .to(pathB, { strokeDashoffset: 0, duration: 1.1, ease: 'power1.inOut' }, 0)
        .to(dots, { opacity: 1, duration: 0.2, stagger: 0.05 }, 0.15)
        .to(highlight, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0.9)
        .fromTo(
          rings[0],
          { attr: { r: 8 }, opacity: 0.8 },
          { attr: { r: 76 }, opacity: 0, duration: 0.5, ease: 'power2.out', immediateRender: false },
          1.0
        )
        .fromTo(
          rings[1],
          { attr: { r: 8 }, opacity: 0.65 },
          { attr: { r: 108 }, opacity: 0, duration: 0.65, ease: 'power2.out', immediateRender: false },
          1.12
        )
        .to(caption, { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out' }, 1.2);
    },
    { scope: wrap }
  );

  const currentRule = RULES[activeRule];

  return (
    <div ref={wrap}>
      {/* Sticky Scroll Convergence Stage */}
      <section className="overlap-stage relative h-[260vh] border-t border-[var(--color-line)]">
        <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden">
          <div aria-hidden className="grid-lines absolute inset-0" />
          <div className="relative mx-auto flex h-full w-full max-w-[1180px] flex-col px-6 pt-24 pb-8">
            <div className="shrink-0 text-center">
              <p className="text-sm font-medium text-[var(--color-accent)]">Route overlap</p>
              <h2 className="mt-2 text-balance text-3xl font-semibold leading-[1.06] tracking-[-0.03em] sm:text-5xl">
                <SplitText
                  text="Where two trips become one line"
                  tag="span"
                  trigger="view"
                  splitType="words"
                  effect="rise"
                  delay={20}
                  duration={0.7}
                  className="text-[var(--color-fg)]"
                />
              </h2>
              <p className="mx-auto mt-3 hidden max-w-xl text-sm text-[var(--color-muted)] md:block">
                Two trips meet on the legs they share, then split toward different final destinations.
              </p>
            </div>

            <div className="mx-auto mt-5 flex w-full max-w-[560px] shrink-0 flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
              <p className="flex items-center gap-2 font-medium text-[var(--color-fg)]">
                <span aria-hidden className="size-2 rounded-full bg-[var(--color-accent)]" />
                Trip A · Hyderabad → Kollam
              </p>
              <p className="flex items-center gap-2 font-medium text-[var(--color-fg)]">
                <span aria-hidden className="size-2 rounded-full bg-[var(--color-accent-2)]" />
                Trip B · Hyderabad → Oachira
              </p>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center py-2">
              <div className="relative aspect-[800/460] h-full max-h-[390px] w-auto max-w-full">
                <svg viewBox="0 0 800 460" className="h-full w-full overflow-visible" fill="none" aria-hidden>
                  <line x1="400" y1="16" x2="400" y2="444" stroke="rgb(238 240 245 / 0.08)" strokeWidth="1" strokeDasharray="3 8" />

                  <path
                    className="path-a"
                    d="M 320 26 L 320 140 C 320 185 385 195 400 225 C 385 255 397 295 400 325 C 400 360 355 395 335 432"
                    stroke="var(--color-accent)"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    className="path-b"
                    d="M 480 26 L 480 140 C 480 185 415 195 400 225 C 415 255 403 295 400 325 C 400 360 445 395 465 432"
                    stroke="var(--color-accent-2)"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <g className="overlap-highlight">
                    <path d="M 400 225 L 400 325" stroke="var(--color-accent)" strokeWidth="22" strokeLinecap="round" opacity="0.14" />
                    <path d="M 400 225 L 400 325" stroke="var(--color-accent)" strokeWidth="4.5" strokeLinecap="round" />
                  </g>

                  <circle className="pulse-ring" cx="400" cy="225" r="8" stroke="var(--color-accent)" strokeWidth="1.5" />
                  <circle className="pulse-ring" cx="400" cy="325" r="8" stroke="var(--color-accent-3)" strokeWidth="1.5" />

                  <circle className="route-dot" cx="320" cy="26" r="5" fill="var(--color-accent)" />
                  <circle className="route-dot" cx="480" cy="26" r="5" fill="var(--color-accent-2)" />
                  <circle className="route-dot" cx="400" cy="225" r="6" fill="var(--color-fg)" />
                  <circle className="route-dot" cx="400" cy="325" r="6" fill="var(--color-accent-3)" />
                  <circle className="route-dot" cx="335" cy="432" r="5" fill="var(--color-accent)" />
                  <circle className="route-dot" cx="465" cy="432" r="5" fill="var(--color-accent-2)" />
                </svg>
              </div>
            </div>

            <div className="caption-inner shrink-0 text-center">
              <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-accent)]">Match found</p>
              <p className="mt-1 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl tabular-nums">
                <CountUp to={2} duration={0.8} className="text-[var(--color-fg)]" /> of 3 legs match ·{' '}
                <CountUp to={88} duration={1.1} className="text-[var(--color-accent)]" />
                <span className="text-[var(--color-accent)]">%</span>{' '}
                <span className="text-base font-normal text-[var(--color-muted)]">match</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Four Rules Interactive Leg Diagram */}
      <section id="scoring" className="relative scroll-mt-24 border-t border-[var(--color-line)] py-20 sm:py-28">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--color-accent)]">How matching works</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
              <SplitText
                text="Four clear rules. Every score explained."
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
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--color-muted)]">
              Wayline compares trips leg by leg using four straightforward checks.
            </p>
          </div>

          <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
            {/* Left: Leg tile diagram */}
            <div className="depth relative rounded-[18px] bg-[var(--color-surface)] p-5 sm:p-6">
              <div className="flex flex-col gap-6">
                {DEMO_TRIPS.map((trip) => (
                  <div key={trip.key}>
                    <p className="flex items-center gap-2 font-mono text-xs font-medium text-[var(--color-muted)]">
                      <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: trip.color }} />
                      {trip.name}
                    </p>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {trip.legs.map((leg, index) => {
                        const id = `${trip.key}-${index}`;
                        const lit = currentRule.highlights.includes(id);
                        return (
                          <div
                            key={id}
                            className={`relative rounded-[12px] border p-3 transition-all duration-300 ${
                              lit
                                ? 'border-[var(--color-accent)]/40 bg-[var(--color-raised)] opacity-100'
                                : 'border-transparent bg-[var(--color-surface-2)] opacity-40'
                            }`}
                          >
                            <p className="text-[13px] font-semibold leading-tight text-[var(--color-fg)]">
                              {leg.from} <span className="font-normal text-[var(--color-faint)]">→</span> {leg.to}
                            </p>
                            <p className="mt-1.5 font-mono text-[11px] text-[var(--color-muted)]">
                              {leg.mode} · {leg.depart}
                            </p>
                            {leg.shared && (
                              <span aria-hidden className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-[var(--color-accent)]" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-5">
                <p className="font-mono text-xs font-medium text-[var(--color-accent)]">{currentRule.tag}</p>
                <p className="mt-1.5 text-lg font-semibold text-[var(--color-fg)]">{currentRule.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">{currentRule.body}</p>
              </div>
            </div>

            {/* Right: Clearly interactive 4-rule selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="font-mono text-xs font-medium text-[var(--color-fg)]">
                  Select a rule ({activeRule + 1} of {RULES.length})
                </span>
                <div className="flex items-center gap-1">
                  {RULES.map((item, idx) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveRule(idx)}
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        idx === activeRule
                          ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                          : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]'
                      }`}
                    >
                      {item.index}
                    </button>
                  ))}
                </div>
              </div>

              <ol className="flex flex-col gap-2">
                {RULES.map((item, idx) => {
                  const selected = idx === activeRule;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setActiveRule(idx)}
                        className={`group flex w-full items-center justify-between gap-4 rounded-[12px] border px-4 py-4 text-left transition-all duration-200 ${
                          selected
                            ? 'border-[var(--color-accent)] bg-[var(--color-surface)] shadow-xs'
                            : 'border-[var(--color-line)] bg-[var(--color-surface)]/40 hover:border-[var(--color-line-strong)] hover:bg-[var(--color-surface)]'
                        }`}
                      >
                        <span className="flex items-start gap-3.5 min-w-0">
                          <span
                            className={`mt-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                              selected
                                ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                                : 'bg-[var(--color-surface-2)] text-[var(--color-faint)]'
                            }`}
                          >
                            {item.index}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-base font-semibold text-[var(--color-fg)]">
                              {item.title}
                            </span>
                            <span className="mt-0.5 block font-mono text-xs text-[var(--color-muted)]">
                              {item.tag}
                            </span>
                          </span>
                        </span>
                        <ChevronRight
                          className={`size-4 shrink-0 transition-transform ${
                            selected
                              ? 'text-[var(--color-accent)] translate-x-0.5'
                              : 'text-[var(--color-faint)] group-hover:translate-x-0.5'
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
