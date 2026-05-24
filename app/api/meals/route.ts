import { supabase } from '@/lib/supabase';
import type { MealType } from '@/lib/types';

export const runtime = 'nodejs';

const VALID_MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function todayLocal(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

type MealRow = {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

type Totals = { calories: number; protein: number; carbs: number; fat: number };

async function todaySummary(today: string) {
  const [mealsRes, goalsRes] = await Promise.all([
    supabase
      .from('meals')
      .select('*')
      .eq('eaten_on', today)
      .order('eaten_at', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase.from('goals').select('*').eq('user_id', 'me').single(),
  ]);

  if (mealsRes.error) throw new Error(mealsRes.error.message);

  const meals = mealsRes.data ?? [];
  const totals = (meals as MealRow[]).reduce<Totals>(
    (acc, m) => ({
      calories: acc.calories + (m.calories ?? 0),
      protein: acc.protein + (m.protein ?? 0),
      carbs: acc.carbs + (m.carbs ?? 0),
      fat: acc.fat + (m.fat ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
  const goals = goalsRes.data ?? {
    calorie_goal: 2000,
    protein_goal: 150,
    carbs_goal: 250,
    fat_goal: 70,
  };

  return {
    meals,
    totals,
    goals: {
      calorie_goal: goals.calorie_goal,
      protein_goal: goals.protein_goal,
      carbs_goal: goals.carbs_goal ?? 250,
      fat_goal: goals.fat_goal ?? 70,
    },
    remaining: {
      calories: goals.calorie_goal - totals.calories,
      protein: goals.protein_goal - totals.protein,
      carbs: (goals.carbs_goal ?? 250) - totals.carbs,
      fat: (goals.fat_goal ?? 70) - totals.fat,
    },
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const date = url.searchParams.get('date') || todayLocal();
  try {
    const summary = await todaySummary(date);
    return Response.json({ today: date, ...summary });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : 'failed' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { raw_text, description, calories, protein, carbs, fat, meal_type } =
      body;

    if (typeof raw_text !== 'string' || !raw_text.trim()) {
      return Response.json({ error: 'raw_text is required' }, { status: 400 });
    }
    if (
      typeof calories !== 'number' ||
      typeof protein !== 'number' ||
      calories < 0 ||
      protein < 0
    ) {
      return Response.json(
        { error: 'calories and protein must be non-negative numbers' },
        { status: 400 }
      );
    }

    const today = todayLocal();
    const now = new Date().toISOString();

    const validMealType: MealType =
      typeof meal_type === 'string' && VALID_MEAL_TYPES.includes(meal_type as MealType)
        ? (meal_type as MealType)
        : null;

    const { data: inserted, error: insertErr } = await supabase
      .from('meals')
      .insert({
        eaten_on: today,
        eaten_at: now,
        meal_type: validMealType,
        raw_text: raw_text.trim(),
        description: (description || raw_text).toString().slice(0, 200),
        calories: Math.round(calories),
        protein: Math.round(protein),
        carbs: typeof carbs === 'number' ? Math.max(0, Math.round(carbs)) : null,
        fat: typeof fat === 'number' ? Math.max(0, Math.round(fat)) : null,
      })
      .select()
      .single();

    if (insertErr) {
      return Response.json({ error: insertErr.message }, { status: 500 });
    }

    const summary = await todaySummary(today);
    return Response.json({ meal: inserted, ...summary });
  } catch (err) {
    console.error('meals POST error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
