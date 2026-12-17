import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ScrambleDecode } from './TextAnimations';

type SegmentFocus = 'all' | 'flight' | 'train' | 'split';

interface RouteCorridor3DProps {
  paused: boolean;
}

const SEGMENT_META: Record<
  SegmentFocus,
  { code: string; label: string; detail: string }
> = {
  all: {
    code: 'HYD → COK → KYJ ⑂ AMR / OCR',
    label: 'Full multi-modal corridor',
    detail: 'Flight arc (high) + Rail spine (ground) + Last-mile split',
  },
  flight: {
    code: '6E-642 · HYD → COK',
    label: 'Shared flight leg',
    detail: '08:00–09:55 · Shared by Traveller A (Amritapuri) & B (Oachira)',
  },
  train: {
    code: '16305-ERS · COK → KYJ',
    label: 'Shared train corridor',
    detail: '12:00–14:30 · Shared Ernakulam → Kayamkulam before diverging',
  },
  split: {
    code: 'KYJ ⑂ AMR / OCR',
    label: 'Diverging final legs',
    detail: 'Traveller A heads to Amritapuri · Traveller B continues to Oachira',
  },
};

export const RouteCorridor3D: React.FC<RouteCorridor3DProps> = ({ paused }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<SegmentFocus>('all');
  const focusRef = useRef<SegmentFocus>('all');
  focusRef.current = focus;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 440;
    const height = 290;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 2.3, 6.2);
    camera.lookAt(0, 0.2, 0);

    const group = new THREE.Group();
    scene.add(group);

    const grid = new THREE.GridHelper(10, 14, 0x334155, 0x1e293b);
    grid.position.y = -0.6;
    group.add(grid);

    const pHYD = new THREE.Vector3(-3.0, -0.2, 0.2);
    const pCOK = new THREE.Vector3(-0.6, -0.2, 0.0);
    const pKYJ = new THREE.Vector3(1.6, -0.2, -0.1);
    const pAMR = new THREE.Vector3(3.1, -0.2, -1.1);
    const pOCR = new THREE.Vector3(3.1, -0.2, 1.0);

    const makeTube = (points: THREE.Vector3[], color: number, radius = 0.048) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const geo = new THREE.TubeGeometry(curve, 40, radius, 8, false);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
      });
      return new THREE.Mesh(geo, mat);
    };

    // Sky-slate flight arc HYD -> COK
    const flightTube = makeTube(
      [pHYD, new THREE.Vector3(-1.8, 1.45, 0.1), pCOK],
      0x60a5fa,
      0.052
    );
    // Signal Emerald rail spine COK -> KYJ
    const trainTube = makeTube(
      [pCOK, new THREE.Vector3(0.5, 0.08, -0.05), pKYJ],
      0x10b981,
      0.058
    );
    // Split branches KYJ -> Amritapuri (white) & KYJ -> Oachira (amber)
    const splitAmr = makeTube([pKYJ, pAMR], 0xe2e8f0, 0.038);
    const splitOcr = makeTube([pKYJ, pOCR], 0xf59e0b, 0.038);

    group.add(flightTube, trainTube, splitAmr, splitOcr);

    const nodePositions = [
      { pos: pHYD, color: 0x60a5fa },
      { pos: pCOK, color: 0x10b981 },
      { pos: pKYJ, color: 0x10b981 },
      { pos: pAMR, color: 0xe2e8f0 },
      { pos: pOCR, color: 0xf59e0b },
    ];
    nodePositions.forEach(({ pos, color }) => {
      const geo = new THREE.SphereGeometry(0.11, 16, 16);
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      group.add(mesh);
    });

    const pulseGeo = new THREE.SphereGeometry(0.095, 12, 12);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pulse = new THREE.Mesh(pulseGeo, pulseMat);
    group.add(pulse);

    const sharedCurve = new THREE.CatmullRomCurve3([
      pHYD,
      new THREE.Vector3(-1.8, 1.45, 0.1),
      pCOK,
      new THREE.Vector3(0.5, 0.08, -0.05),
      pKYJ,
    ]);

    let t = 0;
    let targetRotY = -0.18;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      targetRotY = nx * 0.65;
    };
    container.addEventListener('pointermove', onPointerMove);

    const animate = () => {
      const active = focusRef.current;
      (flightTube.material as THREE.MeshBasicMaterial).opacity =
        active === 'all' || active === 'flight' ? 1 : 0.18;
      (trainTube.material as THREE.MeshBasicMaterial).opacity =
        active === 'all' || active === 'train' ? 1 : 0.18;
      (splitAmr.material as THREE.MeshBasicMaterial).opacity =
        active === 'all' || active === 'split' ? 0.95 : 0.18;
      (splitOcr.material as THREE.MeshBasicMaterial).opacity =
        active === 'all' || active === 'split' ? 0.95 : 0.18;

      if (!paused && !prefersReduced) {
        t = (t + 0.0042) % 1;
        pulse.position.copy(sharedCurve.getPointAt(t));
        group.rotation.y += (targetRotY - group.rotation.y) * 0.05;
      } else {
        pulse.position.copy(sharedCurve.getPointAt(0.5));
      }

      renderer?.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener('pointermove', onPointerMove);
      renderer?.dispose();
    };
  }, [paused]);

  const meta = SEGMENT_META[focus];

  return (
    <div className="rounded-2xl border border-white/15 bg-[#0F172A] p-4 shadow-xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ScrambleDecode
          text={meta.code}
          triggerKey={focus}
          className="font-mono text-xs font-semibold text-emerald-400"
        />
        <span className="font-mono text-[11px] text-slate-400">
          3D Corridor Elevation
        </span>
      </div>

      <div
        ref={mountRef}
        className="h-[290px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0B1120]"
        aria-label="3D multi-modal elevation map showing Hyderabad to Kochi flight arc, Kochi to Kayamkulam rail spine, and diverging branches to Amritapuri and Oachira"
      />

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(['all', 'flight', 'train', 'split'] as SegmentFocus[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFocus(key)}
            className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium ${
              focus === key
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {key === 'all'
              ? 'All legs'
              : key === 'flight'
              ? 'Flight arc'
              : key === 'train'
              ? 'Rail spine'
              : 'Final split'}
          </button>
        ))}
      </div>

      <p className="mt-2.5 text-xs text-slate-300">
        <strong className="font-semibold text-white">{meta.label}:</strong>{' '}
        {meta.detail}
      </p>

      {/* Best Match Preview Footer */}
      <div className="mt-3.5 flex items-center justify-between gap-4 border-t border-white/10 pt-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
            Best match preview
          </p>
          <p className="mt-0.5 truncate font-display text-base font-semibold text-white">
            Ananya Nair
          </p>
          <p className="text-xs text-slate-400">
            2 of 3 legs shared · 265m overlap
          </p>
        </div>
        <div className="flex items-baseline gap-1 font-mono">
          <span className="text-4xl font-semibold leading-none tracking-tight text-emerald-400">
            85
          </span>
          <span className="text-xs text-slate-400">%</span>
        </div>
      </div>
    </div>
  );
};
