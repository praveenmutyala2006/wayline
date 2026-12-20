import { useEffect, useMemo, useRef, useState } from 'react';
import createGlobe from 'cobe';
import { ChevronDown, Crosshair, Globe, Layers } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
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

const CITY_COORDS: Record<string, [number, number]> = {
  hyderabad: [17.385, 78.4867],
  kochi: [9.9312, 76.2673],
  kayamkulam: [9.1748, 76.5013],
  kollam: [8.8932, 76.6141],
  bengaluru: [12.9716, 77.5946],
  chennai: [13.0827, 80.2707],
  mumbai: [19.076, 72.8777],
  pune: [18.5204, 73.8567],
  delhi: [28.6139, 77.209],
  jaipur: [26.9124, 75.7873],
  kolkata: [22.5726, 88.3639],
  ahmedabad: [23.0225, 72.5714],
  goa: [15.2993, 74.124],
  thiruvananthapuram: [8.5241, 76.9366],
};

const ALL_HUB_MARKERS: [number, number][] = Object.values(CITY_COORDS);

const ALL_ARCS: { from: [number, number]; to: [number, number] }[] = [
  { from: CITY_COORDS.hyderabad, to: CITY_COORDS.kochi },
  { from: CITY_COORDS.kochi, to: CITY_COORDS.kollam },
  { from: CITY_COORDS.bengaluru, to: CITY_COORDS.kochi },
  { from: CITY_COORDS.chennai, to: CITY_COORDS.kochi },
  { from: CITY_COORDS.mumbai, to: CITY_COORDS.pune },
  { from: CITY_COORDS.delhi, to: CITY_COORDS.jaipur },
  { from: CITY_COORDS.delhi, to: CITY_COORDS.hyderabad },
  { from: CITY_COORDS.kolkata, to: CITY_COORDS.delhi },
  { from: CITY_COORDS.ahmedabad, to: CITY_COORDS.mumbai },
  { from: CITY_COORDS.mumbai, to: CITY_COORDS.goa },
  { from: CITY_COORDS.kochi, to: CITY_COORDS.thiruvananthapuram },
];

const PRIMARY_ROUTES: RoutePoint[] = [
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

const MORE_ROUTES: RoutePoint[] = [
  {
    id: 'bengaluru-kochi',
    label: 'Bengaluru → Kochi',
    lat: 11.4,
    lng: 76.9,
    tripA: 'Trip A · Bengaluru → Kollam',
    tripB: 'Trip B · Bengaluru → Alappuzha',
    hub: 'Kochi hub',
  },
  {
    id: 'chennai-kochi',
    label: 'Chennai → Kochi',
    lat: 11.5,
    lng: 78.2,
    tripA: 'Trip A · Chennai → Kochi',
    tripB: 'Trip B · Chennai → Coimbatore',
    hub: 'Coimbatore hub',
  },
  {
    id: 'kolkata-delhi',
    label: 'Kolkata → Delhi',
    lat: 25.5,
    lng: 82.8,
    tripA: 'Trip A · Kolkata → Delhi',
    tripB: 'Trip B · Kolkata → Jaipur',
    hub: 'New Delhi hub',
  },
  {
    id: 'ahmedabad-mumbai',
    label: 'Ahmedabad → Mumbai',
    lat: 21.0,
    lng: 72.7,
    tripA: 'Trip A · Ahmedabad → Mumbai',
    tripB: 'Trip B · Ahmedabad → Pune',
    hub: 'Mumbai hub',
  },
];

export function HeroGlobeToCorridor() {
  const { legs, activeJourney } = useWayline();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const userRoutePoint: RoutePoint | null = useMemo(() => {
    const sourceLegs = activeJourney?.legs?.length ? activeJourney.legs : legs;
    if (!sourceLegs || sourceLegs.length === 0) return null;
    const origin = sourceLegs[0].from;
    const dest = sourceLegs[sourceLegs.length - 1].to;
    const midHub = sourceLegs.length > 1 ? sourceLegs[0].to : dest;
    const coords =
      CITY_COORDS[origin.trim().toLowerCase()] ||
      CITY_COORDS[midHub.trim().toLowerCase()] ||
      [17.385, 78.4867];
    return {
      id: 'my-trip',
      label: `My trip (${origin} → ${dest})`,
      lat: coords[0],
      lng: coords[1],
      tripA: `Your trip · ${origin} → ${dest}`,
      tripB: `Matched route · ${origin} → ${midHub}`,
      hub: `${midHub} hub`,
    };
  }, [activeJourney, legs]);

  const [view, setView] = useState<'globe' | 'corridor'>('globe');
  const [autoZoom, setAutoZoom] = useState(true);
  const [zoomProgress, setZoomProgress] = useState(0); // 0 = full globe, 1 = zoomed into route legs
  const [selectedId, setSelectedId] = useState<string>(() =>
    activeJourney ? 'my-trip' : PRIMARY_ROUTES[0].id
  );
  const [isLight, setIsLight] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
  );

  // Interactive pointer drag state for free-revolving globe
  const pointerDownRef = useRef<number | null>(null);
  const dragDeltaRef = useRef(0);

  const allRoutes = useMemo(
    () => (userRoutePoint ? [userRoutePoint, ...PRIMARY_ROUTES, ...MORE_ROUTES] : [...PRIMARY_ROUTES, ...MORE_ROUTES]),
    [userRoutePoint]
  );

  const activePoint =
    allRoutes.find((r) => r.id === selectedId) || userRoutePoint || PRIMARY_ROUTES[0];

  useEffect(() => {
    if (activeJourney) {
      setSelectedId('my-trip');
    }
  }, [activeJourney]);

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsLight(document.documentElement.dataset.theme === 'light');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (view !== 'globe') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const targetPhi = (90 - activePoint.lng) * (Math.PI / 180) + 3.1;
    const targetTheta = activePoint.lat * (Math.PI / 180) + 0.12;
    let phi = autoZoom ? targetPhi - Math.PI * 1.15 : targetPhi;
    let theta = autoZoom ? 0.18 : targetTheta;
    const width = canvas.offsetWidth || 480;

    let rafId = 0;
    let globe: ReturnType<typeof createGlobe> | undefined;

    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: 2,
        width: width * 2,
        height: 400 * 2,
        phi,
        theta,
        dark: isLight ? 0 : 1,
        diffuse: 1.25,
        mapSamples: 14000,
        mapBrightness: isLight ? 6 : 4.5,
        baseColor: isLight ? [0.94, 0.96, 0.98] : [0.08, 0.11, 0.14],
        markerColor: isLight ? [0.02, 0.31, 0.68] : [0.35, 0.65, 1.0],
        glowColor: isLight ? [0.85, 0.89, 0.94] : [0.1, 0.15, 0.22],
        markers: [
          ...ALL_HUB_MARKERS.map(([lat, lng]) => ({ location: [lat, lng] as [number, number], size: 0.045 })),
          { location: [activePoint.lat, activePoint.lng] as [number, number], size: 0.1 },
        ],
        arcs: ALL_ARCS,
        arcColor: isLight ? [0.1, 0.5, 0.22] : [0.25, 0.72, 0.31],
        arcWidth: 0.55,
      });

      const startTime = performance.now();
      const rotateMs = 1550;
      const zoomMs = 950;

      const tick = (now: number) => {
        const elapsed = now - startTime;
        if (autoZoom) {
          if (elapsed < rotateMs) {
            const t = elapsed / rotateMs;
            const eased = 1 - Math.pow(1 - t, 3);
            phi = (targetPhi - Math.PI * 1.15) + Math.PI * 1.15 * eased;
            theta = 0.18 + (targetTheta - 0.18) * eased;
            setZoomProgress(0);
          } else {
            const zt = Math.min(1, (elapsed - rotateMs) / zoomMs);
            // Smooth cubic-in-out zoom into the map location
            const easedZ = zt < 0.5 ? 4 * zt * zt * zt : 1 - Math.pow(-2 * zt + 2, 3) / 2;
            phi = targetPhi;
            theta = targetTheta;
            setZoomProgress(easedZ);
            if (zt >= 1) {
              setAutoZoom(false);
              setView('corridor');
              setZoomProgress(0);
              return;
            }
          }
        } else {
          // Interactive slow revolution after returning to Globe
          phi += 0.0028 + dragDeltaRef.current;
          dragDeltaRef.current *= 0.88;
        }
        globe?.update({ phi, theta });
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      setView('corridor');
    }

    return () => {
      cancelAnimationFrame(rafId);
      globe?.destroy();
    };
  }, [view, autoZoom, activePoint, isLight]);

  const zoomToRoute = (id: string) => {
    setSelectedId(id);
    setZoomProgress(0);
    setAutoZoom(true);
    setView('globe');
  };

  const globeScale = 1 + zoomProgress * 2.1;
  const globeOpacity = view === 'globe' ? Math.max(0, 1 - Math.max(0, (zoomProgress - 0.35) / 0.65)) : 0;
  const corridorOpacity = view === 'corridor' ? 1 : Math.max(0, (zoomProgress - 0.3) / 0.7);
  const corridorScale = view === 'corridor' ? 1 : 0.92 + 0.08 * corridorOpacity;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1">
          {PRIMARY_ROUTES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => zoomToRoute(p.id)}
              className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                activePoint.id === p.id
                  ? 'bg-[var(--color-accent)]/12 text-[var(--color-accent)] font-semibold'
                  : 'text-[var(--color-faint)] hover:text-[var(--color-fg)]'
              }`}
            >
              {p.label}
            </button>
          ))}

          <div className="relative inline-flex items-center">
            <select
              aria-label="Choose route corridor"
              value={activePoint.id}
              onChange={(e) => zoomToRoute(e.target.value)}
              className="appearance-none rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] pl-2 pr-6 py-1 font-mono text-[11px] text-[var(--color-fg)] hover:border-[var(--color-accent)] cursor-pointer"
            >
              {userRoutePoint && (
                <option value={userRoutePoint.id}>{userRoutePoint.label}</option>
              )}
              {PRIMARY_ROUTES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              {MORE_ROUTES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 size-3 text-[var(--color-muted)]" />
          </div>
        </div>

        <div className="inline-flex items-center rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setAutoZoom(false);
              setZoomProgress(0);
              setView('globe');
            }}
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
              setAutoZoom(false);
              setZoomProgress(0);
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

      {/* Smooth frame-by-frame zoom crossfade into RouteCorridor3D */}
      <div className="relative overflow-hidden bg-[var(--color-surface)]">
        <div
          style={{
            opacity: corridorOpacity,
            transform: `scale(${corridorScale})`,
            pointerEvents: view === 'corridor' ? 'auto' : 'none',
          }}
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
            className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden bg-[var(--color-surface)]"
            style={{ opacity: globeOpacity }}
            onPointerDown={(e) => {
              pointerDownRef.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (pointerDownRef.current !== null && !autoZoom) {
                const dx = e.clientX - pointerDownRef.current;
                pointerDownRef.current = e.clientX;
                dragDeltaRef.current = dx * 0.008;
              }
            }}
            onPointerUp={() => {
              pointerDownRef.current = null;
            }}
            onPointerLeave={() => {
              pointerDownRef.current = null;
            }}
          >
            <div aria-hidden className="grid-lines pointer-events-none absolute inset-0" />
            <canvas
              ref={canvasRef}
              className="relative h-[400px] w-full max-w-[480px] cursor-grab active:cursor-grabbing"
              style={{ transform: `scale(${globeScale})` }}
              aria-label="Interactive 3D India route globe"
            />
            <div className="absolute bottom-3 inset-x-4 flex items-center justify-between gap-2">
              <span className="pointer-events-none inline-flex items-center gap-1.5 rounded-full border border-[var(--color-line-strong)] bg-[var(--color-bg)]/85 px-3 py-1 font-mono text-[11px] text-[var(--color-muted)] backdrop-blur-xs">
                <Crosshair className="size-3 text-[var(--color-accent)]" />
                {autoZoom ? `Zooming to ${activePoint.label}` : 'Drag to spin · pick a route'}
              </span>
              {!autoZoom && (
                <button
                  type="button"
                  onClick={() => zoomToRoute(activePoint.id)}
                  className="rounded-full bg-[var(--color-accent)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--color-on-accent)] shadow-xs hover:brightness-105"
                >
                  Zoom to {activePoint.label}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
