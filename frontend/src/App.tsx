import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { LogIn, LogOut, Moon, Pause, Play, Sun } from 'lucide-react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReduced } from './lib/gsap';
import { WaylineProvider, useWayline } from './context/WaylineContext';
import { LandingPage } from './pages/LandingPage';
import { PlannerPage } from './pages/PlannerPage';
import { HubsPage } from './pages/HubsPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { AuthPage } from './pages/AuthPage';
import { SafetySharePage } from './pages/SafetySharePage';

function AppShell({
  children,
  scenePaused,
  setScenePaused,
  theme,
  toggleTheme,
}: {
  children: ReactNode;
  scenePaused: boolean;
  setScenePaused: (v: boolean) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}) {
  const { pathname } = useLocation();
  const { savedJourneys, connections, user, logout } = useWayline();

  useEffect(() => {
    if (prefersReduced()) return;
    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const navItems = [
    { to: '/', label: 'Overview' },
    { to: '/plan', label: `Journey Planner (${savedJourneys.length})` },
    { to: '/hubs', label: 'Transfer Hubs' },
    { to: '/connections', label: `Connections (${connections.length})` },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-fg)] flex flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-6 h-16">
          <Link to="/" className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[var(--color-fg)]">
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-[var(--color-surface-2)] border border-[var(--color-line-strong)]">
              <span className="size-2 rounded-full bg-[var(--color-accent)]" />
            </span>
            <span>Wayline</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-surface-2)] text-[var(--color-accent)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-medium text-[var(--color-muted)]">
                  {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                >
                  <LogOut className="size-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] hover:brightness-105"
              >
                <LogIn className="size-3.5" /> Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
              title={theme === 'dark' ? 'Switch to Primer Daylight (Light)' : 'Switch to Midnight Signal (Dark)'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setScenePaused(!scenePaused)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
              title={scenePaused ? 'Resume 3D corridor' : 'Pause 3D corridor'}
              aria-label={scenePaused ? 'Resume 3D corridor' : 'Pause 3D corridor'}
            >
              {scenePaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--color-line)] bg-[var(--color-surface)]/50 py-6 text-xs text-[var(--color-faint)]">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-6">
          <p className="font-mono">
            Wayline · Multi-Modal Partial-Journey Coordination · FastAPI + SQLite / AWS Lambda
          </p>
          <p>Winter Hacks 2026 · Deterministic matching · Mutual-consent privacy</p>
        </div>
      </footer>
    </div>
  );
}

export function App() {
  const [scenePaused, setScenePaused] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'light';
    return (localStorage.getItem('wayline_theme') as 'dark' | 'light') || 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('wayline_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <BrowserRouter>
      <WaylineProvider>
        <AppShell
          scenePaused={scenePaused}
          setScenePaused={setScenePaused}
          theme={theme}
          toggleTheme={toggleTheme}
        >
          <Routes>
            <Route path="/" element={<LandingPage scenePaused={scenePaused} />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/plan" element={<PlannerPage />} />
            <Route path="/hubs" element={<HubsPage />} />
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="/safety/:shareId" element={<SafetySharePage />} />
          </Routes>
        </AppShell>
      </WaylineProvider>
    </BrowserRouter>
  );
}

export default App;
