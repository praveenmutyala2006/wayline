import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, Check, X, Ban, Clock, MessageSquare, Send } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';
import type { ChatMessage } from '../types/wayline';

export function ConnectionsPage() {
  const { user, connections, refreshConnections, blockUser } = useWayline();
  const [openChatId, setOpenChatId] = useState<string | null>(null);
  const [messagesByConn, setMessagesByConn] = useState<Record<string, ChatMessage[]>>({});
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const respond = async (
    connectionId: string,
    status: 'accepted' | 'declined' | 'queued' | 'withdrawn' | 'disconnected'
  ) => {
    await waylineApi.updateConnection(connectionId, status);
    await refreshConnections();
  };

  useEffect(() => {
    if (!openChatId) return;
    waylineApi
      .listMessages(openChatId)
      .then((msgs) => setMessagesByConn((prev) => ({ ...prev, [openChatId]: msgs })))
      .catch(() => {});
  }, [openChatId]);

  const handleSend = async (e: FormEvent, connectionId: string) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      const msg = await waylineApi.sendMessage(connectionId, draft.trim());
      setMessagesByConn((prev) => ({
        ...prev,
        [connectionId]: [...(prev[connectionId] || []), msg],
      }));
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-success)]">
            3-Way Handshake & Negotiation Chat
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            Connection requests & privacy lock
          </h1>
        </div>
        <p className="font-mono text-xs text-[var(--color-muted)]">{connections.length} total records</p>
      </div>

      {!user ? (
        <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
          <Link to="/auth" className="font-semibold text-[var(--color-accent)] underline">
            Sign in
          </Link>{' '}
          to view and manage your 3-way handshake connections.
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
            const chatOpen = openChatId === conn.connectionId;
            const msgs = messagesByConn[conn.connectionId] || [];

            return (
              <div key={conn.connectionId} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-[var(--color-fg)]">
                        {conn.requesterName} → {conn.receiverName}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                          unlocked
                            ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                            : conn.status === 'queued'
                            ? 'bg-[var(--color-accent-3)]/15 text-[var(--color-accent-3)]'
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
                        {conn.status === 'pending' || conn.status === 'queued'
                          ? 'Contact & negotiation chat locked until mutual acceptance.'
                          : 'Contact access revoked.'}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(conn.status === 'pending' || conn.status === 'queued') && isRecipient && (
                      <>
                        <button
                          type="button"
                          onClick={() => respond(conn.connectionId, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]"
                        >
                          <Check className="size-3.5" /> Accept
                        </button>
                        {conn.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => respond(conn.connectionId, 'queued')}
                            className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-accent-3)]/40 bg-[var(--color-accent-3)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-accent-3)]"
                          >
                            <Clock className="size-3.5" /> Queue
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => respond(conn.connectionId, 'declined')}
                          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)]"
                        >
                          <X className="size-3.5" /> Reject
                        </button>
                      </>
                    )}
                    {unlocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => setOpenChatId(chatOpen ? null : conn.connectionId)}
                          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent-2)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]"
                        >
                          <MessageSquare className="size-3.5" />
                          {chatOpen ? 'Hide chat' : 'Chat & negotiate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => respond(conn.connectionId, 'disconnected')}
                          className="rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                        >
                          Disconnect
                        </button>
                      </>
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

                {/* In-App Negotiation Chat (Unlocked only after 3-Way Handshake) */}
                {unlocked && chatOpen && (
                  <div className="rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-4 space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-accent-2)]">
                      In-App Negotiation · Coordinate fare split & meeting gate
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                      {msgs.length === 0 ? (
                        <p className="text-xs text-[var(--color-faint)]">
                          No messages yet. Say hi to coordinate your shared leg or cab split.
                        </p>
                      ) : (
                        msgs.map((m) => (
                          <div
                            key={m.messageId}
                            className={`rounded-lg px-3 py-2 text-xs ${
                              m.senderId === user.userId
                                ? 'bg-[var(--color-accent)]/15 text-[var(--color-fg)] ml-8'
                                : 'bg-[var(--color-surface)] text-[var(--color-muted)] mr-8'
                            }`}
                          >
                            <span className="font-semibold text-[var(--color-fg)]">{m.senderName}: </span>
                            {m.body}
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={(e) => handleSend(e, conn.connectionId)} className="flex gap-2">
                      <input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder="e.g. Meet at Kochi Gate 1? Split cab from Kayamkulam?"
                        className="flex-1 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={sending}
                        className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--color-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--color-on-accent)]"
                      >
                        <Send className="size-3.5" /> Send
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <aside className="depth relative rounded-[16px] bg-[var(--color-surface)] p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[var(--color-fg)]">Anti-bias & safety guardrails</h2>
        <ul className="space-y-1.5 text-xs text-[var(--color-muted)] list-disc pl-4">
          <li>No public karma, likes/dislikes, or profile photos — prevents appearance bias and rating brigade abuse.</li>
          <li>3-Way Handshake: Broadcast masked route → Companion expresses interest → You Accept, Reject, or Queue.</li>
          <li>Negotiation chat and contact handles stay locked until mutual acceptance; IDOR checks enforce participant-only access.</li>
        </ul>
      </aside>
    </div>
  );
}
