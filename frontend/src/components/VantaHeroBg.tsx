import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface VantaHeroBgProps {
  paused: boolean;
}

export const VantaHeroBg: React.FC<VantaHeroBgProps> = ({ paused }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const effectRef = useRef<{ destroy: () => void } | null>(null);

  useEffect(() => {
    if (paused) {
      if (effectRef.current) {
        effectRef.current.destroy();
        effectRef.current = null;
      }
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let cancelled = false;
    (async () => {
      try {
        // Vanta reads window.THREE
        (window as unknown as { THREE: typeof THREE }).THREE = THREE;
        const vantaMod = await import('vanta/dist/vanta.net.min');
        const NET = vantaMod.default;
        if (!cancelled && containerRef.current) {
          effectRef.current = NET({
            el: containerRef.current,
            THREE,
            mouseControls: true,
            touchControls: true,
            gyroControls: false,
            minHeight: 200,
            minWidth: 200,
            scale: 1.0,
            scaleMobile: 1.0,
            color: 0x22d3ee,
            backgroundColor: 0x07090e,
            points: 9.0,
            maxDistance: 21.0,
            spacing: 17.0,
            showDots: true,
          });
        }
      } catch {
        // Graceful static fallback if WebGL context is unavailable
      }
    })();

    return () => {
      cancelled = true;
      if (effectRef.current) {
        effectRef.current.destroy();
        effectRef.current = null;
      }
    };
  }, [paused]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 opacity-60"
      style={{
        background:
          'radial-gradient(circle at 22% 25%, rgba(34,211,238,0.12), transparent 45%), radial-gradient(circle at 80% 70%, rgba(16,185,129,0.10), transparent 45%), #07090E',
      }}
    />
  );
};
