'use client';

import { useEffect, useState } from 'react';

export default function SettingsPage() {
  const [calorieGoal, setCalorieGoal] = useState<string>('');
  const [proteinGoal, setProteinGoal] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/goals')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setCalorieGoal(String(data.calorie_goal ?? 2000));
        setProteinGoal(String(data.protein_goal ?? 150));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calorie_goal: Number(calorieGoal),
          protein_goal: Number(proteinGoal),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save');
      }
      setSavedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold mb-1">Daily Goals</h1>
      <p className="text-sm text-zinc-500 mb-6">
        Set your daily targets for calories and protein.
      </p>

      {loading ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : (
        <form onSubmit={save} className="space-y-5">
          <div>
            <label className="block text-sm font-medium mb-1.5">
              Calories per day
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={calorieGoal}
              onChange={(e) => setCalorieGoal(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-lg focus:border-zinc-900 focus:outline-none"
              placeholder="2000"
            />
            <p className="text-xs text-zinc-500 mt-1">kcal</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">
              Protein per day
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={proteinGoal}
              onChange={(e) => setProteinGoal(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-lg focus:border-zinc-900 focus:outline-none"
              placeholder="150"
            />
            <p className="text-xs text-zinc-500 mt-1">grams</p>
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-zinc-900 text-white py-3 font-medium disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save goals'}
          </button>

          {savedAt && !saving && (
            <p className="text-sm text-emerald-600 text-center">
              Saved {savedAt.toLocaleTimeString()}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
