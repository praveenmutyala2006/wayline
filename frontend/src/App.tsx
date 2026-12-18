import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Compass, LogOut, Pause, Play } from 'lucide-react';
import { WaylineProvider, useWayline } from './context/WaylineContext';
import { AuthPage } from './pages/AuthPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { HubsPage } from './pages/HubsPage';
import { LandingPage } from './pages/LandingPage';
import { PlannerPage } from './pages/PlannerPage';

gsap.registerPlugin(ScrollTrigger);

const Shell: React.FC = () => {
  const [motionPaused, setMotionPaused] = useState(false);
  const { user, logout, matches, connections } = useWayline();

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
    `px-3 py-1.5 text-xs font-medium sm:text-sm border-b-2 ${
      isActive
        ? 'border-[var(--color-accent)] text-[var(--color-text)] font-semibold'
        : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
    }`;

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[var(--color-accent)]" strokeWidth={1.75} />
            <span className="font-display text-base font-semibold tracking-tight text-[var(--color-text)]">
              Wayline
            </span>
          </NavLink>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-2">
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

            {user ? (
              <div className="ml-2 flex items-center gap-2 border-l border-[var(--color-border)] pl-3">
                <span className="hidden font-mono text-xs text-[var(--color-text)] sm:inline">
                  {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-white px-2 py-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <NavLink
                to="/auth"
                className="ml-2 rounded bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)]"
              >
                Sign in
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => setMotionPaused((p) => !p)}
              aria-label={motionPaused ? 'Resume 3D motion' : 'Pause 3D motion'}
              className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-white px-2 py-1 font-mono text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              {motionPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </nav>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<LandingPage motionPaused={motionPaused} />} />
        <Route path="/auth" element={<AuthPage />} />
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
