import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Bell, Check, Clock, Lock, MessageSquare, Send, ShieldCheck, Undo2, X } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';
import { decryptEnvelope, encryptForPeer } from '../lib/e2ee';
import type { ChatMessage } from '../types/wayline';

type TabKey = 'received' | 'sent' | 'connected';

export function ConnectionsPage() {
  const { user, connections, refreshConnections, blockUser } = useWayline();
  const received = user
    ? connections.filter((c) => c.receiverId === user.userId && (c.status === 'pending' || c.status === 'queued'))
    : [];
  const sent = user
    ? connections.filter((c) => c.requesterId === user.userId && (c.status === 'pending' || c.status === 'queued' || c.status === 'withdrawn'))
    : [];
  const connected = user ? connections.filter((c) => c.status === 'accepted') : [];
  const acceptedSentCount = user
    ? connections.filter((c) => c.requesterId === user.userId && c.status === 'accepted').length
    : 0;

  const [tab, setTab] = useState<TabKey>('received');
  const [tabInitialized, setTabInitialized] = useState(false);

  useEffect(() => {
    if (tabInitialized || !user) return;
    if (received.length > 0) {
      setTab('received');
      setTabInitialized(true);
    } else if (sent.length > 0) {
      setTab('sent');
      setTabInitialized(true);
    } else if (connected.length > 0) {
      setTab('connected');
      setTabInitialized(true);
    }
  }, [received.length, sent.length, connected.length, tabInitialized, user]);
  const [openChatId, setOpenChatId] = useState<string | null>(null);
  const [messagesByConn, setMessagesByConn] = useState<Record<string, ChatMessage[]>>({});
  const [peerKeys, setPeerKeys] = useState<Record<string, string | null>>({});
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState('');

  const respond = async (
    connectionId: string,
    status: 'accepted' | 'declined' | 'queued' | 'withdrawn' | 'disconnected'
  ) => {
    setActionError('');
    try {
      await waylineApi.updateConnection(connectionId, status);
      await refreshConnections();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update connection.');
    }
  };

  useEffect(() => {
    if (!openChatId || !user) return;
    Promise.all([
      waylineApi.listMessages(openChatId),
      waylineApi.getPeerKey(openChatId).catch(() => ({ peerPublicKey: null })),
    ])
      .then(async ([msgs, keyRes]) => {
        const peerKey = keyRes.peerPublicKey;
        setPeerKeys((prev) => ({ ...prev, [openChatId]: peerKey }));
        const decrypted = await Promise.all(
          msgs.map(async (m) => {
            const res = await decryptEnvelope(user.userId, m.senderId, peerKey, m.body);
            return { ...m, body: res.text };
          })
        );
        setMessagesByConn((prev) => ({ ...prev, [openChatId]: decrypted }));
      })
      .catch(() => {});
  }, [openChatId, user]);

  const handleSend = async (e: FormEvent, connectionId: string) => {
    e.preventDefault();
    if (!draft.trim() || !user) return;
    const plain = draft.trim();
    setSending(true);
    setActionError('');
    try {
      const peerKey = peerKeys[connectionId] ?? null;
      const payloadBody = peerKey ? await encryptForPeer(user.userId, peerKey, plain) : plain;
      const msg = await waylineApi.sendMessage(connectionId, payloadBody);
      setMessagesByConn((prev) => ({
        ...prev,
        [connectionId]: [...(prev[connectionId] || []), { ...msg, body: plain }],
      }));
      setDraft('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const list = tab === 'received' ? received : tab === 'sent' ? sent : connected;

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            Connections
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Manage incoming requests, outgoing invitations, and active travel chats.
          </p>
        </div>

        <div className="inline-flex rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface)] p-1 text-xs">
          {(
            [
              { key: 'received', label: `Received (${received.length})` },
              { key: 'sent', label: `Sent (${sent.length})` },
              { key: 'connected', label: `Connected (${connected.length})` },
            ] as { key: TabKey; label: string }[]
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 font-medium ${
                tab === t.key
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="rounded-[12px] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-3 text-xs text-[var(--color-danger)]">
          {actionError}
        </div>
      )}

      {user && acceptedSentCount > 0 && tab !== 'connected' && (
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 px-4 py-3 text-xs text-[var(--color-success)]">
          <span className="inline-flex items-center gap-2 font-medium">
            <Bell className="size-4" />
            {acceptedSentCount} {acceptedSentCount === 1 ? 'person accepted your request' : 'people accepted your requests'}. Contact details are now unlocked.
          </span>
          <button
            type="button"
            onClick={() => setTab('connected')}
            className="font-semibold underline"
          >
            View connected
          </button>
        </div>
      )}

      {!user ? (
        <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
          <Link to="/auth" className="font-semibold text-[var(--color-accent)] underline">
            Sign in
          </Link>{' '}
          to view your connection requests.
        </div>
      ) : list.length === 0 ? (
        <div className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
          {tab === 'received' && 'No incoming requests right now.'}
          {tab === 'sent' && (
            <>
              No pending invitations sent.{' '}
              <Link to="/plan" className="font-semibold text-[var(--color-accent)] underline">
                Find people on your route
              </Link>
              .
            </>
          )}
          {tab === 'connected' && 'No active connections yet.'}
        </div>
      ) : (
        <div className="depth relative divide-y divide-[var(--color-line)] rounded-[16px] bg-[var(--color-surface)] overflow-hidden">
          {list.map((conn) => {
            const isRecipient = conn.receiverId === user.userId;
            const unlocked = conn.status === 'accepted';
            const peerId = isRecipient ? conn.requesterId : conn.receiverId;
            const peerHandle = isRecipient
              ? conn.requesterHandle || conn.requesterName
              : conn.receiverHandle || conn.receiverName;
            const chatOpen = openChatId === conn.connectionId;
            const msgs = messagesByConn[conn.connectionId] || [];

            return (
              <div key={conn.connectionId} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-semibold text-[var(--color-fg)]">
                        {peerHandle}
                      </span>
                      {unlocked && conn.peerDisplayName && (
                        <span className="text-sm text-[var(--color-muted)]">({conn.peerDisplayName})</span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                          unlocked
                            ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                            : conn.status === 'queued'
                            ? 'bg-[var(--color-accent-3)]/15 text-[var(--color-accent-3)]'
                            : 'bg-[var(--color-surface-2)] text-[var(--color-muted)]'
                        }`}
                      >
                        {conn.status === 'queued' ? 'Saved for later' : conn.status}
                      </span>
                    </div>

                    <p className="font-mono text-xs text-[var(--color-accent-2)]">
                      {conn.matchedSegment.from} → {conn.matchedSegment.to} ({conn.matchedSegment.mode} ·{' '}
                      {conn.matchedSegment.overlapStart}–{conn.matchedSegment.overlapEnd})
                    </p>

                    {unlocked && conn.peerSafeContact ? (
                      <p className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-success)]/15 px-3 py-1 font-mono text-xs font-semibold text-[var(--color-success)]">
                        <ShieldCheck className="size-3.5" /> Contact: {conn.peerSafeContact}
                      </p>
                    ) : (
                      <p className="inline-flex items-center gap-1.5 text-xs text-[var(--color-faint)]">
                        <Lock className="size-3.5 text-[var(--color-accent-3)]" />
                        Name and contact stay hidden until both people accept.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Incoming request actions */}
                    {(conn.status === 'pending' || conn.status === 'queued') && isRecipient && (
                      <>
                        <button
                          type="button"
                          onClick={() => respond(conn.connectionId, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] hover:brightness-105"
                        >
                          <Check className="size-3.5" /> Accept
                        </button>
                        {conn.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => respond(conn.connectionId, 'queued')}
                            className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-accent-3)]/40 bg-[var(--color-accent-3)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-accent-3)]"
                          >
                            <Clock className="size-3.5" /> Save for later
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => respond(conn.connectionId, 'declined')}
                          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                        >
                          <X className="size-3.5" /> Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => blockUser(peerId, peerHandle)}
                          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-danger)]"
                        >
                          <Ban className="size-3.5" /> Block
                        </button>
                      </>
                    )}

                    {/* Outgoing request actions (Withdraw only — no Block) */}
                    {(conn.status === 'pending' || conn.status === 'queued') && !isRecipient && (
                      <button
                        type="button"
                        onClick={() => respond(conn.connectionId, 'withdrawn')}
                        className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                      >
                        <Undo2 className="size-3.5" /> Withdraw
                      </button>
                    )}

                    {/* Connected actions */}
                    {unlocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => setOpenChatId(chatOpen ? null : conn.connectionId)}
                          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--color-accent-2)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]"
                        >
                          <MessageSquare className="size-3.5" />
                          {chatOpen ? 'Hide messages' : 'Messages'}
                        </button>
                        <button
                          type="button"
                          onClick={() => respond(conn.connectionId, 'disconnected')}
                          className="rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                        >
                          Disconnect
                        </button>
                        <button
                          type="button"
                          onClick={() => blockUser(peerId, peerHandle)}
                          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-danger)]"
                        >
                          <Ban className="size-3.5" /> Block
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {unlocked && chatOpen && (
                  <div className="rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--color-success)]">
                        <Lock className="size-3" />
                        {peerKeys[conn.connectionId]
                          ? 'End-to-end encrypted (ECDH · AES-GCM)'
                          : 'Encrypted in transit (TLS)'}
                      </span>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                      {msgs.length === 0 ? (
                        <p className="text-xs text-[var(--color-faint)]">
                          No messages yet. Say hello to coordinate your shared leg.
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
                        placeholder="Write a message..."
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
    </div>
  );
}
