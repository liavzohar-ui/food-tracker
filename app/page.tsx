'use client';

import { useEffect, useRef, useState } from 'react';
import type { Goals, Meal, MealType, Totals } from '@/lib/types';
import { compressImage } from '@/lib/imageCompress';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  Camera,
  Send,
  Loader2,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  CalendarDays,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { format, parseISO, isToday, isYesterday, addDays, subDays } from 'date-fns';

type TodayState = {
  today: string;
  meals: Meal[];
  totals: Totals;
  goals: Goals;
  weekly_avg: Totals;
  weekly_days_logged: number;
};

type EditState = {
  id?: number;
  raw_text: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meal_type: MealType;
  reasoning?: string;
};

const MEAL_TYPE_LABELS: Record<string, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

const MEAL_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'none', label: 'No tag' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

function defaultMealType(): MealType {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'breakfast';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(d.getDate()).padStart(2, '0')}`;
}

function dateLabel(dateStr: string): string {
  const d = parseISO(dateStr);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'EEE, MMM d');
}

export default function TodayPage() {
  const [viewedDate, setViewedDate] = useState<string>(todayStr());
  const [state, setState] = useState<TodayState | null>(null);
  const [text, setText] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isViewingToday = viewedDate === todayStr();

  async function refresh(date: string = viewedDate) {
    const r = await fetch(`/api/meals?date=${date}`);
    const data = await r.json();
    setState({
      today: data.today,
      meals: data.meals,
      totals: data.totals,
      goals: data.goals,
      weekly_avg: data.weekly_avg,
      weekly_days_logged: data.weekly_days_logged,
    });
  }

  useEffect(() => {
    refresh(viewedDate);
  }, [viewedDate]);

  function goToDate(d: Date) {
    setViewedDate(fmtDateStr(d));
    setCalOpen(false);
  }

  async function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImage(file);
      setImageData(dataUrl);
    } catch {
      toast.error('Could not read that image.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function getEstimate(e: React.FormEvent) {
    e.preventDefault();
    if ((!text.trim() && !imageData) || estimating) return;
    setEstimating(true);
    try {
      const res = await fetch('/api/meals/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim(), image: imageData }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');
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
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setEstimating(false);
    }
  }

  async function confirmSave() {
    if (!edit || saving) return;
    setSaving(true);
    try {
      const res = edit.id
        ? await fetch(`/api/meals/${edit.id}`, {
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
          })
        : await fetch('/api/meals', {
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
              eaten_on: viewedDate,
            }),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      toast.success(
        edit.id
          ? 'Meal updated'
          : isViewingToday
          ? 'Meal logged'
          : `Logged to ${dateLabel(viewedDate)}`
      );
      setText('');
      setImageData(null);
      setEdit(null);
      await refresh();
      inputRef.current?.focus();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function deleteMeal(id: number) {
    await fetch(`/api/meals/${id}`, { method: 'DELETE' });
    await refresh();
    toast.success('Meal removed');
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

  return (
    <div className="px-4 py-6 pb-60">
      <div className="mb-5 flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {dateLabel(viewedDate)}
          </h1>
          <p className="text-sm text-muted-foreground">
            {format(parseISO(viewedDate), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              setViewedDate(fmtDateStr(subDays(parseISO(viewedDate), 1)))
            }
            aria-label="Previous day"
            className="h-8 w-8"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover open={calOpen} onOpenChange={setCalOpen}>
            <PopoverTrigger
              className={cn(
                'inline-flex items-center justify-center rounded-md border border-input bg-background text-sm h-8 px-2.5 hover:bg-accent transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
              aria-label="Pick a date"
            >
              <CalendarDays className="h-3.5 w-3.5" />
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={parseISO(viewedDate)}
                onSelect={(d) => d && goToDate(d)}
                disabled={(d) => d > new Date()}
              />
            </PopoverContent>
          </Popover>
          <Button
            variant="ghost"
            size="icon"
            onClick={() =>
              setViewedDate(fmtDateStr(addDays(parseISO(viewedDate), 1)))
            }
            disabled={isViewingToday}
            aria-label="Next day"
            className="h-8 w-8"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isViewingToday && (
        <button
          onClick={() => setViewedDate(todayStr())}
          className="mb-4 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          ← Jump to today
        </button>
      )}

      {state && (
        <>
          <BigStatCard
            label="Calories"
            consumed={state.totals.calories}
            goal={state.goals.calorie_goal}
            weeklyAvg={state.weekly_avg.calories}
            daysLogged={state.weekly_days_logged}
            unit="kcal"
          />
          <div className="grid grid-cols-3 gap-2 mt-3 mb-6">
            <SmallStatCard
              label="Protein"
              consumed={state.totals.protein}
              goal={state.goals.protein_goal}
              weeklyAvg={state.weekly_avg.protein}
              unit="g"
              accent="bg-chart-2"
            />
            <SmallStatCard
              label="Carbs"
              consumed={state.totals.carbs}
              goal={state.goals.carbs_goal}
              weeklyAvg={state.weekly_avg.carbs}
              unit="g"
              accent="bg-chart-3"
            />
            <SmallStatCard
              label="Fat"
              consumed={state.totals.fat}
              goal={state.goals.fat_goal}
              weeklyAvg={state.weekly_avg.fat}
              unit="g"
              accent="bg-chart-4"
            />
          </div>
        </>
      )}

      <div className="space-y-5 mb-4">
        {state?.meals.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="py-10 text-center">
              <p className="text-sm text-muted-foreground">
                Nothing logged{isViewingToday ? ' yet' : ' for this day'}.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Describe what you ate or snap a label below.
              </p>
            </CardContent>
          </Card>
        )}
        {grouped &&
          Object.entries(grouped).map(([key, meals]) =>
            meals.length === 0 ? null : (
              <div key={key}>
                <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 px-1">
                  {MEAL_TYPE_LABELS[key] ?? 'Other'}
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

      <div className="fixed bottom-16 inset-x-0 z-10 px-4 pt-6 pb-3 bg-gradient-to-t from-background via-background to-transparent">
        <div className="mx-auto max-w-2xl">
          {edit ? (
            <EstimatePreview
              edit={edit}
              onChange={setEdit}
              onCancel={() => {
                setEdit(null);
                inputRef.current?.focus();
              }}
              onConfirm={confirmSave}
              saving={saving}
              loggingTo={isViewingToday ? null : dateLabel(viewedDate)}
            />
          ) : (
            <Card className="shadow-md py-0">
              <CardContent className="p-2">
                {!isViewingToday && (
                  <div className="px-2 pt-1 pb-2 text-[11px] text-muted-foreground">
                    Logging to <span className="font-medium text-foreground">{dateLabel(viewedDate)}</span>
                  </div>
                )}
                {imageData && (
                  <div className="flex items-center gap-2 p-1 pb-2 border-b border-border mb-2">
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageData}
                        alt="To analyze"
                        className="h-14 w-14 rounded-md object-cover border border-border"
                      />
                      <button
                        type="button"
                        onClick={() => setImageData(null)}
                        className="absolute -top-1.5 -right-1.5 bg-foreground text-background rounded-full h-5 w-5 flex items-center justify-center"
                        aria-label="Remove image"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Photo attached. Add notes (e.g. &quot;2 servings&quot;)
                      or send.
                    </p>
                  </div>
                )}
                <form
                  onSubmit={getEstimate}
                  className="flex items-end gap-1.5"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => fileRef.current?.click()}
                    disabled={estimating}
                    className="shrink-0"
                    aria-label="Add photo"
                  >
                    <Camera className="h-5 w-5" />
                  </Button>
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
                    className="flex-1 resize-none bg-transparent py-2.5 px-1 text-base focus:outline-none max-h-32"
                    disabled={estimating}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={(!text.trim() && !imageData) || estimating}
                    aria-label="Estimate"
                  >
                    {estimating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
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
    <Card>
      <CardContent className="px-3 py-2 flex items-center gap-1">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {meal.description || meal.raw_text}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {meal.calories} kcal · {meal.protein}g P
            {meal.carbs != null && ` · ${meal.carbs}g C`}
            {meal.fat != null && ` · ${meal.fat}g F`}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label="Edit"
          className="h-8 w-8 text-muted-foreground"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          aria-label="Delete"
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </CardContent>
    </Card>
  );
}

function EstimatePreview({
  edit,
  onChange,
  onCancel,
  onConfirm,
  saving,
  loggingTo,
}: {
  edit: EditState;
  onChange: (e: EditState) => void;
  onCancel: () => void;
  onConfirm: () => void;
  saving: boolean;
  loggingTo: string | null;
}) {
  return (
    <Card className="shadow-md py-0">
      <CardContent className="p-3 space-y-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
            {edit.id ? 'Edit meal' : 'Estimate — adjust if needed'}
          </Badge>
          {loggingTo && !edit.id && (
            <span className="text-[10px] text-muted-foreground">
              for <span className="text-foreground font-medium">{loggingTo}</span>
            </span>
          )}
        </div>
        <Input
          value={edit.description}
          onChange={(e) => onChange({ ...edit, description: e.target.value })}
          placeholder="Description"
          className="text-sm"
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
            <div key={f.key} className="space-y-1">
              <label className="text-[10px] uppercase tracking-wide text-muted-foreground block text-center">
                {f.label}
              </label>
              <Input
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
                className="text-center text-base font-medium"
              />
            </div>
          ))}
        </div>
        <Select
          value={edit.meal_type ?? 'none'}
          onValueChange={(v) =>
            onChange({
              ...edit,
              meal_type: (v === 'none' ? null : v) as MealType,
            })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Tag a meal type" />
          </SelectTrigger>
          <SelectContent>
            {MEAL_TYPE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {edit.reasoning && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none flex items-center gap-1">
              <ChevronDown className="h-3 w-3" />
              How was this estimated?
            </summary>
            <p className="mt-1 leading-relaxed pl-4">{edit.reasoning}</p>
          </details>
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={saving}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={saving}
            className="flex-[2]"
          >
            {saving
              ? 'Saving…'
              : edit.id
              ? 'Save changes'
              : `Save ${edit.calories} kcal · ${edit.protein}g P`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BigStatCard({
  label,
  consumed,
  goal,
  weeklyAvg,
  daysLogged,
  unit,
}: {
  label: string;
  consumed: number;
  goal: number;
  weeklyAvg: number;
  daysLogged: number;
  unit: string;
}) {
  const remaining = goal - consumed;
  const pct = goal > 0 ? Math.min(100, Math.round((consumed / goal) * 100)) : 0;
  const over = consumed > goal;
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-baseline justify-between mb-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {label}
          </p>
          <p className="text-xs">
            {over ? (
              <span className="text-destructive font-medium">
                +{Math.abs(remaining)} {unit}
              </span>
            ) : (
              <span className="text-muted-foreground">
                {remaining} {unit} left
              </span>
            )}
          </p>
        </div>
        <p className="text-3xl font-bold tabular-nums">
          {consumed}
          <span className="text-base font-normal text-muted-foreground">
            {' '}
            / {goal}
          </span>
        </p>
        <Progress
          value={pct}
          className={cn('mt-3 h-2', over && '[&>div]:bg-destructive')}
        />
        {daysLogged > 0 && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            <span className="text-foreground font-medium tabular-nums">
              {weeklyAvg}
            </span>{' '}
            {unit} 7-day avg
            <span className="text-muted-foreground/70">
              {' '}
              · {daysLogged} day{daysLogged === 1 ? '' : 's'} logged
            </span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function SmallStatCard({
  label,
  consumed,
  goal,
  weeklyAvg,
  unit,
  accent,
}: {
  label: string;
  consumed: number;
  goal: number;
  weeklyAvg: number;
  unit: string;
  accent: string;
}) {
  const remaining = goal - consumed;
  const pct = goal > 0 ? Math.min(100, Math.round((consumed / goal) * 100)) : 0;
  const over = consumed > goal;
  return (
    <Card>
      <CardContent className="px-2.5 py-2">
        <p className="text-[10px] uppercase font-medium text-muted-foreground tracking-wide">
          {label}
        </p>
        <p className="text-lg font-bold leading-tight tabular-nums">
          {consumed}
          <span className="text-xs font-normal text-muted-foreground">
            {' '}
            / {goal}
          </span>
        </p>
        <p
          className={cn(
            'text-[10px] leading-tight',
            over ? 'text-destructive font-medium' : 'text-muted-foreground'
          )}
        >
          {over ? `+${Math.abs(remaining)}` : `-${remaining}`} {unit}
        </p>
        <div className="mt-1 h-1 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={cn('h-full', over ? 'bg-destructive' : accent)}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground">
          avg <span className="text-foreground tabular-nums">{weeklyAvg}</span>
        </p>
      </CardContent>
    </Card>
  );
}
