import { useEffect, useRef, useState } from 'react';
import createGlobe from 'cobe';
import { Crosshair, Shield } from 'lucide-react';

interface HubPoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

const CORRIDOR_HUBS: HubPoint[] = [
  { id: 'hyderabad', label: 'Hyderabad (RGIA / SC)', lat: 17.385, lng: 78.4867 },
  { id: 'kochi', label: 'Kochi (Ernakulam / COK)', lat: 9.9312, lng: 76.2673 },
  { id: 'kayamkulam', label: 'Kayamkulam Junction', lat: 9.1748, lng: 76.5013 },
  { id: 'amritapuri', label: 'Amritapuri Campus', lat: 9.0915, lng: 76.4912 },
];

export function GlobePinpoint({
  radiusKm = 50,
  onSelectHub,
}: {
  radiusKm?: number;
  onSelectHub?: (hub: HubPoint) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedHub, setSelectedHub] = useState<HubPoint>(CORRIDOR_HUBS[0]);
  const [pinpointing, setPinpointing] = useState(false);
  const [isLight, setIsLight] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
  );
  const targetPhiRef = useRef((90 - CORRIDOR_HUBS[0].lng) * (Math.PI / 180));
  const targetThetaRef = useRef(CORRIDOR_HUBS[0].lat * (Math.PI / 180));

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsLight(document.documentElement.dataset.theme === 'light');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const focusHub = (hub: HubPoint) => {
    setSelectedHub(hub);
    targetPhiRef.current = (90 - hub.lng) * (Math.PI / 180) + 3.2;
    targetThetaRef.current = hub.lat * (Math.PI / 180) + 0.15;
    onSelectHub?.(hub);
  };

  const handlePinpointMe = () => {
    setPinpointing(true);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          // Snap to nearest corridor hub for privacy-preserving 50km masking
          let nearest = CORRIDOR_HUBS[0];
          let bestDist = Infinity;
          for (const h of CORRIDOR_HUBS) {
            const d = Math.hypot(h.lat - latitude, h.lng - longitude);
            if (d < bestDist) {
              bestDist = d;
              nearest = h;
            }
          }
          focusHub(nearest);
          setTimeout(() => setPinpointing(false), 700);
        },
        () => {
          // Deterministic fallback to Kochi transfer hub if browser denies GPS
          focusHub(CORRIDOR_HUBS[1]);
          setTimeout(() => setPinpointing(false), 700);
        },
        { timeout: 2500 }
      );
    } else {
      focusHub(CORRIDOR_HUBS[1]);
      setTimeout(() => setPinpointing(false), 700);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let phi = targetPhiRef.current;
    let theta = targetThetaRef.current;
    let width = canvas.offsetWidth || 320;

    let rafId = 0;
    let globe: ReturnType<typeof createGlobe> | undefined;
    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: 2,
        width: width * 2,
        height: width * 2,
        phi,
        theta,
        dark: isLight ? 0 : 1,
        diffuse: 1.2,
        mapSamples: 12000,
        mapBrightness: isLight ? 6 : 4.5,
        baseColor: isLight ? [0.94, 0.96, 0.98] : [0.07, 0.1, 0.15],
        markerColor: isLight ? [0.02, 0.31, 0.68] : [0.96, 0.72, 0.19],
        glowColor: isLight ? [0.85, 0.89, 0.94] : [0.12, 0.18, 0.26],
        markers: CORRIDOR_HUBS.map((h) => ({
          location: [h.lat, h.lng],
          size: h.id === selectedHub.id ? 0.08 : 0.04,
        })),
        arcs: [
          { from: [17.385, 78.4867], to: [9.9312, 76.2673] },
          { from: [9.9312, 76.2673], to: [9.1748, 76.5013] },
        ],
        arcColor: isLight ? [0.1, 0.5, 0.22] : [0.18, 0.83, 0.75],
        arcWidth: 0.5,
      });

      const tick = () => {
        phi += (targetPhiRef.current - phi) * 0.07 + 0.0025;
        theta += (targetThetaRef.current - theta) * 0.07;
        targetPhiRef.current += 0.0025;
        globe?.update({ phi, theta });
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      return;
    }

    const onResize = () => {
      if (canvas) width = canvas.offsetWidth || 320;
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      globe?.destroy();
    };
  }, [selectedHub.id, isLight]);

  return (
    <div className="depth relative rounded-[18px] bg-[var(--color-surface)] p-5 flex flex-col items-center">
      <div className="w-full flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-line)]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-accent)]">
            Step 02 · Masked Pinpoint
          </p>
          <p className="text-sm font-semibold text-[var(--color-fg)] mt-0.5">{selectedHub.label}</p>
        </div>

        <button
          type="button"
          onClick={handlePinpointMe}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition hover:brightness-105"
        >
          <Crosshair className={`size-3.5 ${pinpointing ? 'animate-spin' : ''}`} />
          {pinpointing ? 'Pinpointing...' : 'Pinpoint Me'}
        </button>
      </div>

      <div className="relative my-3 w-[240px] h-[240px] sm:w-[270px] sm:h-[270px]">
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          aria-label="Interactive 3D globe showing masked hub location"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-[var(--color-accent)]/40"
        />
      </div>

      <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--color-line)]">
        <div className="flex flex-wrap gap-1">
          {CORRIDOR_HUBS.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => focusHub(h)}
              className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                selectedHub.id === h.id
                  ? 'bg-[var(--color-surface-2)] text-[var(--color-accent)] border border-[var(--color-accent)]/40'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
              }`}
            >
              {h.label.split(' ')[0]}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--color-success)]">
          <Shield className="size-3" /> {radiusKm}km masked radius
        </span>
      </div>
    </div>
  );
}
