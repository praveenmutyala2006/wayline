import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, Check, X, Ban } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';

export function ConnectionsPage() {
  const { user, connections, refreshConnections, blockUser } = useWayline();

  const respond = async (
    connectionId: string,
    status: 'accepted' | 'declined' | 'withdrawn' | 'disconnected'
  ) => {
    await waylineApi.updateConnection(connectionId, status);
    await refreshConnections();
  };

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-success)]">
            Mutual-Consent Connections
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            Connection requests & privacy lock
          </h1>
        </div>
        <p className="font-mono text-xs text-[var(--color-muted)]">
          {connections.length} total records
        </p>
      </div>

      {!user ? (
        <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
          <Link to="/auth" className="font-semibold text-[var(--color-accent)] underline">
            Sign in
          </Link>{' '}
          to view and manage your mutual-consent travel connections.
        </div>
      ) : connections.length === 0 ? (
        <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
          No connection requests yet. Go to{' '}
          <Link to="/plan" className="font-semibold text-[var(--color-accent)] underline">
            Journey Planner
          </Link>{' '}
          to connect with overlapping travellers.
        </div>
      ) : (
        <div className="depth relative divide-y divide-[var(--color-line)] rounded-[16px] bg-[var(--color-surface)] overflow-hidden">
          {connections.map((conn) => {
            const isRecipient = conn.receiverId === user.userId;
            const unlocked = conn.status === 'accepted';
            const peerId = isRecipient ? conn.requesterId : conn.receiverId;
            const peerName = isRecipient ? conn.requesterName : conn.receiverName;

            return (
              <div key={conn.connectionId} className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-[var(--color-fg)]">
                      {conn.requesterName} → {conn.receiverName}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                        unlocked
                          ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                          : 'bg-[var(--color-surface-2)] text-[var(--color-muted)]'
                      }`}
                    >
                      Status: {conn.status}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[var(--color-accent-2)]">
                    {conn.matchedSegment.from} → {conn.matchedSegment.to} ({conn.matchedSegment.mode} ·{' '}
                    {conn.matchedSegment.overlapStart}–{conn.matchedSegment.overlapEnd})
                  </p>

                  {unlocked && conn.peerSafeContact ? (
                    <p className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-success)]/15 px-3 py-1 font-mono text-xs font-semibold text-[var(--color-success)]">
                      <ShieldCheck className="size-3.5" /> MUTUAL CONTACT UNLOCKED: {conn.peerSafeContact}
                    </p>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-faint)]">
                      <Lock className="size-3.5 text-[var(--color-accent-3)]" />
                      {conn.status === 'pending'
                        ? 'Contact masked until mutual acceptance.'
                        : 'Contact access revoked.'}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {conn.status === 'pending' && isRecipient && (
                    <>
                      <button
                        type="button"
                        onClick={() => respond(conn.connectionId, 'accepted')}
                        className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[#080b10]"
                      >
                        <Check className="size-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => respond(conn.connectionId, 'declined')}
                        className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)]"
                      >
                        <X className="size-3.5" /> Decline
                      </button>
                    </>
                  )}
                  {conn.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => respond(conn.connectionId, 'disconnected')}
                      className="rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                    >
                      Disconnect
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => blockUser(peerId, peerName)}
                    className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-danger)]"
                  >
                    <Ban className="size-3.5" /> Block
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <aside className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[var(--color-fg)]">Safety guardrails</h2>
        <ul className="space-y-1.5 text-xs text-[var(--color-muted)] list-disc pl-4">
          <li>Contact handles are never exposed in public match results or pending requests.</li>
          <li>IDOR checks enforce that only request participants can read or mutate connection state.</li>
          <li>Blocking immediately revokes contact access and excludes the user from future matches.</li>
        </ul>
      </aside>
    </div>
  );
}
