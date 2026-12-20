import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { LogIn, LogOut, Moon, Sun } from 'lucide-react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReduced } from './lib/gsap';
import { WaylineProvider, useWayline } from './context/WaylineContext';
import { LandingPage } from './pages/LandingPage';
import { PlannerPage } from './pages/PlannerPage';
import { HubsPage } from './pages/HubsPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { AuthPage } from './pages/AuthPage';
import { SafetySharePage } from './pages/SafetySharePage';
import { WaylineLogo } from './components/WaylineLogo';

function AppShell({
  children,
  theme,
  toggleTheme,
}: {
  children: ReactNode;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}) {
  const { pathname } = useLocation();
  const { savedJourneys, connections, user, logout } = useWayline();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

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

  const pendingIncomingCount = user
    ? connections.filter((c) => c.receiverId === user.userId && c.status === 'pending').length
    : 0;
  const acceptedCount = user
    ? connections.filter((c) => c.status === 'accepted').length
    : 0;
  const activeBadgeCount = pendingIncomingCount + acceptedCount;

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/plan', label: savedJourneys.length ? `My trips (${savedJourneys.length})` : 'My trips' },
    { to: '/hubs', label: 'Travel tips' },
    {
      to: '/connections',
      label: activeBadgeCount ? `Connections (${activeBadgeCount})` : 'Connections',
      hasAlert: pendingIncomingCount > 0,
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-fg)] flex flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-6 h-16">
          <Link to="/" className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[var(--color-fg)]">
            <WaylineLogo className="size-7" />
            <span>Wayline</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-surface-2)] text-[var(--color-accent)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface)]'
                  }`}
                >
                  {item.label}
                  {item.hasAlert && (
                    <span
                      aria-label="New connection requests"
                      className="size-1.5 rounded-full bg-[var(--color-accent)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline font-mono text-xs font-medium text-[var(--color-muted)]">
                  {user.publicHandle || '@traveller'}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(true)}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:border-[var(--color-fg)]/30"
                >
                  <LogOut className="size-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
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
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--color-line)] bg-[var(--color-surface)]/50 py-6 text-xs text-[var(--color-faint)]">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-6">
          <p className="font-mono">Wayline · Share part of the trip</p>
          <p>18+ only · Contact details stay hidden until both people accept</p>
        </div>
      </footer>

      {confirmSignOut && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-[16px] border border-[var(--color-line-strong)] bg-[var(--color-bg)] p-6 shadow-xl space-y-4">
            <h2 id="signout-title" className="text-base font-semibold text-[var(--color-fg)]">
              Sign out of Wayline?
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              Your saved trips and connection requests will stay in your account for when you return.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSignOut(false)}
                className="rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2 text-xs font-medium text-[var(--color-fg)] hover:bg-[var(--color-surface-2)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  setConfirmSignOut(false);
                }}
                className="rounded-[10px] bg-[var(--color-danger)] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function App() {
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
        <AppShell theme={theme} toggleTheme={toggleTheme}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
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
