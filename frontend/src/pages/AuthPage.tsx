import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { SpotlightCard } from '../components/ReactBits';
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
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 border-b border-[#DDE3EC] pb-6">
        <p className="font-mono text-xs text-[#526075]">Account &amp; Privacy</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#162032]">
          {mode === 'login' ? 'Sign in to Wayline' : 'Create your Wayline account'}
        </h1>
        <p className="mt-2 text-sm text-[#526075]">
          Your safe contact handle stays hidden from all travellers until both sides
          mutually accept a connection request.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-[1.15fr_0.85fr]">
        <SpotlightCard className="p-6">
          <div className="mb-5 flex gap-2 border-b border-[#DDE3EC] pb-3">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                mode === 'login'
                  ? 'bg-[#162032] text-white'
                  : 'text-[#526075] hover:text-[#162032]'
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
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                mode === 'signup'
                  ? 'bg-[#162032] text-white'
                  : 'text-[#526075] hover:text-[#162032]'
              }`}
            >
              Create account (18+)
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-[#526075]">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-tag" className="mb-1 block text-xs font-medium text-[#526075]">
                    Campus or traveller role
                  </label>
                  <input
                    id="auth-tag"
                    type="text"
                    placeholder="e.g. B.Tech · Amritapuri"
                    value={travellerTag}
                    onChange={(e) => setTravellerTag(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-contact" className="mb-1 block text-xs font-medium text-[#526075]">
                    Safe contact / meetup note (hidden until mutual accept)
                  </label>
                  <input
                    id="auth-contact"
                    type="text"
                    required
                    placeholder="e.g. Telegram: @yourhandle · Meet at Gate 1"
                    value={safeContact}
                    onChange={(e) => setSafeContact(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[#526075]">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
              />
            </div>

            <div>
              <label htmlFor="auth-pass" className="mb-1 block text-xs font-medium text-[#526075]">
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
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
              />
            </div>

            {mode === 'signup' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-2.5 text-xs text-[#526075]">
                <input
                  id="auth-age"
                  type="checkbox"
                  required
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#0D6E52]"
                />
                <label htmlFor="auth-age" className="leading-relaxed">
                  I confirm I am <strong className="text-[#162032]">18+ years old</strong>.
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#0D6E52] py-2.5 text-sm font-semibold text-white hover:bg-[#0b5c45] disabled:opacity-60"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </button>
          </form>
        </SpotlightCard>

        <div className="space-y-4">
          <SpotlightCard className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#0D6E52]" />
              <h2 className="font-display text-sm font-semibold text-[#162032]">
                Quick demo sign-in (test mutual accept)
              </h2>
            </div>
            <p className="mb-3 text-xs text-[#526075]">
              Sign in as Aarav to send a connection request, then sign in as Ananya to
              accept it and unlock her private contact handle.
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-2 text-left text-xs hover:border-[#0D6E52]"
                >
                  <div>
                    <div className="font-semibold text-[#162032]">{acc.name}</div>
                    <div className="font-mono text-[11px] text-[#526075]">{acc.email}</div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#0D6E52]">
                    Sign in →
                  </span>
                </button>
              ))}
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0D6E52]" />
              <h2 className="font-display text-sm font-semibold text-[#162032]">
                Privacy guarantee
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[#526075]">
              Passwords are salted and hashed with PBKDF2-HMAC-SHA256. Match results and
              pending requests never expose your email or safe contact handle.
            </p>
          </SpotlightCard>
        </div>
      </div>
    </main>
  );
};
