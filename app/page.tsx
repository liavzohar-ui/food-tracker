'use client';

import { useEffect, useRef, useState } from 'react';
import type { Goals, Meal, MealType, Totals } from '@/lib/types';
import { compressImage } from '@/lib/imageCompress';

type TodayState = {
  meals: Meal[];
  totals: Totals;
  goals: Goals;
};

type EditState = {
  id?: number; // present when editing existing meal
  raw_text: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal_type: MealType;
  reasoning?: string;
};

const MEAL_TYPES: { value: MealType; label: string }[] = [
  { value: null, label: '— No tag —' },
  { value: 'breakfast', label: '🌅 Breakfast' },
  { value: 'lunch', label: '🥪 Lunch' },
  { value: 'dinner', label: '🍽️ Dinner' },
  { value: 'snack', label: '🍎 Snack' },
];

function defaultMealType(): MealType {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'breakfast';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

export default function TodayPage() {
  const [state, setState] = useState<TodayState | null>(null);
  const [text, setText] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    const r = await fetch('/api/meals');
    const data = await r.json();
    setState({ meals: data.meals, totals: data.totals, goals: data.goals });
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImage(file);
      setImageData(dataUrl);
    } catch {
      setError('Could not read that image.');
    } finally {
      // Reset so the same file can be picked again
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function getEstimate(e: React.FormEvent) {
    e.preventDefault();
    if ((!text.trim() && !imageData) || estimating) return;
    setEstimating(true);
    setError(null);
    try {
      const res = await fetch('/api/meals/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          image: imageData,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong');
      }
      setEdit({
        raw_text: text.trim() || (imageData ? 'Photo-logged meal' : ''),
        description: data.description,
        calories: data.calories,
        protein: data.protein,
        carbs: data.carbs ?? 0,
        fat: data.fat ?? 0,
        meal_type: defaultMealType(),
        reasoning: data.reasoning,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setEstimating(false);
    }
  }

  async function confirmSave() {
    if (!edit || saving) return;
    setSaving(true);
    setError(null);
    try {
      let res: Response;
      if (edit.id) {
        // Editing an existing meal
        res = await fetch(`/api/meals/${edit.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: edit.description,
            calories: edit.calories,
            protein: edit.protein,
            carbs: edit.carbs,
            fat: edit.fat,
            meal_type: edit.meal_type,
          }),
        });
      } else {
        // Saving a new meal
        res = await fetch('/api/meals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            raw_text: edit.raw_text,
            description: edit.description,
            calories: edit.calories,
            protein: edit.protein,
            carbs: edit.carbs,
            fat: edit.fat,
            meal_type: edit.meal_type,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setText('');
      setImageData(null);
      setEdit(null);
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

  function startEdit(m: Meal) {
    setEdit({
      id: m.id,
      raw_text: m.raw_text,
      description: m.description || m.raw_text,
      calories: m.calories,
      protein: m.protein,
      carbs: m.carbs ?? 0,
      fat: m.fat ?? 0,
      meal_type: m.meal_type ?? null,
    });
  }

  // Group meals by meal_type
  const grouped = (() => {
    if (!state) return null;
    const groups: Record<string, Meal[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
      other: [],
    };
    for (const m of state.meals) {
      const key = (m.meal_type as string) || 'other';
      (groups[key] || groups.other).push(m);
    }
    return groups;
  })();

  const GROUP_LABELS: Record<string, string> = {
    breakfast: '🌅 Breakfast',
    lunch: '🥪 Lunch',
    dinner: '🍽️ Dinner',
    snack: '🍎 Snack',
    other: 'Other',
  };

  return (
    <div className="px-4 py-6 pb-56">
      <h1 className="text-2xl font-bold mb-1">Today</h1>
      <p className="text-sm text-zinc-500 mb-5">
        {new Date().toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}
      </p>

      {state && (
        <>
          <BigStatCard
            label="Calories"
            consumed={state.totals.calories}
            goal={state.goals.calorie_goal}
            unit="kcal"
          />
          <div className="grid grid-cols-3 gap-2 mb-6 mt-3">
            <SmallStatCard
              label="Protein"
              consumed={state.totals.protein}
              goal={state.goals.protein_goal}
              unit="g"
              color="blue"
            />
            <SmallStatCard
              label="Carbs"
              consumed={state.totals.carbs}
              goal={state.goals.carbs_goal}
              unit="g"
              color="amber"
            />
            <SmallStatCard
              label="Fat"
              consumed={state.totals.fat}
              goal={state.goals.fat_goal}
              unit="g"
              color="rose"
            />
          </div>
        </>
      )}

      {/* Meals grouped */}
      <div className="space-y-4 mb-4">
        {state?.meals.length === 0 && (
          <p className="text-sm text-zinc-400 text-center py-8">
            Nothing logged yet. Describe what you ate, or snap a label.
          </p>
        )}
        {grouped &&
          Object.entries(grouped).map(([key, meals]) =>
            meals.length === 0 ? null : (
              <div key={key}>
                <h2 className="text-xs font-medium text-zinc-500 uppercase tracking-wide mb-1 px-1">
                  {GROUP_LABELS[key]}
                </h2>
                <div className="space-y-2">
                  {meals.map((m) => (
                    <MealCard
                      key={m.id}
                      meal={m}
                      onEdit={() => startEdit(m)}
                      onDelete={() => deleteMeal(m.id)}
                    />
                  ))}
                </div>
              </div>
            )
          )}
      </div>

      {/* Bottom: input form or preview */}
      <div className="fixed bottom-16 inset-x-0 z-10 px-4 py-3 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent pt-6">
        <div className="mx-auto max-w-2xl">
          {error && (
            <p className="text-xs text-red-600 mb-2 px-1">{error}</p>
          )}

          {edit ? (
            <EstimatePreview
              edit={edit}
              onChange={setEdit}
              onCancel={() => {
                setEdit(null);
                setError(null);
                inputRef.current?.focus();
              }}
              onConfirm={confirmSave}
              saving={saving}
            />
          ) : (
            <form
              onSubmit={getEstimate}
              className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden"
            >
              {imageData && (
                <div className="flex items-center gap-2 p-2 pb-0">
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageData}
                      alt="To analyze"
                      className="h-14 w-14 rounded-lg object-cover border border-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={() => setImageData(null)}
                      className="absolute -top-1.5 -right-1.5 bg-zinc-900 text-white rounded-full w-5 h-5 text-xs leading-none flex items-center justify-center"
                      aria-label="Remove image"
                    >
                      ×
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Photo attached. Add notes (e.g. "2 servings") or send.
                  </p>
                </div>
              )}
              <div className="flex items-end gap-2 px-3 py-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="shrink-0 h-10 w-10 rounded-full bg-zinc-100 text-zinc-700 flex items-center justify-center"
                  aria-label="Add photo"
                  disabled={estimating}
                >
                  📷
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={onPickImage}
                  className="hidden"
                />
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
                  placeholder={
                    imageData
                      ? 'Optional notes about the photo'
                      : 'What did you eat?'
                  }
                  rows={1}
                  className="flex-1 resize-none bg-transparent py-2 px-1 text-base focus:outline-none max-h-32"
                  disabled={estimating}
                />
                <button
                  type="submit"
                  disabled={(!text.trim() && !imageData) || estimating}
                  className="shrink-0 h-10 w-10 rounded-full bg-zinc-900 text-white font-bold disabled:opacity-30 flex items-center justify-center"
                  aria-label="Estimate"
                >
                  {estimating ? '…' : '↑'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function MealCard({
  meal,
  onEdit,
  onDelete,
}: {
  meal: Meal;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="bg-white rounded-xl px-3 py-2.5 border border-zinc-100 flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">
          {meal.description || meal.raw_text}
        </p>
        <p className="text-xs text-zinc-500 mt-0.5">
          {meal.calories} kcal · {meal.protein}g P
          {meal.carbs != null && ` · ${meal.carbs}g C`}
          {meal.fat != null && ` · ${meal.fat}g F`}
        </p>
      </div>
      <button
        onClick={onEdit}
        className="text-zinc-400 hover:text-zinc-900 p-1.5"
        aria-label="Edit"
      >
        ✎
      </button>
      <button
        onClick={onDelete}
        className="text-zinc-400 hover:text-red-500 p-1.5"
        aria-label="Delete"
      >
        ✕
      </button>
    </div>
  );
}

function EstimatePreview({
  edit,
  onChange,
  onCancel,
  onConfirm,
  saving,
}: {
  edit: EditState;
  onChange: (e: EditState) => void;
  onCancel: () => void;
  onConfirm: () => void;
  saving: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-3 space-y-3">
      <p className="text-xs uppercase tracking-wide text-zinc-400">
        {edit.id ? 'Edit meal' : 'Estimate · adjust if needed'}
      </p>
      <input
        value={edit.description}
        onChange={(e) => onChange({ ...edit, description: e.target.value })}
        className="w-full text-sm font-medium bg-zinc-50 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-zinc-900 border border-transparent"
        placeholder="Description"
      />
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            { key: 'calories', label: 'kcal' },
            { key: 'protein', label: 'P (g)' },
            { key: 'carbs', label: 'C (g)' },
            { key: 'fat', label: 'F (g)' },
          ] as const
        ).map((f) => (
          <label key={f.key} className="block">
            <span className="text-[10px] uppercase tracking-wide text-zinc-500">
              {f.label}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={edit[f.key]}
              onChange={(e) =>
                onChange({
                  ...edit,
                  [f.key]: Number(e.target.value) || 0,
                })
              }
              className="w-full mt-0.5 text-base bg-zinc-50 rounded-lg px-2 py-2 focus:outline-none focus:bg-white focus:border-zinc-900 border border-transparent text-center"
            />
          </label>
        ))}
      </div>
      <select
        value={edit.meal_type ?? ''}
        onChange={(e) =>
          onChange({
            ...edit,
            meal_type: (e.target.value || null) as MealType,
          })
        }
        className="w-full bg-zinc-50 rounded-lg px-3 py-2 text-sm border border-transparent focus:bg-white focus:border-zinc-900 focus:outline-none"
      >
        {MEAL_TYPES.map((m) => (
          <option key={String(m.value)} value={m.value ?? ''}>
            {m.label}
          </option>
        ))}
      </select>
      {edit.reasoning && (
        <details className="text-xs text-zinc-500">
          <summary className="cursor-pointer select-none">
            How was this estimated?
          </summary>
          <p className="mt-1 leading-relaxed">{edit.reasoning}</p>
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
          {saving
            ? 'Saving…'
            : edit.id
            ? 'Save changes'
            : `Save ${edit.calories} kcal · ${edit.protein}g P`}
        </button>
      </div>
    </div>
  );
}

function BigStatCard({
  label,
  consumed,
  goal,
  unit,
}: {
  label: string;
  consumed: number;
  goal: number;
  unit: string;
}) {
  const remaining = goal - consumed;
  const pct = goal > 0 ? Math.min(100, Math.round((consumed / goal) * 100)) : 0;
  const over = consumed > goal;
  return (
    <div className="bg-white rounded-2xl p-4 border border-zinc-100">
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
          {label}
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
      </div>
      <p className="text-3xl font-bold mt-1">
        {consumed}
        <span className="text-sm font-normal text-zinc-400"> / {goal}</span>
      </p>
      <div className="mt-2 h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
        <div
          className={`h-full ${over ? 'bg-red-500' : 'bg-emerald-500'} transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function SmallStatCard({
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
  color: 'blue' | 'amber' | 'rose';
}) {
  const remaining = goal - consumed;
  const pct = goal > 0 ? Math.min(100, Math.round((consumed / goal) * 100)) : 0;
  const over = consumed > goal;
  const colorClass =
    color === 'blue'
      ? 'bg-blue-500'
      : color === 'amber'
      ? 'bg-amber-500'
      : 'bg-rose-500';
  return (
    <div className="bg-white rounded-xl p-2.5 border border-zinc-100">
      <p className="text-[10px] uppercase font-medium text-zinc-500 tracking-wide">
        {label}
      </p>
      <p className="text-lg font-bold leading-tight">
        {consumed}
        <span className="text-xs font-normal text-zinc-400"> / {goal}</span>
      </p>
      <p className="text-[10px] text-zinc-500 leading-tight">
        {over ? (
          <span className="text-red-500">
            +{Math.abs(remaining)} {unit}
          </span>
        ) : (
          <span>
            -{remaining} {unit}
          </span>
        )}
      </p>
      <div className="mt-1 h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
        <div
          className={`h-full ${over ? 'bg-red-500' : colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
