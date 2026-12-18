import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogIn, UserPlus } from 'lucide-react';
import { DEMO_ACCOUNTS, useWayline } from '../context/WaylineContext';

export function AuthPage() {
  const navigate = useNavigate();
  const { loginWithCredentials, signupAccount, user } = useWayline();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [publicHandle, setPublicHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [travellerTag, setTravellerTag] = useState('B.Tech · Amritapuri');
  const [safeContact, setSafeContact] = useState('');
  const [age, setAge] = useState(21);
  const [gender, setGender] = useState('');
  const [confirmAdult, setConfirmAdult] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithCredentials(email, password);
      } else {
        if (!confirmAdult || age < 18) {
          setError('You must be 18+ years old.');
          setLoading(false);
          return;
        }
        await signupAccount({
          displayName,
          publicHandle: publicHandle || undefined,
          email,
          password,
          travellerTag,
          safeContact: safeContact || email,
          confirmAdult,
          age,
          gender: gender || undefined,
        });
      }
      navigate('/plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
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

  return (
    <div className="mx-auto max-w-[1000px] px-6 py-12 grid gap-8 lg:grid-cols-[1fr_360px] items-start">
      <section className="depth relative rounded-[18px] bg-[var(--color-surface)] p-6 space-y-6">
        <div className="flex gap-2 border-b border-[var(--color-line)] pb-4">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]'
            }`}
          >
            <LogIn className="size-3.5" /> Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]'
            }`}
          >
            <UserPlus className="size-3.5" /> Create account (18+)
          </button>
        </div>

        {user && (
          <div className="rounded-[12px] border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 px-4 py-3 text-xs text-[var(--color-success)]">
            Currently signed in as <strong>{user.displayName}</strong> ({user.email}).
          </div>
        )}

        {error && (
          <div className="rounded-[12px] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-3 text-xs text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                  Public @tag (Unique)
                </label>
                <input
                  required
                  value={publicHandle}
                  onChange={(e) => setPublicHandle(e.target.value)}
                  placeholder="@aarav_hyd"
                  className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Full name</label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Role / campus</label>
                <input
                  value={travellerTag}
                  onChange={(e) => setTravellerTag(e.target.value)}
                  className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
                />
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
              minLength={6}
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
                    Age (18+ verification)
                  </label>
                  <input
                    type="number"
                    min={18}
                    max={100}
                    required
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
                    Gender (private, verification only)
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
                    Contact handle (locked)
                  </label>
                  <input
                    value={safeContact}
                    onChange={(e) => setSafeContact(e.target.value)}
                    placeholder="@telegram or phone"
                    className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                <input
                  type="checkbox"
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  className="accent-[var(--color-accent)]"
                />
                I confirm I am 18+ years old (no public karma, likes, or photos used for ranking).
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-[10px] bg-[var(--color-accent)] py-2.5 text-sm font-semibold text-[var(--color-on-accent)] hover:brightness-105 disabled:opacity-50"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in to Wayline' : 'Create adult account'}
          </button>
        </form>
      </section>

      <aside className="space-y-4">
        <div className="depth relative rounded-[18px] bg-[var(--color-surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--color-fg)]">Quick demo sign-in</h2>
          <p className="text-xs text-[var(--color-muted)]">
            Test multi-user matching and mutual-consent privacy lock without typing passwords.
          </p>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => quickLogin(acc.email)}
                className="w-full rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-left hover:border-[var(--color-accent)] transition-colors"
              >
                <p className="text-xs font-semibold text-[var(--color-fg)]">{acc.name}</p>
                <p className="font-mono text-[11px] text-[var(--color-faint)]">{acc.email}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="depth relative rounded-[18px] bg-[var(--color-surface)] p-5 flex items-start gap-2.5 text-xs text-[var(--color-muted)]">
          <ShieldCheck className="size-4 shrink-0 text-[var(--color-success)] mt-0.5" />
          <p>
            Passwords use PBKDF2-HMAC-SHA256 hashing. Contact handles remain masked until both travellers accept a connection.
          </p>
        </div>
      </aside>
    </div>
  );
}
