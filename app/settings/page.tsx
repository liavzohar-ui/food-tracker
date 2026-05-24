'use client';

import { useEffect, useState } from 'react';

type GoalsForm = {
  calorie_goal: string;
  protein_goal: string;
  carbs_goal: string;
  fat_goal: string;
};

const FIELDS: {
  key: keyof GoalsForm;
  label: string;
  unit: string;
  placeholder: string;
}[] = [
  { key: 'calorie_goal', label: 'Calories per day', unit: 'kcal', placeholder: '2000' },
  { key: 'protein_goal', label: 'Protein per day', unit: 'grams', placeholder: '150' },
  { key: 'carbs_goal', label: 'Carbs per day', unit: 'grams', placeholder: '250' },
  { key: 'fat_goal', label: 'Fat per day', unit: 'grams', placeholder: '70' },
];

export default function SettingsPage() {
  const [form, setForm] = useState<GoalsForm>({
    calorie_goal: '',
    protein_goal: '',
    carbs_goal: '',
    fat_goal: '',
  });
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
        setForm({
          calorie_goal: String(data.calorie_goal ?? 2000),
          protein_goal: String(data.protein_goal ?? 150),
          carbs_goal: String(data.carbs_goal ?? 250),
          fat_goal: String(data.fat_goal ?? 70),
        });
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
          calorie_goal: Number(form.calorie_goal),
          protein_goal: Number(form.protein_goal),
          carbs_goal: Number(form.carbs_goal),
          fat_goal: Number(form.fat_goal),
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

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <div className="px-4 py-6 pb-24">
      <h1 className="text-2xl font-bold mb-1">Daily Goals</h1>
      <p className="text-sm text-zinc-500 mb-6">
        Set your daily targets for each macro.
      </p>

      {loading ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : (
        <form onSubmit={save} className="space-y-4">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label className="block text-sm font-medium mb-1.5">
                {f.label}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={form[f.key]}
                onChange={(e) =>
                  setForm({ ...form, [f.key]: e.target.value })
                }
                className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-lg focus:border-zinc-900 focus:outline-none"
                placeholder={f.placeholder}
              />
              <p className="text-xs text-zinc-500 mt-1">{f.unit}</p>
            </div>
          ))}

          {error && <p className="text-sm text-red-600">{error}</p>}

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

      <div className="mt-10 pt-6 border-t border-zinc-200">
        <h2 className="text-sm font-medium text-zinc-500 mb-3">Account</h2>
        <button
          onClick={logout}
          className="w-full rounded-xl border border-zinc-200 py-3 text-sm font-medium text-zinc-700"
        >
          Sign out
        </button>
        <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
          To change your password, update the <code>APP_PASSWORD</code> env var
          in your Vercel project settings and redeploy.
        </p>
      </div>
    </div>
  );
}
