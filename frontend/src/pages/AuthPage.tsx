import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { DEMO_ACCOUNTS, useWayline } from '../context/WaylineContext';

export const AuthPage: React.FC = () => {
  const { loginWithCredentials, signupAccount } = useWayline();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('aarav@wayline.demo');
  const [password, setPassword] = useState('wayline-demo-2026');
  const [displayName, setDisplayName] = useState('');
  const [travellerTag, setTravellerTag] = useState('');
  const [safeContact, setSafeContact] = useState('');
  const [confirmAdult, setConfirmAdult] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithCredentials(email, password);
      } else {
        if (!confirmAdult) {
          setError('You must confirm you are 18+ to create an account.');
          setLoading(false);
          return;
        }
        await signupAccount({
          email,
          password,
          displayName,
          travellerTag: travellerTag || 'Traveller',
          safeContact,
          confirmAdult,
        });
      }
      navigate('/plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      await loginWithCredentials(demoEmail, 'wayline-demo-2026');
      navigate('/plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 border-b border-[var(--color-border)] pb-5">
        <p className="font-mono text-xs text-[var(--color-text-muted)]">Account &amp; Privacy</p>
        <h1 className="mt-1 font-serif-display text-3xl font-medium text-[var(--color-text)]">
          {mode === 'login' ? 'Sign in to Wayline' : 'Create your Wayline account'}
        </h1>
      </div>

      <div className="grid gap-8 md:grid-cols-[1.15fr_0.85fr]">
        <div className="border border-[var(--color-border)] bg-white p-6">
          <div className="mb-5 flex gap-2 border-b border-[var(--color-border)] pb-3">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold ${
                mode === 'login'
                  ? 'bg-[var(--color-text)] text-white'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setEmail('');
                setPassword('');
                setError('');
              }}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold ${
                mode === 'signup'
                  ? 'bg-[var(--color-text)] text-white'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              Create account (18+)
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 border-l-4 border-[var(--color-danger)] bg-[var(--color-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="auth-tag" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                    Campus or traveller role
                  </label>
                  <input
                    id="auth-tag"
                    type="text"
                    placeholder="e.g. B.Tech · Amritapuri"
                    value={travellerTag}
                    onChange={(e) => setTravellerTag(e.target.value)}
                    className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="auth-contact" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                    Safe contact handle (hidden until mutual accept)
                  </label>
                  <input
                    id="auth-contact"
                    type="text"
                    required
                    placeholder="e.g. Telegram: @yourhandle · Meet at Gate 1"
                    value={safeContact}
                    onChange={(e) => setSafeContact(e.target.value)}
                    className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="auth-pass" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                Password
              </label>
              <input
                id="auth-pass"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-2 text-sm"
              />
            </div>

            {mode === 'signup' && (
              <div className="flex items-start gap-2.5 border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-xs text-[var(--color-text-muted)]">
                <input
                  id="auth-age"
                  type="checkbox"
                  required
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]"
                />
                <label htmlFor="auth-age">
                  I confirm I am <strong className="text-[var(--color-text)]">18+ years old</strong>.
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded bg-[var(--color-accent)] py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="mb-2.5 flex items-center gap-2">
              <Lock className="h-4 w-4 text-[var(--color-accent)]" />
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Quick demo sign-in
              </h2>
            </div>
            <p className="mb-3 text-xs text-[var(--color-text-muted)]">
              Sign in as Aarav to send a request, then sign in as Ananya to accept and
              unlock her contact handle.
            </p>
            <div className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] bg-white">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--color-surface)]"
                >
                  <div>
                    <div className="font-semibold text-[var(--color-text)]">{acc.name}</div>
                    <div className="font-mono text-[11px] text-[var(--color-text-muted)]">{acc.email}</div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--color-accent)]">
                    Sign in →
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--color-success)]" />
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Privacy guarantee
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              Passwords are salted and hashed with PBKDF2-HMAC-SHA256. Match results and
              pending requests never expose your email or safe contact handle.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
};
