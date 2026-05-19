import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';

function todayLocal(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

async function todaySummary(today: string) {
  const [mealsRes, goalsRes] = await Promise.all([
    supabase
      .from('meals')
      .select('*')
      .eq('eaten_on', today)
      .order('created_at', { ascending: true }),
    supabase.from('goals').select('*').eq('user_id', 'me').single(),
  ]);

  if (mealsRes.error) throw new Error(mealsRes.error.message);

  const meals = mealsRes.data ?? [];
  const totals = meals.reduce(
    (acc, m) => ({
      calories: acc.calories + (m.calories ?? 0),
      protein: acc.protein + (m.protein ?? 0),
    }),
    { calories: 0, protein: 0 }
  );
  const goals = goalsRes.data ?? { calorie_goal: 2000, protein_goal: 150 };

  return {
    meals,
    totals,
    goals: { calorie_goal: goals.calorie_goal, protein_goal: goals.protein_goal },
    remaining: {
      calories: goals.calorie_goal - totals.calories,
      protein: goals.protein_goal - totals.protein,
    },
  };
}

export async function GET() {
  const today = todayLocal();
  try {
    const summary = await todaySummary(today);
    return Response.json({ today, ...summary });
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
    const { raw_text, description, calories, protein } = body;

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

    const { data: inserted, error: insertErr } = await supabase
      .from('meals')
      .insert({
        eaten_on: today,
        raw_text: raw_text.trim(),
        description: (description || raw_text).toString().slice(0, 200),
        calories: Math.round(calories),
        protein: Math.round(protein),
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
