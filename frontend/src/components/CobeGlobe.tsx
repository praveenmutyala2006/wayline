import React, { useEffect, useRef } from 'react';
import createGlobe from 'cobe';

interface CobeGlobeProps {
  paused: boolean;
}

export const CobeGlobe: React.FC<CobeGlobeProps> = ({ paused }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    let phi = 4.65; // Centered around India
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let globe: ReturnType<typeof createGlobe> | null = null;
    let rafId = 0;

    try {
      globe = createGlobe(canvasRef.current, {
        devicePixelRatio: 2,
        width: 720,
        height: 720,
        phi,
        theta: 0.22,
        dark: 1,
        diffuse: 1.2,
        mapSamples: 14000,
        mapBrightness: 6,
        baseColor: [0.09, 0.14, 0.22],
        markerColor: [0.13, 0.83, 0.93],
        glowColor: [0.06, 0.45, 0.55],
        arcColor: [0.06, 0.72, 0.51],
        arcWidth: 0.65,
        arcHeight: 0.28,
        markers: [
          { location: [17.385, 78.4867], size: 0.08 }, // Hyderabad
          { location: [9.9312, 76.2673], size: 0.1 },  // Kochi
          { location: [9.1753, 76.501], size: 0.07 },  // Kayamkulam
          { location: [9.1243, 76.5094], size: 0.06 }, // Oachira
          { location: [12.9716, 77.5946], size: 0.06 }, // Bengaluru
        ],
        arcs: [
          { from: [17.385, 78.4867], to: [9.9312, 76.2673] },  // HYD -> COK
          { from: [9.9312, 76.2673], to: [9.1753, 76.501] },   // COK -> KYJ
          { from: [12.9716, 77.5946], to: [9.9312, 76.2673] }, // BLR -> COK
        ],
      });

      const animate = () => {
        if (!paused && !prefersReduced && globe) {
          phi += 0.0022;
          globe.update({ phi });
        }
        rafId = requestAnimationFrame(animate);
      };
      rafId = requestAnimationFrame(animate);
    } catch {
      // Graceful fallback if WebGL unavailable
    }

    return () => {
      cancelAnimationFrame(rafId);
      globe?.destroy();
    };
  }, [paused]);

  return (
    <div className="relative mx-auto flex aspect-square w-full max-w-[360px] items-center justify-center">
      <div className="pointer-events-none absolute inset-4 rounded-full bg-cyan-500/10 blur-3xl" />
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D globe highlighting Hyderabad, Kochi, Kayamkulam, and Oachira"
        className="h-full w-full max-w-[360px] max-h-[360px] rounded-full"
        style={{ width: 360, height: 360 }}
      />
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-cyan-400/25 bg-[#0A0E17]/90 px-3 py-1 font-mono text-[11px] text-cyan-300 backdrop-blur">
        HYD → COK → KYJ / OCR
      </div>
    </div>
  );
};
