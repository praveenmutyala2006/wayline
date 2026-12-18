import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Lock, ShieldCheck, Unlink, X } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';

export const ConnectionsPage: React.FC = () => {
  const { user, connections, setConnections } = useWayline();

  const handleUpdateConnection = async (
    connectionId: string,
    status: 'accepted' | 'declined' | 'withdrawn' | 'disconnected'
  ) => {
    try {
      const updated = await waylineApi.updateConnection(connectionId, status);
      setConnections((prev) =>
        prev.map((c) => (c.connectionId === connectionId ? updated : c))
      );
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <Lock className="mx-auto h-7 w-7 text-[var(--color-text-muted)]" strokeWidth={1.5} />
          <h1 className="mt-3 font-serif-display text-2xl font-medium text-[var(--color-text)]">
            Sign in to view your connections
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Private connection requests and mutual contact details are protected behind
            authenticated sessions.
          </p>
          <Link
            to="/auth"
            className="mt-5 inline-block rounded bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover)]"
          >
            Sign in or create account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 border-b border-[var(--color-border)] pb-5">
        <p className="font-mono text-xs text-[var(--color-text-muted)]">Connections &amp; Safety</p>
        <h1 className="mt-1 font-serif-display text-3xl font-medium text-[var(--color-text)]">
          Mutual travel introductions
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
          Contact handles remain hidden while pending and unlock only after both
          travellers accept.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
        <div>
          {connections.length === 0 ? (
            <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--color-text)]">
                No connection requests yet
              </p>
              <Link
                to="/plan"
                className="mt-3 inline-block rounded bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)]"
              >
                Go to Journey Planner
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] bg-white">
              {connections.map((c) => {
                const isReceiver = c.receiverId === user.userId;
                const isRequester = c.requesterId === user.userId;

                return (
                  <div key={c.connectionId} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[var(--color-text)]">
                          {c.requesterName} → {c.receiverName}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[var(--color-text-muted)]">
                          Shared: {c.matchedSegment.from} → {c.matchedSegment.to} (
                          {c.matchedSegment.mode}) · Status:{' '}
                          <strong className="text-[var(--color-text)]">{c.status}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {c.status === 'pending' && isReceiver && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUpdateConnection(c.connectionId, 'accepted')}
                              className="inline-flex items-center gap-1 rounded bg-[var(--color-success)] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateConnection(c.connectionId, 'declined')}
                              className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]"
                            >
                              <X className="h-3.5 w-3.5" />
                              Decline
                            </button>
                          </>
                        )}

                        {c.status === 'pending' && isRequester && (
                          <button
                            type="button"
                            onClick={() => handleUpdateConnection(c.connectionId, 'withdrawn')}
                            className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]"
                          >
                            <X className="h-3.5 w-3.5" />
                            Withdraw
                          </button>
                        )}

                        {c.status === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateConnection(c.connectionId, 'disconnected')}
                            className="inline-flex items-center gap-1 rounded border border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-danger)]"
                          >
                            <Unlink className="h-3.5 w-3.5" />
                            Disconnect
                          </button>
                        )}
                      </div>
                    </div>

                    {c.status === 'accepted' && c.peerSafeContact ? (
                      <div className="border-l-4 border-[var(--color-success)] bg-[var(--color-success-bg)]/50 px-3 py-2 text-xs text-[var(--color-text)]">
                        <span className="font-mono font-semibold text-[var(--color-success)]">
                          MUTUAL CONTACT UNLOCKED:
                        </span>{' '}
                        {c.peerSafeContact}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {c.status === 'pending'
                            ? 'Safe contact handle stays hidden until both travellers accept.'
                            : 'Contact access revoked.'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="h-fit border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--color-success)]" />
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Safety guardrails
            </h2>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
            <li>• Mutual acceptance required before safe contact handles unlock.</li>
            <li>• No public live-location GPS tracking.</li>
            <li>• No phone numbers exposed in match results or pending requests.</li>
            <li>• Adult-only (18+) authenticated access with instant disconnect &amp; block.</li>
          </ul>
        </aside>
      </div>
    </main>
  );
};
