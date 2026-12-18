import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Lock, ThumbsUp } from 'lucide-react';
import { useWayline } from '../context/WaylineContext';
import { waylineApi } from '../services/api';
import type { TipCategory, TravelTip } from '../types/wayline';

export const HubsPage: React.FC = () => {
  const { user } = useWayline();
  const [tipLocation, setTipLocation] = useState<string>('kochi');
  const [tipCategory, setTipCategory] = useState<string>('all');
  const [layoverMinutes, setLayoverMinutes] = useState<number>(45);
  const [tips, setTips] = useState<TravelTip[]>([]);
  const [newTipTitle, setNewTipTitle] = useState('');
  const [newTipDesc, setNewTipDesc] = useState('');
  const [newTipCat, setNewTipCat] = useState<TipCategory>('food');
  const [newTipMins, setNewTipMins] = useState(15);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    waylineApi
      .listTips({
        location: tipLocation,
        category: tipCategory,
        maxMinutes: layoverMinutes,
      })
      .then(setTips)
      .catch(() => {});
  }, [tipLocation, tipCategory, layoverMinutes]);

  const handleAddTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTipTitle.trim() || !newTipDesc.trim()) return;
    try {
      const created = await waylineApi.createTip({
        locationId: tipLocation,
        locationName:
          tipLocation === 'kochi'
            ? 'Kochi (Ernakulam Junction / COK)'
            : 'Kayamkulam Junction',
        category: newTipCat,
        title: newTipTitle.trim(),
        description: newTipDesc.trim(),
        authorId: user?.userId || 'user_demo',
        authorName: user?.displayName || 'Wayline Traveller',
        lastObservedAt: new Date().toISOString().slice(0, 10),
        estimatedMinutesNeeded: newTipMins,
      });
      setTips((prev) => [created, ...prev]);
      setNewTipTitle('');
      setNewTipDesc('');
      setNotice('Published local transfer-point tip.');
    } catch {
      setNotice('Could not save tip.');
    }
  };

  const handleHelpfulVote = async (tipId: string) => {
    try {
      const updated = await waylineApi.voteTipHelpful(tipId);
      setTips((prev) => prev.map((t) => (t.tipId === tipId ? updated : t)));
    } catch {
      // ignore
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 border-b border-[var(--color-border)] pb-5">
        <p className="font-mono text-xs text-[var(--color-text-muted)]">Transfer-Point Directory</p>
        <h1 className="mt-1 font-serif-display text-3xl font-medium text-[var(--color-text)]">
          Station &amp; layover knowledge
        </h1>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 border-l-4 border-[var(--color-success)] bg-[var(--color-success-bg)]/60 px-4 py-2.5 text-sm font-medium text-[var(--color-text)]"
        >
          {notice}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-5">
          {/* Filter Bar */}
          <search className="block border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="hub-loc" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                  Transfer hub
                </label>
                <select
                  id="hub-loc"
                  value={tipLocation}
                  onChange={(e) => setTipLocation(e.target.value)}
                  className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm"
                >
                  <option value="kochi">Kochi (Ernakulam / COK)</option>
                  <option value="kayamkulam">Kayamkulam Junction</option>
                </select>
              </div>
              <div>
                <label htmlFor="hub-cat" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                  Category
                </label>
                <select
                  id="hub-cat"
                  value={tipCategory}
                  onChange={(e) => setTipCategory(e.target.value)}
                  className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm"
                >
                  <option value="all">All categories</option>
                  <option value="food">Food</option>
                  <option value="charging">Charging</option>
                  <option value="waiting">Waiting areas</option>
                  <option value="transport">Local transport</option>
                  <option value="transfer">Transfer advice</option>
                </select>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-medium text-[var(--color-text-muted)]">
                  <label htmlFor="hub-slider" className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[var(--color-warning)]" />
                    Layover
                  </label>
                  <span className="font-mono font-semibold text-[var(--color-text)]">
                    {layoverMinutes}m
                  </span>
                </div>
                <input
                  id="hub-slider"
                  type="range"
                  min={10}
                  max={90}
                  step={5}
                  value={layoverMinutes}
                  onChange={(e) => setLayoverMinutes(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--color-accent)]"
                />
              </div>
            </div>
          </search>

          {/* Contextual Information Table / Rows */}
          <div className="border-l-4 border-[var(--color-warning)] border-y border-r border-y-[var(--color-border)] border-r-[var(--color-border)] bg-white">
            <div className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-warning)]">
              {tipLocation.toUpperCase()} · {layoverMinutes} MINUTE TRANSFER ({tips.length} RESULTS)
            </div>
            <div className="divide-y divide-[var(--color-border)]">
              {tips.map((tip) => (
                <div key={tip.tipId} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--color-text-muted)]">
                    <span className="font-semibold uppercase text-[var(--color-warning)]">
                      {tip.category}
                    </span>
                    <span>
                      ~{tip.estimatedMinutesNeeded}m needed · Observed {tip.lastObservedAt}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-sm font-semibold text-[var(--color-text)]">
                    {tip.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
                    {tip.description}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--color-text-muted)]">
                    <span>Contributor: {tip.authorName}</span>
                    <button
                      type="button"
                      onClick={() => handleHelpfulVote(tip.tipId)}
                      className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs text-[var(--color-text)] hover:border-[var(--color-accent)]"
                    >
                      <ThumbsUp className="h-3 w-3 text-[var(--color-accent)]" />
                      {tip.helpfulCount}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-5 h-fit">
          <h2 className="mb-3 text-sm font-semibold text-[var(--color-text)]">
            Share a transfer-point tip
          </h2>
          {!user ? (
            <div className="border border-[var(--color-border)] bg-white p-4 text-xs text-[var(--color-text-muted)]">
              <p className="flex items-center gap-1.5 font-medium text-[var(--color-text)]">
                <Lock className="h-3.5 w-3.5" />
                Sign in required to publish tips
              </p>
              <Link
                to="/auth"
                className="mt-2 inline-block font-mono font-semibold text-[var(--color-accent)] hover:underline"
              >
                Sign in →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleAddTip} className="space-y-3">
              <div>
                <label htmlFor="new-tip-title" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                  Tip title
                </label>
                <input
                  id="new-tip-title"
                  type="text"
                  required
                  value={newTipTitle}
                  onChange={(e) => setNewTipTitle(e.target.value)}
                  className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-tip-cat" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                    Category
                  </label>
                  <select
                    id="new-tip-cat"
                    value={newTipCat}
                    onChange={(e) => setNewTipCat(e.target.value as TipCategory)}
                    className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="food">Food</option>
                    <option value="charging">Charging</option>
                    <option value="waiting">Waiting area</option>
                    <option value="transport">Local transport</option>
                    <option value="transfer">Transfer advice</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-tip-mins" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                    Minutes needed
                  </label>
                  <input
                    id="new-tip-mins"
                    type="number"
                    min={5}
                    max={120}
                    value={newTipMins}
                    onChange={(e) => setNewTipMins(Number(e.target.value))}
                    className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="new-tip-desc" className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                  Practical details
                </label>
                <textarea
                  id="new-tip-desc"
                  rows={3}
                  required
                  value={newTipDesc}
                  onChange={(e) => setNewTipDesc(e.target.value)}
                  className="w-full rounded border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded bg-[var(--color-accent)] py-2 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)]"
              >
                Publish local tip
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
};
