'use client';

import { useEffect, useRef, useState } from 'react';
import type { Goals, Meal, Totals } from '@/lib/types';

type TodayState = {
  meals: Meal[];
  totals: Totals;
  goals: Goals;
};

type Estimate = {
  raw_text: string;
  description: string;
  calories: number;
  protein: number;
  reasoning: string;
};

export default function TodayPage() {
  const [state, setState] = useState<TodayState | null>(null);
  const [text, setText] = useState('');
  const [estimating, setEstimating] = useState(false);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function refresh() {
    const r = await fetch('/api/meals');
    const data = await r.json();
    setState({ meals: data.meals, totals: data.totals, goals: data.goals });
  }

  useEffect(() => {
    refresh();
  }, []);

  async function getEstimate(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || estimating) return;
    setEstimating(true);
    setError(null);
    try {
      const res = await fetch('/api/meals/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong');
      }
      setEstimate({
        raw_text: text.trim(),
        description: data.description,
        calories: data.calories,
        protein: data.protein,
        reasoning: data.reasoning,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setEstimating(false);
    }
  }

  async function confirmSave() {
    if (!estimate || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          raw_text: estimate.raw_text,
          description: estimate.description,
          calories: estimate.calories,
          protein: estimate.protein,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save');
      }
      setText('');
      setEstimate(null);
      await refresh();
      inputRef.current?.focus();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function deleteMeal(id: number) {
    await fetch(`/api/meals/${id}`, { method: 'DELETE' });
    await refresh();
  }

  return (
    <div className="px-4 py-6 pb-44">
      <h1 className="text-2xl font-bold mb-1">Today</h1>
      <p className="text-sm text-zinc-500 mb-5">
        {new Date().toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}
      </p>

      {state && (
        <div className="grid grid-cols-2 gap-3 mb-6">
          <StatCard
            label="Calories"
            consumed={state.totals.calories}
            goal={state.goals.calorie_goal}
            unit="kcal"
            color="emerald"
          />
          <StatCard
            label="Protein"
            consumed={state.totals.protein}
            goal={state.goals.protein_goal}
            unit="g"
            color="blue"
          />
        </div>
      )}

      <div className="space-y-2 mb-4">
        {state?.meals.length === 0 && (
          <p className="text-sm text-zinc-400 text-center py-8">
            No meals logged yet. Describe what you ate below.
          </p>
        )}
        {state?.meals.map((m) => (
          <div
            key={m.id}
            className="bg-white rounded-xl px-4 py-3 border border-zinc-100 flex items-center gap-3"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {m.description || m.raw_text}
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                {m.calories} kcal · {m.protein}g protein
              </p>
            </div>
            <button
              onClick={() => deleteMeal(m.id)}
              className="text-xs text-zinc-400 hover:text-red-500 px-2 py-1"
              aria-label="Delete"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {/* Bottom: either the input form or the preview-and-confirm card */}
      <div className="fixed bottom-16 inset-x-0 z-10 px-4 py-3 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent pt-6">
        <div className="mx-auto max-w-2xl">
          {error && (
            <p className="text-xs text-red-600 mb-2 px-1">{error}</p>
          )}

          {estimate ? (
            <EstimatePreview
              estimate={estimate}
              onChange={setEstimate}
              onCancel={() => {
                setEstimate(null);
                setError(null);
                inputRef.current?.focus();
              }}
              onConfirm={confirmSave}
              saving={saving}
            />
          ) : (
            <form
              onSubmit={getEstimate}
              className="flex items-end gap-2 bg-white rounded-2xl border border-zinc-200 px-3 py-2 shadow-sm"
            >
              <textarea
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    getEstimate(e);
                  }
                }}
                placeholder="What did you eat? e.g. 2 eggs and toast"
                rows={1}
                className="flex-1 resize-none bg-transparent py-2 px-1 text-base focus:outline-none max-h-32"
                disabled={estimating}
              />
              <button
                type="submit"
                disabled={!text.trim() || estimating}
                className="shrink-0 h-10 w-10 rounded-full bg-zinc-900 text-white font-bold disabled:opacity-30 flex items-center justify-center"
                aria-label="Estimate"
              >
                {estimating ? '…' : '↑'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function EstimatePreview({
  estimate,
  onChange,
  onCancel,
  onConfirm,
  saving,
}: {
  estimate: Estimate;
  onChange: (e: Estimate) => void;
  onCancel: () => void;
  onConfirm: () => void;
  saving: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-3 space-y-3">
      <div>
        <p className="text-xs uppercase tracking-wide text-zinc-400 mb-1">
          Estimate · adjust if needed
        </p>
        <input
          value={estimate.description}
          onChange={(e) =>
            onChange({ ...estimate, description: e.target.value })
          }
          className="w-full text-sm font-medium bg-zinc-50 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-zinc-900 border border-transparent"
          placeholder="Description"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs text-zinc-500">Calories</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={estimate.calories}
            onChange={(e) =>
              onChange({
                ...estimate,
                calories: Number(e.target.value) || 0,
              })
            }
            className="w-full mt-1 text-base bg-zinc-50 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-zinc-900 border border-transparent"
          />
        </label>
        <label className="block">
          <span className="text-xs text-zinc-500">Protein (g)</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={estimate.protein}
            onChange={(e) =>
              onChange({
                ...estimate,
                protein: Number(e.target.value) || 0,
              })
            }
            className="w-full mt-1 text-base bg-zinc-50 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-zinc-900 border border-transparent"
          />
        </label>
      </div>
      {estimate.reasoning && (
        <details className="text-xs text-zinc-500">
          <summary className="cursor-pointer select-none">
            How was this estimated?
          </summary>
          <p className="mt-1 leading-relaxed">{estimate.reasoning}</p>
        </details>
      )}
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          disabled={saving}
          className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={saving}
          className="flex-[2] rounded-xl bg-zinc-900 text-white py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {saving ? 'Saving…' : `Save ${estimate.calories} kcal · ${estimate.protein}g`}
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  consumed,
  goal,
  unit,
  color,
}: {
  label: string;
  consumed: number;
  goal: number;
  unit: string;
  color: 'emerald' | 'blue';
}) {
  const remaining = goal - consumed;
  const pct = goal > 0 ? Math.min(100, Math.round((consumed / goal) * 100)) : 0;
  const over = consumed > goal;
  const colorClass = color === 'emerald' ? 'bg-emerald-500' : 'bg-blue-500';

  return (
    <div className="bg-white rounded-2xl p-4 border border-zinc-100">
      <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
        {label}
      </p>
      <p className="text-2xl font-bold mt-1">
        {consumed}
        <span className="text-sm font-normal text-zinc-400"> / {goal}</span>
      </p>
      <p className="text-xs text-zinc-500">
        {over ? (
          <span className="text-red-500">
            {Math.abs(remaining)} {unit} over
          </span>
        ) : (
          <span>
            {remaining} {unit} left
          </span>
        )}
      </p>
      <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
        <div
          className={`h-full ${over ? 'bg-red-500' : colorClass} transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
