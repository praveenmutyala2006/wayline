import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Clock, ThumbsUp, MapPin, Plus } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';
import type { TipCategory, TravelTip } from '../types/wayline';
import CountUp from '../components/motion/CountUp';

const HUBS = [
  { id: 'kochi', label: 'Kochi (Ernakulam / COK)' },
  { id: 'kayamkulam', label: 'Kayamkulam Junction' },
  { id: 'hyderabad', label: 'Hyderabad (RGIA / SC)' },
];

const CATEGORIES: { id: TipCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All categories' },
  { id: 'food', label: 'Food' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'charging', label: 'Charging' },
  { id: 'transport', label: 'Transport' },
  { id: 'restrooms', label: 'Restrooms' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'shops', label: 'Shops' },
];

export function HubsPage() {
  const { user } = useWayline();
  const [tips, setTips] = useState<TravelTip[]>([]);
  const [selectedHub, setSelectedHub] = useState('kochi');
  const [category, setCategory] = useState<TipCategory | 'all'>('all');
  const [layoverMin, setLayoverMin] = useState(45);

  const [newCategory, setNewCategory] = useState<TipCategory>('food');
  const [newWalk, setNewWalk] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    waylineApi
      .listTips()
      .then((res) => setTips(res))
      .catch(() => setTips([]));
  }, []);

  const filtered = tips.filter((t) => {
    const hubMatch = t.locationName.toLowerCase().includes(selectedHub) || t.locationId.toLowerCase().includes(selectedHub);
    const catMatch = category === 'all' || t.category === category;
    const walkMatch = t.estimatedMinutesNeeded <= layoverMin;
    return hubMatch && catMatch && walkMatch;
  });

  const handleUpvote = async (tipId: string) => {
    try {
      const updated = await waylineApi.voteTipHelpful(tipId);
      setTips((prev) => prev.map((t) => (t.tipId === tipId ? updated : t)));
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle.trim()) return;
    const hubLabel = HUBS.find((h) => h.id === selectedHub)?.label.split(' ')[0] || 'Kochi';
    try {
      const created = await waylineApi.createTip({
        locationId: selectedHub,
        locationName: hubLabel,
        category: newCategory,
        title: newTitle.trim(),
        description: newDesc.trim() || newTitle.trim(),
        authorId: user.userId,
        authorName: user.displayName,
        lastObservedAt: new Date().toISOString().slice(0, 10),
        estimatedMinutesNeeded: newWalk,
      });
      setTips((prev) => [created, ...prev]);
      setNewTitle('');
      setNewDesc('');
      setNotice('Tip added to transfer hub registry.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to post tip.');
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-accent-3)]">
            Transfer Hubs
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            Context-aware station & stop knowledge
          </h1>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold text-[var(--color-accent-3)] tabular-nums">
            <CountUp to={filtered.length} duration={0.7} /> tips
          </p>
          <p className="font-mono text-[11px] text-[var(--color-faint)]">
            reachable within {layoverMin}m layover
          </p>
        </div>
      </div>

      <search className="depth relative grid gap-4 rounded-[16px] bg-[var(--color-surface)] p-4 sm:grid-cols-3">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1.5">
            Transfer hub
          </label>
          <select
            value={selectedHub}
            onChange={(e) => setSelectedHub(e.target.value)}
            className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
          >
            {HUBS.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1.5">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as TipCategory | 'all')}
            className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1.5">
            Layover window: <strong className="text-[var(--color-accent-3)]">{layoverMin}m</strong>
          </label>
          <input
            type="range"
            min={15}
            max={180}
            step={5}
            value={layoverMin}
            onChange={(e) => setLayoverMin(Number(e.target.value))}
            className="w-full accent-[var(--color-accent-3)] mt-2"
          />
        </div>
      </search>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
            No tips match this hub and layover constraint. Try increasing the layover window.
          </div>
        ) : (
          filtered.map((tip) => (
            <article
              key={tip.tipId}
              className="depth relative flex flex-wrap items-start justify-between gap-4 rounded-[16px] bg-[var(--color-surface)] p-5 border-l-4 border-l-[var(--color-accent-3)]"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase text-[var(--color-accent-3)]">
                    <MapPin className="size-3" /> {tip.locationName}
                  </span>
                  <span className="rounded bg-[var(--color-surface-2)] px-2 py-0.5 capitalize text-[var(--color-muted)]">
                    {tip.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--color-faint)]">
                    <Clock className="size-3" /> {tip.estimatedMinutesNeeded}m needed
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--color-fg)]">{tip.title}</p>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">{tip.description}</p>
                <p className="font-mono text-[11px] text-[var(--color-faint)]">
                  Observed by {tip.authorName} · {tip.lastObservedAt}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleUpvote(tip.tipId)}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                <ThumbsUp className="size-3.5" />
                <span>{tip.helpfulCount}</span>
              </button>
            </article>
          ))
        )}
      </div>

      <section className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">Contribute a verified transfer tip</h2>
        {notice && <p className="text-xs text-[var(--color-success)]">{notice}</p>}
        {user ? (
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-[160px_120px_1fr_1fr_auto] items-end">
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as TipCategory)}
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
              >
                {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Minutes</label>
              <input
                type="number"
                min={1}
                max={120}
                value={newWalk}
                onChange={(e) => setNewWalk(Number(e.target.value))}
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Title</label>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Charging sockets at PF 2"
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Details</label>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Near upper waiting hall..."
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-[var(--color-on-accent)] hover:brightness-105"
            >
              <Plus className="size-4" /> Post tip
            </button>
          </form>
        ) : (
          <p className="text-sm text-[var(--color-muted)]">
            <Link to="/auth" className="text-[var(--color-accent)] underline">
              Sign in
            </Link>{' '}
            to contribute local transfer tips.
          </p>
        )}
      </section>
    </div>
  );
}
