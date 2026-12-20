import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, CheckCircle2, LogOut, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, updateProfile, blockedUserIds, unblockUser, logout, savedJourneys, connections } = useWayline();
  const [publicHandle, setPublicHandle] = useState(user?.publicHandle || '');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [travellerTag, setTravellerTag] = useState(user?.travellerTag || '');
  const [safeContact, setSafeContact] = useState(user?.safeContact || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!user) return;
    setPublicHandle(user.publicHandle || '');
    setDisplayName(user.displayName || '');
    setTravellerTag(user.travellerTag || '');
    setSafeContact(user.safeContact || '');
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-[780px] px-6 py-12">
        <div className="depth rounded-[18px] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
          <Link to="/auth" className="font-semibold text-[var(--color-accent)] underline">
            Sign in
          </Link>{' '}
          to view your profile and settings.
        </div>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    setSaveError('');
    try {
      const payload: {
        publicHandle?: string;
        displayName?: string;
        travellerTag?: string;
        safeContact?: string;
      } = { publicHandle, displayName, travellerTag };
      if (safeContact.trim() !== (user.safeContact || '')) {
        payload.safeContact = safeContact;
      }
      await updateProfile(payload);
      setSavedNotice('Changes saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const acceptedCount = connections.filter((c) => c.status === 'accepted').length;

  return (
    <div className="mx-auto max-w-[920px] px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div className="flex items-center gap-3.5">
          <div className="flex size-12 items-center justify-center rounded-full bg-[var(--color-accent)]/15 text-[var(--color-accent)]">
            <User className="size-6" />
          </div>
          <div>
            <h1 className="font-mono text-2xl font-semibold text-[var(--color-fg)]">
              {user.publicHandle || '@traveller'}
            </h1>
            <p className="text-xs text-[var(--color-muted)]">
              {user.email} · {savedJourneys.length} active trips · {acceptedCount} connections
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-success)]/15 px-3 py-1 font-mono text-xs font-semibold text-[var(--color-success)]">
          <ShieldCheck className="size-3.5" /> 18+ Verified
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_320px] items-start">
        <form onSubmit={handleSave} className="depth rounded-[16px] bg-[var(--color-surface)] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[var(--color-fg)]">Profile & privacy settings</h2>

          {savedNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-success)]">
              <CheckCircle2 className="size-3.5" /> {savedNotice}
            </p>
          )}
          {saveError && (
            <p className="text-xs font-medium text-[var(--color-danger)]">{saveError}</p>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-mono text-[11px] uppercase text-[var(--color-faint)]">
                Public pseudonym @tag (editable)
              </label>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await waylineApi.suggestHandle();
                    if (res.suggestions?.[0]) setPublicHandle(res.suggestions[0]);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--color-accent)] hover:underline"
              >
                <RefreshCw className="size-3" /> Suggest tag
              </button>
            </div>
            <input
              required
              value={publicHandle}
              onChange={(e) => setPublicHandle(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 font-mono text-sm text-[var(--color-fg)]"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
              Full name (shared only after you accept a request)
            </label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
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
              className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">
              Contact handle (hidden until mutual accept)
            </label>
            <input
              required
              value={safeContact}
              onChange={(e) => setSafeContact(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-[10px] bg-[var(--color-accent)] px-5 py-2 text-xs font-semibold text-[var(--color-on-accent)] hover:brightness-105 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>

        <aside className="space-y-4">
          <div className="depth rounded-[16px] bg-[var(--color-surface)] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--color-fg)]">
              Blocked users ({blockedUserIds.length})
            </h2>
            {blockedUserIds.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)]">No blocked users.</p>
            ) : (
              <ul className="divide-y divide-[var(--color-line)]">
                {blockedUserIds.map((bid) => (
                  <li key={bid} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[var(--color-muted)] flex items-center gap-1.5">
                      <Ban className="size-3.5 text-[var(--color-danger)]" /> {bid}
                    </span>
                    <button
                      type="button"
                      onClick={() => unblockUser(bid)}
                      className="rounded-md border border-[var(--color-line-strong)] px-2 py-1 text-[11px] font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)]"
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/auth');
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-2.5 text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger)]/15"
          >
            <LogOut className="size-3.5" /> Sign out of Wayline
          </button>
        </aside>
      </div>
    </div>
  );
}
