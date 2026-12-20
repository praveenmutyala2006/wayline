import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Clock, ExternalLink, MapPin, Plus, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';
import type { NearbyPlacesResponse, TipCategory, TravelTip } from '../types/wayline';
import CountUp from '../components/motion/CountUp';

const HUBS = [
  { id: 'all', label: 'All stops' },
  { id: 'kochi', label: 'Kochi (Ernakulam / COK)' },
  { id: 'kayamkulam', label: 'Kayamkulam Junction' },
  { id: 'hyderabad', label: 'Hyderabad (RGIA / SC)' },
  { id: 'bengaluru', label: 'Bengaluru (KSR / BLR)' },
  { id: 'mumbai', label: 'Mumbai (CSMT / Dadar)' },
  { id: 'delhi', label: 'New Delhi (NDLS / IGI)' },
];

const CATEGORIES: { id: TipCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All categories' },
  { id: 'food', label: 'Food' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'charging', label: 'Charging' },
  { id: 'transport', label: 'Local transit' },
  { id: 'transfer', label: 'Transfers' },
  { id: 'restrooms', label: 'Restrooms' },
  { id: 'shops', label: 'Shops' },
];

function isValidTipInput(title: string, desc: string): string | null {
  const t = title.trim();
  const d = desc.trim();
  if (t.length < 5 || d.length < 12) {
    return 'Enter a clear title (5+ characters) and details (12+ characters).';
  }
  const combined = `${t} ${d}`.toLowerCase();
  const words = combined.match(/[a-z]{2,}/g) || [];
  if (words.length < 3) {
    return 'Write a genuine tip using real words so other travellers can use it.';
  }
  const alpha = combined.replace(/[^a-z]/g, '');
  if (alpha.length > 0) {
    const vowels = (alpha.match(/[aeiouy]/g) || []).length;
    if (vowels / alpha.length < 0.18) {
      return 'Your tip looks like random characters. Please write a clear description.';
    }
  }
  if (/(.)\1{4,}/.test(combined) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(combined)) {
    return 'Your tip looks like random characters. Please write a clear description.';
  }
  return null;
}

export function HubsPage() {
  const { user } = useWayline();
  const [tips, setTips] = useState<TravelTip[]>([]);
  const [selectedHub, setSelectedHub] = useState('all');
  const [category, setCategory] = useState<TipCategory | 'all'>('all');
  const [layoverMin, setLayoverMin] = useState(45);
  const [radiusKm, setRadiusKm] = useState(5);
  const [nearbyData, setNearbyData] = useState<NearbyPlacesResponse | null>(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  const [newCategory, setNewCategory] = useState<TipCategory>('food');
  const [newWalk, setNewWalk] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [poppedTipId, setPoppedTipId] = useState<string | null>(null);
  const [votedDownIds, setVotedDownIds] = useState<string[]>([]);

  useEffect(() => {
    waylineApi
      .listTips()
      .then((res) => setTips(res))
      .catch(() => setTips([]));
  }, []);

  useEffect(() => {
    const hubId = selectedHub === 'all' ? 'kochi' : selectedHub;
    setNearbyLoading(true);
    waylineApi
      .listNearbyPlaces(hubId, radiusKm)
      .then((res) => setNearbyData(res))
      .catch(() => setNearbyData(null))
      .finally(() => setNearbyLoading(false));
  }, [selectedHub, radiusKm]);

  const filtered = tips.filter((t) => {
    const hubMatch =
      selectedHub === 'all' ||
      t.locationName.toLowerCase().includes(selectedHub) ||
      t.locationId.toLowerCase().includes(selectedHub);
    const catMatch = category === 'all' || t.category === category;
    const walkMatch = t.estimatedMinutesNeeded <= layoverMin;
    const radiusMatch = (t.distanceKm ?? 0.5) <= radiusKm;
    return hubMatch && catMatch && walkMatch && radiusMatch;
  });

  const userTips = filtered.filter((t) => t.sourceType !== 'external');
  const externalLinks = filtered.filter((t) => t.sourceType === 'external');

  const handleUpvote = async (tipId: string) => {
    if (!user) {
      setError('Sign in to mark a tip helpful.');
      return;
    }
    setError('');
    setPoppedTipId(tipId);
    setTimeout(() => setPoppedTipId((prev) => (prev === tipId ? null : prev)), 400);
    try {
      const updated = await waylineApi.voteTipHelpful(tipId);
      setTips((prev) => prev.map((t) => (t.tipId === tipId ? updated : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update vote.');
    }
  };

  const handleDislike = async (tipId: string) => {
    if (!user) {
      setError('Sign in to flag a tip.');
      return;
    }
    if (votedDownIds.includes(tipId)) return;
    setError('');
    setVotedDownIds((prev) => [...prev, tipId]);
    try {
      const res = await waylineApi.dislikeTip(tipId);
      if (res.removed) {
        setTips((prev) => prev.filter((t) => t.tipId !== tipId));
        setNotice('Tip removed after community feedback.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not flag tip.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    if (!user) return;

    const validationError = isValidTipInput(newTitle, newDesc);
    if (validationError) {
      setError(validationError);
      return;
    }

    const targetHubId = selectedHub === 'all' ? 'kochi' : selectedHub;
    const hubLabel = HUBS.find((h) => h.id === targetHubId)?.label || targetHubId;
    try {
      const created = await waylineApi.createTip({
        locationId: targetHubId,
        locationName: hubLabel,
        category: newCategory,
        title: newTitle.trim(),
        description: newDesc.trim(),
        authorId: user.userId,
        authorName: user.publicHandle || '@traveller',
        lastObservedAt: new Date().toISOString().slice(0, 10),
        estimatedMinutesNeeded: newWalk,
      });
      setTips((prev) => [created, ...prev]);
      setNewTitle('');
      setNewDesc('');
      setNotice('Tip added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your tip. Try again.');
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)] pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--color-fg)]">
            Travel tips
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Station food, charging, and transfer tips that fit your layover time.
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold text-[var(--color-accent-3)] tabular-nums">
            <CountUp to={filtered.length} duration={0.6} /> tips
          </p>
          <p className="font-mono text-[11px] text-[var(--color-faint)]">
            within {layoverMin} min layover
          </p>
        </div>
      </div>

      <search className="depth relative grid gap-4 rounded-[16px] bg-[var(--color-surface)] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1.5">
            Stop or station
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
            Available time: <strong className="text-[var(--color-accent-3)]">{layoverMin} min</strong>
          </label>
          <input
            type="range"
            min={10}
            max={180}
            step={5}
            value={layoverMin}
            onChange={(e) => setLayoverMin(Number(e.target.value))}
            className="w-full accent-[var(--color-accent-3)] mt-2"
          />
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-faint)] mb-1.5">
            Radius: <strong className="text-[var(--color-accent)]">{radiusKm} km</strong>
          </label>
          <input
            type="range"
            min={1}
            max={25}
            step={1}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="w-full accent-[var(--color-accent)] mt-2"
          />
        </div>
      </search>

      {/* Traveller tips (internal) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--color-fg)]">
            From Wayline travellers ({userTips.length})
          </h2>
          <span className="font-mono text-[11px] text-[var(--color-faint)]">Posted anonymously by @tag</span>
        </div>

        {userTips.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--color-line)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-muted)]">
            No traveller tips match this stop and time window yet.
          </div>
        ) : (
          userTips.map((tip) => (
            <article
              key={tip.tipId}
              className="depth relative flex flex-wrap items-start justify-between gap-4 rounded-[16px] bg-[var(--color-surface)] p-5 border-l-4 border-l-[var(--color-accent)]"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase text-[var(--color-accent)]">
                    <MapPin className="size-3" /> {tip.locationName}
                  </span>
                  <span className="rounded bg-[var(--color-surface-2)] px-2 py-0.5 capitalize text-[var(--color-muted)]">
                    {tip.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--color-faint)]">
                    <Clock className="size-3" /> {tip.estimatedMinutesNeeded} min
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--color-fg)]">{tip.title}</p>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">{tip.description}</p>
                <p className="font-mono text-[11px] text-[var(--color-faint)]">
                  {tip.authorName} · {tip.lastObservedAt}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleUpvote(tip.tipId)}
                  aria-label="Mark tip helpful"
                  className={`inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] ${
                    poppedTipId === tip.tipId ? 'animate-like-pop border-[var(--color-accent)] text-[var(--color-accent)]' : ''
                  }`}
                >
                  <ThumbsUp className="size-3.5" />
                  <span>{tip.helpfulCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDislike(tip.tipId)}
                  disabled={votedDownIds.includes(tip.tipId)}
                  title="Flag inaccurate or outdated tip"
                  aria-label="Not helpful"
                  className="inline-flex items-center rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-1.5 text-[var(--color-faint)] hover:border-[var(--color-danger)]/50 hover:text-[var(--color-danger)] disabled:opacity-40"
                >
                  <ThumbsDown className="size-3.5" />
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Nearby places to visit & eat (External · OpenStreetMap / curated) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-fg)]">
              Places to visit & eat within {radiusKm} km {nearbyData ? `· ${nearbyData.hubLabel}` : ''}
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              External map suggestions for layovers. Want company?{' '}
              <Link to="/plan" className="font-semibold text-[var(--color-accent)] underline">
                Find travellers passing through this stop
              </Link>
              .
            </p>
          </div>
          <span className="font-mono text-[11px] text-[var(--color-faint)]">
            {nearbyData?.source === 'external_osm' ? 'External · OpenStreetMap' : 'External · Hub guide'}
          </span>
        </div>

        {nearbyLoading ? (
          <div className="rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-muted)]">
            Loading nearby places within {radiusKm} km...
          </div>
        ) : !nearbyData || nearbyData.places.length === 0 ? (
          <div className="rounded-[14px] border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-muted)]">
            No nearby places listed within {radiusKm} km. Increase the radius slider to explore farther.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nearbyData.places.map((p) => (
              <a
                key={p.id}
                href={p.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="depth relative flex items-start justify-between gap-3 rounded-[14px] bg-[var(--color-surface)] p-4 hover:border-[var(--color-accent)] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="rounded bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[var(--color-accent)] font-semibold">
                      {p.category}
                    </span>
                    <span className="text-[var(--color-faint)]">{p.distanceKm} km away</span>
                  </div>
                  <p className="truncate text-sm font-semibold text-[var(--color-fg)]">{p.name}</p>
                </div>
                <ExternalLink className="size-3.5 shrink-0 text-[var(--color-muted)] mt-1" />
              </a>
            ))}
          </div>
        )}
      </section>

      {/* External official transit & station resources */}
      {externalLinks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-fg)]">
              External transit links ({externalLinks.length})
            </h2>
            <span className="font-mono text-[11px] text-[var(--color-faint)]">Third-party sites</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {externalLinks.map((ext) => {
              const safeHref =
                ext.externalUrl && /^https?:\/\//i.test(ext.externalUrl) ? ext.externalUrl : '#';
              return (
              <a
                key={ext.tipId}
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="depth relative flex items-start justify-between gap-3 rounded-[14px] bg-[var(--color-surface)] p-4 hover:border-[var(--color-accent)] transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="rounded bg-[var(--color-accent-3)]/15 px-1.5 py-0.5 text-[var(--color-accent-3)] font-semibold">
                      External link
                    </span>
                    <span className="text-[var(--color-faint)]">{ext.authorName}</span>
                  </div>
                  <p className="text-sm font-semibold text-[var(--color-fg)]">{ext.title}</p>
                  <p className="text-xs text-[var(--color-muted)]">{ext.description}</p>
                </div>
                <ExternalLink className="size-4 shrink-0 text-[var(--color-muted)] mt-1" />
              </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Share a tip */}
      <section className="depth relative rounded-[16px] bg-[var(--color-surface)] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">Share a tip</h2>
        {notice && <p className="text-xs text-[var(--color-success)]">{notice}</p>}
        {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
        {user ? (
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-[150px_110px_1fr_1fr_auto] items-end">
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
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Power outlets at Platform 2"
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--color-faint)] mb-1">Details</label>
              <input
                required
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Near the upper waiting hall entrance..."
                className="w-full rounded-[10px] border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-[var(--color-on-accent)] hover:brightness-105"
            >
              <Plus className="size-4" /> Share tip
            </button>
          </form>
        ) : (
          <p className="text-sm text-[var(--color-muted)]">
            <Link to="/auth" className="font-semibold text-[var(--color-accent)] underline">
              Sign in
            </Link>{' '}
            to share a tip.
          </p>
        )}
      </section>
    </div>
  );
}
