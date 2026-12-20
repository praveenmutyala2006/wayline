import { useEffect, useRef, useState } from 'react';
import createGlobe from 'cobe';
import { Crosshair, Globe, Layers } from 'lucide-react';
import { RouteCorridor3D } from './RouteCorridor3D';

interface RoutePoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
  tripA: string;
  tripB: string;
  hub: string;
}

const ROUTE_POINTS: RoutePoint[] = [
  {
    id: 'hyderabad-kochi',
    label: 'Hyderabad → Kochi',
    lat: 13.5,
    lng: 77.3,
    tripA: 'Trip A · Hyderabad → Kollam',
    tripB: 'Trip B · Hyderabad → Oachira',
    hub: 'Kochi hub',
  },
  {
    id: 'mumbai-pune',
    label: 'Mumbai → Pune',
    lat: 18.8,
    lng: 73.4,
    tripA: 'Trip A · Mumbai → Pune',
    tripB: 'Trip B · Mumbai → Lonavala',
    hub: 'Lonavala hub',
  },
  {
    id: 'delhi-jaipur',
    label: 'Delhi → Jaipur',
    lat: 27.6,
    lng: 76.5,
    tripA: 'Trip A · Delhi → Jaipur',
    tripB: 'Trip B · Delhi → Gurugram',
    hub: 'Jaipur hub',
  },
];

export function HeroGlobeToCorridor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<'globe' | 'corridor'>('globe');
  const [zooming, setZooming] = useState(false);
  const [activePoint, setActivePoint] = useState<RoutePoint>(ROUTE_POINTS[0]);
  const [isLight, setIsLight] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
  );

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsLight(document.documentElement.dataset.theme === 'light');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  // Rotate smoothly around the globe once, lock onto India, zoom in like a map, and crossfade to 3D route legs
  useEffect(() => {
    if (view !== 'globe') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const targetPhi = (90 - activePoint.lng) * (Math.PI / 180) + 3.1;
    const targetTheta = activePoint.lat * (Math.PI / 180) + 0.12;
    let phi = targetPhi - Math.PI * 1.5;
    let theta = 0.18;
    const width = canvas.offsetWidth || 480;

    let rafId = 0;
    let globe: ReturnType<typeof createGlobe> | undefined;

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: 2,
        width: width * 2,
        height: 410 * 2,
        phi,
        theta,
        dark: isLight ? 0 : 1,
        diffuse: 1.2,
        mapSamples: 14000,
        mapBrightness: isLight ? 6 : 4.5,
        baseColor: isLight ? [0.94, 0.96, 0.98] : [0.08, 0.11, 0.14],
        markerColor: isLight ? [0.02, 0.31, 0.68] : [0.35, 0.65, 1.0],
        glowColor: isLight ? [0.85, 0.89, 0.94] : [0.1, 0.15, 0.22],
        markers: ROUTE_POINTS.map((p) => ({
          location: [p.lat, p.lng],
          size: p.id === activePoint.id ? 0.095 : 0.04,
        })),
        arcs: [
          { from: [17.385, 78.4867], to: [9.9312, 76.2673] },
          { from: [19.076, 72.8777], to: [18.5204, 73.8567] },
          { from: [28.6139, 77.209], to: [26.9124, 75.7873] },
        ],
        arcColor: isLight ? [0.1, 0.5, 0.22] : [0.25, 0.72, 0.31],
        arcWidth: 0.6,
      });

      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / 2000);
        const eased = 1 - Math.pow(1 - progress, 3);
        phi = (targetPhi - Math.PI * 1.5) + Math.PI * 1.5 * eased;
        theta = 0.18 + (targetTheta - 0.18) * eased;
        globe?.update({ phi, theta });
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      setView('corridor');
    }

    const zoomTimer = setTimeout(() => setZooming(true), 1850);
    const switchTimer = setTimeout(() => {
      setZooming(false);
      setView('corridor');
    }, 2650);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(zoomTimer);
      clearTimeout(switchTimer);
      globe?.destroy();
    };
  }, [view, activePoint, isLight]);

  const replayWithPoint = (point: RoutePoint) => {
    setActivePoint(point);
    setZooming(false);
    setView('globe');
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] px-5 py-3">
        <div className="flex items-center gap-1.5">
          {ROUTE_POINTS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => replayWithPoint(p)}
              className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                activePoint.id === p.id
                  ? 'bg-[var(--color-accent)]/12 text-[var(--color-accent)] font-semibold'
                  : 'text-[var(--color-faint)] hover:text-[var(--color-fg)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => replayWithPoint(activePoint)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium ${
              view === 'globe'
                ? 'bg-[var(--color-bg)] text-[var(--color-fg)] shadow-xs'
                : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
            }`}
          >
            <Globe className="size-3" /> Globe
          </button>
          <button
            type="button"
            onClick={() => {
              setZooming(false);
              setView('corridor');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium ${
              view === 'corridor'
                ? 'bg-[var(--color-bg)] text-[var(--color-fg)] shadow-xs'
                : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
            }`}
          >
            <Layers className="size-3" /> Route legs
          </button>
        </div>
      </div>

      {/* Layered map-zoom crossfade: RouteCorridor3D sits underneath and scales in smoothly as Globe zooms in */}
      <div className="relative overflow-hidden bg-[var(--color-surface)]">
        <div
          className={`transition-all duration-700 ease-out ${
            view === 'corridor'
              ? 'opacity-100 scale-100'
              : zooming
              ? 'opacity-100 scale-100'
              : 'opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <RouteCorridor3D
            paused={false}
            tripALabel={activePoint.tripA}
            tripBLabel={activePoint.tripB}
            hubLabel={activePoint.hub}
          />
        </div>

        {view === 'globe' && (
          <div
            className={`absolute inset-0 z-10 flex items-center justify-center overflow-hidden bg-[var(--color-surface)] transition-opacity duration-700 ease-out ${
              zooming ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <div aria-hidden className="grid-lines pointer-events-none absolute inset-0" />
            <canvas
              ref={canvasRef}
              className={`relative h-[410px] w-full max-w-[480px] transition-transform duration-700 ease-in ${
                zooming ? 'scale-[2.6]' : 'scale-100'
              }`}
              aria-label="3D route globe"
            />
            <div
              className={`pointer-events-none absolute bottom-3 left-5 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-line-strong)] bg-[var(--color-bg)]/85 px-3 py-1 font-mono text-[11px] text-[var(--color-muted)] backdrop-blur-xs transition-opacity duration-300 ${
                zooming ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <Crosshair className="size-3 text-[var(--color-accent)]" />
              Zooming to {activePoint.label}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
