import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import { DEMO_ACCOUNTS, useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';

const FALLBACK_TAGS = ['@blue_elephant24', '@pink_panther51', '@amber_tiger19', '@mint_dolphin82'];
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: { client_id: string; callback: (res: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
        oauth2?: {
          initTokenClient: (opts: {
            client_id: string;
            scope: string;
            callback: (res: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

function isValidPhone(raw: string): boolean {
  const digits = raw.trim().replace(/[\s\-()]/g, '');
  return /^\+?[1-9]\d{9,14}$/.test(digits);
}

function computeAgeFromDob(dob: string): number | null {
  if (!dob) return null;
  const parts = dob.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  const today = new Date();
  let age = today.getFullYear() - y;
  const mDiff = (today.getMonth() + 1) - m;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age;
}

export function AuthPage() {
  const navigate = useNavigate();
  const { loginWithCredentials, googleSignIn, signupAccount, user } = useWayline();
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [publicHandle, setPublicHandle] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [travellerTag, setTravellerTag] = useState('Intercity traveller');
  const [safeContact, setSafeContact] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [confirmAdult, setConfirmAdult] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Official Google OAuth credential waiting for 18+ DOB & @tag setup
  const [pendingGoogleCredential, setPendingGoogleCredential] = useState<string | null>(null);
  const [gHandle, setGHandle] = useState('');
  const [gPhone, setGPhone] = useState('');
  const [gDob, setGDob] = useState('');
  const [gConfirmAdult, setGConfirmAdult] = useState(false);
  const [gError, setGError] = useState('');
  const [gAgeVerified, setGAgeVerified] = useState(false);

  const verifyAgeWithGoogle = (target: 'signup' | 'googleModal') => {
    if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.oauth2) {
      const msg = 'Google age verification requires Google OAuth to load. Enter your date of birth below.';
      if (target === 'signup') setError(msg);
      else setGError(msg);
      return;
    }
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/user.birthday.read',
      callback: async (resp) => {
        if (resp.error || !resp.access_token) {
          const msg = 'Google birthday permission was declined. Enter your date of birth manually.';
          if (target === 'signup') setError(msg);
          else setGError(msg);
          return;
        }
        try {
          const verified = await waylineApi.googleVerifyAge(resp.access_token);
          if (verified.isAdult) {
            if (target === 'signup') {
              setDob(verified.dob);
              setConfirmAdult(true);
              setError('');
            } else {
              setGDob(verified.dob);
              setGConfirmAdult(true);
              setGError('');
            }
            setGAgeVerified(true);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not verify age from Google.';
          if (target === 'signup') setError(msg);
          else setGError(msg);
        }
      },
    });
    client.requestAccessToken();
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleBtnRef.current) return;
    const renderGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (res) => {
          setGError('');
          setError('');
          setLoading(true);
          try {
            const result = await googleSignIn({ credential: res.credential });
            if (!result.needsSetup) {
              navigate('/plan');
              return;
            }
            setGDob('');
            setGConfirmAdult(false);
            setGHandle('');
            setGPhone('');
            setPendingGoogleCredential(res.credential);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Google sign-in failed.');
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'medium',
        text: mode === 'login' ? 'signin_with' : 'signup_with',
      });
    };
    if (window.google?.accounts?.id) {
      renderGoogle();
      return;
    }
    if (document.getElementById('google-gsi-client')) return;
    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderGoogle;
    document.head.appendChild(script);
  }, [mode]);

  const handleSuggestTag = async () => {
    setSuggesting(true);
    try {
      const res = await waylineApi.suggestHandle();
      if (res.suggestions?.length) {
        setSuggestions(res.suggestions);
        setPublicHandle(res.suggestions[0]);
      }
    } catch {
      const pick = FALLBACK_TAGS[Math.floor(Math.random() * FALLBACK_TAGS.length)];
      setSuggestions(FALLBACK_TAGS.slice(0, 3));
      setPublicHandle(pick);
    } finally {
      setSuggesting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithCredentials(email, password);
      } else {
        if (!isValidPhone(safeContact)) {
          setError('Enter a valid phone number (10 digits or +country code, e.g. +91 98765 43210).');
          setLoading(false);
          return;
        }
        const computedAge = computeAgeFromDob(dob);
        if (computedAge === null || computedAge < 18 || !confirmAdult) {
          setError('Enter your date of birth and confirm you are 18 or older.');
          setLoading(false);
          return;
        }
        await signupAccount({
          displayName,
          publicHandle: publicHandle || undefined,
          email,
          password,
          travellerTag,
          safeContact: safeContact.trim(),
          confirmAdult,
          age: computedAge,
          dob,
          gender: gender || undefined,
        });
      }
      navigate('/plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleDobSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleCredential) return;
    setGError('');
    if (gPhone.trim() && !isValidPhone(gPhone)) {
      setGError('Enter a valid phone number (10 digits or +country code, e.g. +91 98765 43210).');
      return;
    }
    const computedAge = computeAgeFromDob(gDob);
    if (computedAge === null || computedAge < 18 || !gConfirmAdult) {
      setGError('Enter your date of birth and confirm you are 18 or older.');
      return;
    }
    setLoading(true);
    try {
      await googleSignIn({
        credential: pendingGoogleCredential,
        dob: gDob,
        confirmAdult: gConfirmAdult,
        publicHandle: gHandle.trim() || undefined,
        safeContact: gPhone.trim() || undefined,
      });
      setPendingGoogleCredential(null);
      navigate('/plan');
    } catch (err) {
      setGError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      await loginWithCredentials(demoEmail, 'wayline-demo-2026');
      navigate('/plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const liveAge = computeAgeFromDob(dob);

  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12 grid gap-8 lg:grid-cols-[1fr_340px] items-start">
      <section className="depth relative rounded-[18px] bg-[var(--color-surface)] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold ${
                mode === 'login'
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]'
              }`}
            >
              <LogIn className="size-3.5" /> Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold ${
                mode === 'signup'
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]'
              }`}
            >
              <UserPlus className="size-3.5" /> Create account
            </button>
          </div>

          {GOOGLE_CLIENT_ID ? (
            <div ref={googleBtnRef} />
          ) : (
            <span className="font-mono text-[11px] text-[var(--color-faint)]">
              Google OAuth ready (set VITE_GOOGLE_CLIENT_ID)
            </span>
          )}
        </div>

        {user && (
          <div className="rounded-[12px] border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 px-4 py-3 text-xs text-[var(--color-success)]">
            Signed in as <strong className="font-mono">{user.publicHandle}</strong> ({user.email}).
          </div>
        )}

        {error && (
          <div className="rounded-[12px] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-3 text-xs text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-mono text-[11px] uppercase text-[var(--color-faint)]">
                    Public pseudonym @tag (shown to everyone)
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestTag}
                    disabled={suggesting}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                  >
                    <RefreshCw className={`size-3 ${suggesting ? 'animate-spin' : ''}`} />
                    Suggest tag
                  </button>
                </div>
                <input
                  required
                  value={publicHandle}
                  onChange={(e) => setPublicHandle(e.target.value)}
                  placeholder="@blue_elephant24"
                  className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
                />
                {suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setPublicHandle(s)}
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                          publicHandle === s
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                            : 'border-[var(--color-line-strong)] bg-[var(--color-bg)] text-[var(--color-muted)] hover:text-[var(--color-fg)]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                    Full name (private until accepted)
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                    Travel style
                  </label>
                  <input
                    value={travellerTag}
                    onChange={(e) => setTravellerTag(e.target.value)}
                    placeholder="e.g. Weekend rail commuter"
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Password</label>
            <input
              type="password"
              required
              minLength={mode === 'signup' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
            />
          </div>

          {mode === 'signup' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                    Date of birth (18+ required)
                  </label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
                  />
                  {liveAge !== null && (
                    <p className={`mt-1 font-mono text-[10px] ${liveAge >= 18 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                      {liveAge >= 18 ? `Verified ${liveAge} yrs (18+)` : `Under 18 (${liveAge} yrs)`}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                    Gender (optional)
                  </label>
                  <input
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                    Phone number (hidden)
                  </label>
                  <input
                    type="tel"
                    required
                    value={safeContact}
                    onChange={(e) => setSafeContact(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                  <input
                    type="checkbox"
                    checked={confirmAdult}
                    onChange={(e) => setConfirmAdult(e.target.checked)}
                    className="accent-[var(--color-accent)]"
                  />
                  I confirm my date of birth is accurate and I am 18 or older.
                  {gAgeVerified && (
                    <span className="font-mono text-[10px] text-[var(--color-success)]">(Google verified)</span>
                  )}
                </label>
                {GOOGLE_CLIENT_ID && (
                  <button
                    type="button"
                    onClick={() => verifyAgeWithGoogle('signup')}
                    className="font-mono text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                  >
                    Verify 18+ via Google
                  </button>
                )}
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-[10px] bg-[var(--color-accent)] py-2.5 text-sm font-semibold text-[var(--color-on-accent)] hover:brightness-105 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
      </section>

      <aside className="space-y-4">
        <div className="depth relative rounded-[18px] bg-[var(--color-surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--color-fg)]">Demo accounts</h2>
          <p className="text-xs text-[var(--color-muted)]">
            Sign in with a sample account to test trips, matches, and connection requests.
          </p>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => quickLogin(acc.email)}
                className="w-full rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-left hover:border-[var(--color-accent)]"
              >
                <p className="font-mono text-xs font-semibold text-[var(--color-fg)]">{acc.handle}</p>
                <p className="text-[11px] text-[var(--color-faint)] mt-0.5">{acc.tag}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[16px] border border-[var(--color-line)] bg-[var(--color-surface)]/50 p-4 text-xs text-[var(--color-muted)] space-y-1.5">
          <p className="flex items-center gap-1.5 font-semibold text-[var(--color-fg)]">
            <ShieldCheck className="size-4 text-[var(--color-success)]" /> Privacy by default
          </p>
          <p>
            Only your pseudonym <span className="font-mono">@tag</span> is shown in search results. Your name and contact handle stay hidden until both people accept a request.
          </p>
        </div>
      </aside>

      {pendingGoogleCredential && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-dob-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleGoogleDobSubmit}
            className="w-full max-w-sm rounded-[16px] border border-[var(--color-line-strong)] bg-[var(--color-bg)] p-6 shadow-xl space-y-4"
          >
            <h2 id="google-dob-title" className="text-base font-semibold text-[var(--color-fg)]">
              Finish setting up your profile
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              Choose your public pseudonym <span className="font-mono">@tag</span> and verify you are 18 or older. You can edit your <span className="font-mono">@tag</span> anytime in Profile.
            </p>
            {gError && (
              <p className="rounded-lg bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]">
                {gError}
              </p>
            )}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-mono text-[11px] uppercase text-[var(--color-faint)]">
                  Public @tag
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await waylineApi.suggestHandle();
                      if (res.suggestions?.[0]) setGHandle(res.suggestions[0]);
                    } catch {
                      setGHandle(FALLBACK_TAGS[Math.floor(Math.random() * FALLBACK_TAGS.length)]);
                    }
                  }}
                  className="font-mono text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                >
                  Suggest tag
                </button>
              </div>
              <input
                value={gHandle}
                onChange={(e) => setGHandle(e.target.value)}
                placeholder="@blue_elephant24 (optional)"
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                Phone number (hidden until mutual accept)
              </label>
              <input
                type="tel"
                value={gPhone}
                onChange={(e) => setGPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)]">
                Date of birth
              </label>
              {GOOGLE_CLIENT_ID && (
                <button
                  type="button"
                  onClick={() => verifyAgeWithGoogle('googleModal')}
                  className="font-mono text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                >
                  Check Google birthday
                </button>
              )}
            </div>
            <div>
              <input
                type="date"
                required
                value={gDob}
                onChange={(e) => setGDob(e.target.value)}
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
              <input
                type="checkbox"
                checked={gConfirmAdult}
                onChange={(e) => setGConfirmAdult(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              I confirm I am 18 or older.
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingGoogleCredential(null)}
                className="rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2 text-xs font-medium text-[var(--color-fg)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[var(--color-on-accent)]"
              >
                {loading ? 'Verifying...' : 'Continue'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
