import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Compass, Pause, Play } from 'lucide-react';
import { WaylineProvider, useWayline } from './context/WaylineContext';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { HubsPage } from './pages/HubsPage';
import { LandingPage } from './pages/LandingPage';
import { PlannerPage } from './pages/PlannerPage';

gsap.registerPlugin(ScrollTrigger);

const Shell: React.FC = () => {
  const [motionPaused, setMotionPaused] = useState(false);
  const { matches, connections } = useWayline();

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || motionPaused) return;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const rafTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(rafTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(rafTick);
      lenis.destroy();
    };
  }, [motionPaused]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-xs font-medium sm:text-sm ${
      isActive
        ? 'bg-white text-[#162032]'
        : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#162032]">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#162032]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-emerald-400" strokeWidth={1.75} />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Wayline
            </span>
          </NavLink>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <NavLink to="/" end className={navLinkClass}>
              Overview
            </NavLink>
            <NavLink to="/plan" className={navLinkClass}>
              Journey Planner{matches.length > 0 ? ` (${matches.length})` : ''}
            </NavLink>
            <NavLink to="/hubs" className={navLinkClass}>
              Transfer Hubs
            </NavLink>
            <NavLink to="/connections" className={navLinkClass}>
              Connections{connections.length > 0 ? ` (${connections.length})` : ''}
            </NavLink>

            <button
              type="button"
              onClick={() => setMotionPaused((p) => !p)}
              aria-label={motionPaused ? 'Resume 3D motion' : 'Pause 3D motion'}
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-xs text-slate-300 hover:text-white"
            >
              {motionPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">
                {motionPaused ? 'Resume 3D' : 'Pause 3D'}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<LandingPage motionPaused={motionPaused} />} />
        <Route path="/plan" element={<PlannerPage />} />
        <Route path="/hubs" element={<HubsPage />} />
        <Route path="/connections" element={<ConnectionsPage />} />
      </Routes>
    </div>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <WaylineProvider>
        <Shell />
      </WaylineProvider>
    </BrowserRouter>
  );
}

export default App;
