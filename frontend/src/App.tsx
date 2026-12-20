import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Bell, LogIn, LogOut, Moon, Sun, User } from 'lucide-react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReduced } from './lib/gsap';
import { WaylineProvider, useWayline } from './context/WaylineContext';
import { LandingPage } from './pages/LandingPage';
import { PlannerPage } from './pages/PlannerPage';
import { HubsPage } from './pages/HubsPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { AuthPage } from './pages/AuthPage';
import { SafetySharePage } from './pages/SafetySharePage';
import { ProfilePage } from './pages/ProfilePage';
import { WaylineLogo } from './components/WaylineLogo';

function AppShell({
  children,
  theme,
  toggleTheme,
}: {
  children: ReactNode;
  theme: 'dark' | 'light';
  toggleTheme: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { savedJourneys, connections, user, logout } = useWayline();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notifOpen]);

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
    setNotifOpen(false);
  }, [pathname]);

  const incomingRequests = user
    ? connections.filter((c) => c.receiverId === user.userId && c.status === 'pending')
    : [];
  const acceptedConnections = user
    ? connections.filter((c) => c.status === 'accepted')
    : [];
  const declinedConnections = user
    ? connections.filter((c) => c.requesterId === user.userId && c.status === 'declined')
    : [];
  const notifications = [
    ...incomingRequests.map((c) => ({
      id: c.connectionId,
      text: `${c.requesterHandle || c.requesterName} wants to share ${c.matchedSegment.from} → ${c.matchedSegment.to}`,
    })),
    ...acceptedConnections
      .filter((c) => c.requesterId === user?.userId)
      .map((c) => ({
        id: `${c.connectionId}-acc`,
        text: `${c.receiverHandle || c.receiverName} accepted your request`,
      })),
    ...declinedConnections.map((c) => ({
      id: `${c.connectionId}-dec`,
      text: `${c.receiverHandle || c.receiverName} declined your request for ${c.matchedSegment.from} → ${c.matchedSegment.to}`,
    })),
  ];

  const activeBadgeCount = acceptedConnections.length + incomingRequests.length;

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/plan', label: savedJourneys.length ? `My trips (${savedJourneys.length})` : 'My trips' },
    { to: '/hubs', label: 'Travel tips' },
    {
      to: '/connections',
      label: activeBadgeCount ? `Connections (${activeBadgeCount})` : 'Connections',
      hasAlert: incomingRequests.length > 0,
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
                      aria-label="Pending incoming requests"
                      className="size-1.5 rounded-full bg-[var(--color-accent)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div ref={notifRef} className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Notifications"
                  className="relative inline-flex items-center justify-center rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] p-1.5 text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                >
                  <Bell className="size-3.5" />
                  {notifications.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-[var(--color-accent)] font-mono text-[10px] font-bold text-[var(--color-on-accent)]">
                      {notifications.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-10 z-50 w-72 rounded-[14px] border border-[var(--color-line-strong)] bg-[var(--color-bg)] p-3 shadow-xl space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)]">
                      Notifications
                    </p>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--color-muted)] py-2">No new notifications.</p>
                    ) : (
                      <ul className="divide-y divide-[var(--color-line)] max-h-56 overflow-y-auto">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate('/connections');
                              }}
                              className="w-full py-2 text-left text-xs text-[var(--color-fg)] hover:text-[var(--color-accent)]"
                            >
                              {n.text}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <Link
                  to="/profile"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-xs font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)]"
                  title="Profile & settings"
                >
                  <User className="size-3.5 text-[var(--color-accent)]" />
                  {user.publicHandle || '@traveller'}
                </Link>

                <button
                  type="button"
                  onClick={() => setConfirmSignOut(true)}
                  title="Sign out"
                  aria-label="Sign out"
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
              onClick={(e) => toggleTheme(e)}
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
                  navigate('/auth');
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

  const toggleTheme = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!doc.startViewTransition || reduced || !e) {
      setTheme(nextTheme);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      document.documentElement.dataset.theme = nextTheme;
      localStorage.setItem('wayline_theme', nextTheme);
      setTheme(nextTheme);
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  };

  return (
    <BrowserRouter>
      <WaylineProvider>
        <AppShell theme={theme} toggleTheme={toggleTheme}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/profile" element={<ProfilePage />} />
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
