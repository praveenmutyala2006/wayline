import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

type RouteLayer = 'all' | 'flight' | 'rail' | 'split';

interface RouteCorridor3DProps {
  paused: boolean;
  compact?: boolean;
  tripALabel?: string;
  tripBLabel?: string;
  hubLabel?: string;
}

const LAYER_LABELS: { id: RouteLayer; label: string }[] = [
  { id: 'all', label: 'All legs' },
  { id: 'flight', label: 'Leg 1' },
  { id: 'rail', label: 'Leg 2' },
  { id: 'split', label: 'Final split' },
];

export function RouteCorridor3D({
  paused,
  compact = false,
  tripALabel = 'Trip A · London → Annecy',
  tripBLabel = 'Trip B · London → Marseille',
  hubLabel = 'Paris hub',
}: RouteCorridor3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  const [layer, setLayer] = useState<RouteLayer>('all');
  const layerRef = useRef<RouteLayer>('all');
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

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    layerRef.current = layer;
  }, [layer]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 540;
    const height = container.clientHeight || 360;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0.4, 2.35, 6.2);
    camera.lookAt(0, 0.25, 0);

    const group = new THREE.Group();
    scene.add(group);

    // Subtle railway coordinate grid floor
    const grid = new THREE.GridHelper(
      9.2,
      18,
      isLight ? 0xd0d7de : 0x30363d,
      isLight ? 0xeaeef2 : 0x161b22
    );
    grid.position.y = -0.85;
    group.add(grid);

    const accentA = isLight ? 0x0550ae : 0x58a6ff;
    const accentB = isLight ? 0x1a7f37 : 0x3fb950;
    const hubAccent = isLight ? 0x9a6700 : 0xd29922;

    const nodes = [
      { pos: new THREE.Vector3(-2.6, 0.2, 0.7), color: accentA },   // Hyderabad
      { pos: new THREE.Vector3(-0.35, 0.55, 0.15), color: accentA }, // Kochi hub
      { pos: new THREE.Vector3(1.55, 0.15, -0.3), color: accentB }, // Kayamkulam
      { pos: new THREE.Vector3(2.55, 0.05, 0.35), color: accentA }, // Amritapuri (A)
      { pos: new THREE.Vector3(2.5, 0.05, -0.95), color: accentB }, // Oachira (B)
    ];

    const flightCurve = new THREE.CatmullRomCurve3([
      nodes[0].pos,
      new THREE.Vector3(-1.45, 1.48, 0.42),
      nodes[1].pos,
    ]);
    const railCurve = new THREE.CatmullRomCurve3([
      nodes[1].pos,
      new THREE.Vector3(0.6, 0.28, -0.05),
      nodes[2].pos,
    ]);
    const splitCurveA = new THREE.CatmullRomCurve3([
      nodes[2].pos,
      new THREE.Vector3(2.05, 0.12, 0.05),
      nodes[3].pos,
    ]);
    const splitCurveB = new THREE.CatmullRomCurve3([
      nodes[2].pos,
      new THREE.Vector3(2.0, 0.1, -0.65),
      nodes[4].pos,
    ]);

    const matFlight = new THREE.MeshBasicMaterial({ color: accentA, transparent: true, opacity: 0.92 });
    const matRail = new THREE.MeshBasicMaterial({ color: accentB, transparent: true, opacity: 0.92 });
    const matSplitA = new THREE.MeshBasicMaterial({ color: accentA, transparent: true, opacity: 0.65 });
    const matSplitB = new THREE.MeshBasicMaterial({ color: accentB, transparent: true, opacity: 0.65 });

    const flightMesh = new THREE.Mesh(new THREE.TubeGeometry(flightCurve, 44, 0.042, 10, false), matFlight);
    const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 36, 0.042, 10, false), matRail);
    const splitMeshA = new THREE.Mesh(new THREE.TubeGeometry(splitCurveA, 22, 0.03, 8, false), matSplitA);
    const splitMeshB = new THREE.Mesh(new THREE.TubeGeometry(splitCurveB, 22, 0.03, 8, false), matSplitB);

    group.add(flightMesh, railMesh, splitMeshA, splitMeshB);

    nodes.forEach((n, idx) => {
      const radius = idx === 1 ? 0.105 : 0.072;
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 18, 18),
        new THREE.MeshBasicMaterial({ color: n.color })
      );
      sphere.position.copy(n.pos);
      group.add(sphere);

      if (idx === 1 || idx === 2) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.14, 0.17, 32),
          new THREE.MeshBasicMaterial({
            color: idx === 1 ? accentA : hubAccent,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.65,
          })
        );
        ring.position.copy(n.pos);
        ring.rotation.x = -Math.PI / 2;
        group.add(ring);
      }
    });

    const pulseA = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 14, 14),
      new THREE.MeshBasicMaterial({ color: accentA })
    );
    const pulseB = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 14, 14),
      new THREE.MeshBasicMaterial({ color: accentB })
    );
    group.add(pulseA, pulseB);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 540;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let t = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!pausedRef.current) {
        t += 0.0085;
      }

      const activeLayer = layerRef.current;
      matFlight.opacity = activeLayer === 'all' || activeLayer === 'flight' ? 0.95 : 0.14;
      matRail.opacity = activeLayer === 'all' || activeLayer === 'rail' ? 0.95 : 0.14;
      matSplitA.opacity = activeLayer === 'all' || activeLayer === 'split' ? 0.72 : 0.12;
      matSplitB.opacity = activeLayer === 'all' || activeLayer === 'split' ? 0.72 : 0.12;

      const u = (t * 0.42) % 1;
      if (u < 0.45) {
        pulseA.position.copy(flightCurve.getPointAt(u / 0.45));
      } else if (u < 0.8) {
        pulseA.position.copy(railCurve.getPointAt((u - 0.45) / 0.35));
      } else {
        pulseA.position.copy(splitCurveA.getPointAt((u - 0.8) / 0.2));
      }

      const v = (t * 0.42 + 0.18) % 1;
      if (v < 0.45) {
        pulseB.position.copy(flightCurve.getPointAt(v / 0.45));
      } else if (v < 0.8) {
        pulseB.position.copy(railCurve.getPointAt((v - 0.45) / 0.35));
      } else {
        pulseB.position.copy(splitCurveB.getPointAt((v - 0.8) / 0.2));
      }

      const targetRotY = Math.sin(t * 0.4) * 0.16 + pointerX * 0.2;
      const targetRotX = 0.04 + pointerY * 0.08;
      group.rotation.y += (targetRotY - group.rotation.y) * 0.06;
      group.rotation.x += (targetRotX - group.rotation.x) * 0.06;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [isLight]);

  return (
    <div className="relative flex flex-col">
      <div className="relative overflow-hidden bg-[var(--color-surface)]">
        <div aria-hidden className="grid-lines pointer-events-none absolute inset-0" />
        <div
          ref={containerRef}
          className={`relative w-full ${
            compact ? 'h-[260px]' : 'h-[320px] sm:h-[360px]'
          }`}
          aria-label={`Interactive 3D route preview for ${tripALabel} and ${tripBLabel}`}
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
        <p className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
          <span aria-hidden className="size-2 rounded-full bg-[var(--color-accent-2)]" />
          {tripBLabel}
        </p>
        <p className="hidden items-center gap-2 font-mono text-[11px] text-[var(--color-faint)] sm:flex">
          {hubLabel}
          <span aria-hidden className="size-1.5 rounded-full bg-[var(--color-accent-3)]" />
        </p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-11 flex items-end justify-between gap-3 px-4">
        <p className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
          <span aria-hidden className="size-2 rounded-full bg-[var(--color-accent)]" />
          {tripALabel}
        </p>
        <p className="hidden font-mono text-[11px] text-[var(--color-faint)] sm:block">
          Shared route legs
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-line)] bg-[var(--color-surface-2)] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {LAYER_LABELS.map((item) => {
            const active = layer === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLayer(item.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                    : 'text-[var(--color-muted)] hover:bg-[var(--color-raised)] hover:text-[var(--color-fg)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[11px] text-[var(--color-faint)]">
          {paused ? 'Paused' : 'Live 3D'}
        </span>
      </div>
    </div>
  );
}
