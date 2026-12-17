import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Lock, MapPin, ThumbsUp } from 'lucide-react';
import { SpotlightCard } from '../components/ReactBits';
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
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 border-b border-[#DDE3EC] pb-6">
        <p className="font-mono text-xs text-[#526075]">Transfer-Point Radar</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#162032]">
          Context-aware station &amp; layover knowledge
        </h1>
        <p className="mt-2 text-sm text-[#526075]">
          Filter practical food, charging, waiting, and shared-auto tips by your exact
          transfer hub and available minutes.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 rounded-xl border border-[#0D6E52]/30 bg-[#0D6E52]/10 px-4 py-3 text-sm font-medium text-[#0D6E52]"
        >
          {notice}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <SpotlightCard className="p-5">
            <search>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="hub-loc" className="mb-1 block text-xs font-medium text-[#526075]">
                    Transfer hub
                  </label>
                  <select
                    id="hub-loc"
                    value={tipLocation}
                    onChange={(e) => setTipLocation(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                  >
                    <option value="kochi">Kochi (Ernakulam / COK)</option>
                    <option value="kayamkulam">Kayamkulam Junction</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="hub-cat" className="mb-1 block text-xs font-medium text-[#526075]">
                    Category
                  </label>
                  <select
                    id="hub-cat"
                    value={tipCategory}
                    onChange={(e) => setTipCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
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
                  <div className="mb-1 flex items-center justify-between text-xs font-medium text-[#526075]">
                    <label htmlFor="hub-slider" className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                      Layover
                    </label>
                    <span className="font-mono font-semibold text-[#162032]">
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
                    className="mt-2 w-full accent-[#D97706]"
                  />
                </div>
              </div>
            </search>
          </SpotlightCard>

          <div className="space-y-3">
            {tips.map((tip) => (
              <SpotlightCard key={tip.tipId} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-[#B45309]">
                    <MapPin className="h-3 w-3" />
                    {tip.category}
                  </span>
                  <span className="font-mono text-[11px] text-[#526075]">
                    ~{tip.estimatedMinutesNeeded}m needed · Observed {tip.lastObservedAt}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-base font-semibold text-[#162032]">
                  {tip.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#526075]">
                  {tip.description}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-[#DDE3EC] pt-2.5 text-xs text-[#526075]">
                  <span>By {tip.authorName} · User-submitted</span>
                  <button
                    type="button"
                    onClick={() => handleHelpfulVote(tip.tipId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] px-2.5 py-1 font-mono text-xs text-[#162032] hover:border-[#0D6E52]"
                  >
                    <ThumbsUp className="h-3.5 w-3.5 text-[#0D6E52]" />
                    {tip.helpfulCount}
                  </button>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </div>

        <div>
          <SpotlightCard className="p-6">
            <h2 className="mb-3 font-display text-lg font-semibold text-[#162032]">
              Share a transfer-point tip
            </h2>
            {!user ? (
              <div className="rounded-lg border border-[#DDE3EC] bg-[#F4F6F9] p-4 text-xs text-[#526075]">
                <p className="flex items-center gap-1.5 font-medium text-[#162032]">
                  <Lock className="h-3.5 w-3.5" />
                  Sign in required to publish tips
                </p>
                <Link
                  to="/auth"
                  className="mt-2 inline-block font-mono font-semibold text-[#0D6E52] hover:underline"
                >
                  Sign in →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleAddTip} className="space-y-3.5">
              <div>
                <label htmlFor="new-tip-title" className="mb-1 block text-xs font-medium text-[#526075]">
                  Tip title
                </label>
                <input
                  id="new-tip-title"
                  type="text"
                  required
                  placeholder="e.g. Fast dosa counter near Platform 2"
                  value={newTipTitle}
                  onChange={(e) => setNewTipTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-tip-cat" className="mb-1 block text-xs font-medium text-[#526075]">
                    Category
                  </label>
                  <select
                    id="new-tip-cat"
                    value={newTipCat}
                    onChange={(e) => setNewTipCat(e.target.value as TipCategory)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                  >
                    <option value="food">Food</option>
                    <option value="charging">Charging</option>
                    <option value="waiting">Waiting area</option>
                    <option value="transport">Local transport</option>
                    <option value="transfer">Transfer advice</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-tip-mins" className="mb-1 block text-xs font-medium text-[#526075]">
                    Minutes needed
                  </label>
                  <input
                    id="new-tip-mins"
                    type="number"
                    min={5}
                    max={120}
                    value={newTipMins}
                    onChange={(e) => setNewTipMins(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-tip-desc" className="mb-1 block text-xs font-medium text-[#526075]">
                  Practical details
                </label>
                <textarea
                  id="new-tip-desc"
                  rows={3}
                  required
                  placeholder="Exact gate, walking time, cost, or socket availability"
                  value={newTipDesc}
                  onChange={(e) => setNewTipDesc(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#162032]"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#162032] py-2.5 text-sm font-semibold text-white hover:bg-[#23324d]"
              >
                Publish local tip
              </button>
            </form>
            )}
          </SpotlightCard>
        </div>
      </div>
    </main>
  );
};
