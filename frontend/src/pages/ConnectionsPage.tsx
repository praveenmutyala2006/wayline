import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Lock, ShieldCheck, Unlink, UserCheck, X } from 'lucide-react';
import { SpotlightCard } from '../components/ReactBits';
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
        <SpotlightCard className="p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-[#526075]" strokeWidth={1.5} />
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#162032]">
            Sign in to view your connections
          </h1>
          <p className="mt-2 text-sm text-[#526075]">
            Private connection requests and mutual contact details are protected behind
            authenticated sessions.
          </p>
          <Link
            to="/auth"
            className="mt-5 inline-block rounded-lg bg-[#0D6E52] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5c45]"
          >
            Sign in or create account
          </Link>
        </SpotlightCard>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 border-b border-[#DDE3EC] pb-6">
        <p className="font-mono text-xs text-[#526075]">Connections &amp; Safety</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#162032]">
          Mutual travel introductions
        </h1>
        <p className="mt-2 text-sm text-[#526075]">
          Contact handles stay strictly hidden while pending and are revealed only after
          both travellers accept. Either side can disconnect anytime.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          {connections.length === 0 ? (
            <SpotlightCard className="p-8 text-center">
              <UserCheck className="mx-auto h-8 w-8 text-[#526075]" strokeWidth={1.5} />
              <h2 className="mt-3 font-display text-base font-semibold text-[#162032]">
                No connection requests yet
              </h2>
              <p className="mt-1 text-sm text-[#526075]">
                Plan a multi-leg journey and click Connect on an overlap match to send a
                request.
              </p>
              <Link
                to="/plan"
                className="mt-4 inline-block rounded-lg bg-[#0D6E52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b5c45]"
              >
                Go to Journey Planner
              </Link>
            </SpotlightCard>
          ) : (
            connections.map((c) => {
              const isReceiver = c.receiverId === user.userId;
              const isRequester = c.requesterId === user.userId;

              return (
                <SpotlightCard key={c.connectionId} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-display text-base font-semibold text-[#162032]">
                        {c.requesterName} → {c.receiverName}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#526075]">
                        Shared leg: {c.matchedSegment.from} → {c.matchedSegment.to} (
                        {c.matchedSegment.mode}) · Status:{' '}
                        <span className="font-semibold text-[#0D6E52]">{c.status}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {c.status === 'pending' && isReceiver && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleUpdateConnection(c.connectionId, 'accepted')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0D6E52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b5c45]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateConnection(c.connectionId, 'declined')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-1.5 text-xs font-medium text-[#526075] hover:text-rose-600"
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
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-1.5 text-xs font-medium text-[#526075] hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                          Withdraw
                        </button>
                      )}

                      {c.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateConnection(c.connectionId, 'disconnected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          <Unlink className="h-3.5 w-3.5" />
                          Disconnect
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mutual-Consent Privacy Lock */}
                  {c.status === 'accepted' && c.peerSafeContact ? (
                    <div className="mt-3 rounded-lg border border-[#0D6E52]/30 bg-[#0D6E52]/[0.06] px-3.5 py-2.5 text-xs text-[#162032]">
                      <span className="font-mono font-semibold text-[#0D6E52]">
                        MUTUAL CONTACT UNLOCKED:
                      </span>{' '}
                      {c.peerSafeContact}
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-3 py-2 text-xs text-[#526075]">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {c.status === 'pending'
                          ? 'Safe contact handle stays hidden until both travellers accept.'
                          : 'Contact access revoked.'}
                      </span>
                    </div>
                  )}
                </SpotlightCard>
              );
            })
          )}
        </div>

        <SpotlightCard className="h-fit p-6">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0D6E52]" strokeWidth={1.5} />
            <h2 className="font-display text-base font-semibold text-[#162032]">
              Safety guardrails
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#526075]">
            <li>• Mutual acceptance required before safe contact handles unlock.</li>
            <li>• No public live-location GPS tracking.</li>
            <li>• No phone numbers exposed in match results or pending requests.</li>
            <li>• Adult-only (18+) authenticated access with instant disconnect &amp; block.</li>
          </ul>
        </SpotlightCard>
      </div>
    </main>
  );
};
