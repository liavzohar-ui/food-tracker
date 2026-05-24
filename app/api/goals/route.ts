import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function GET() {
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', 'me')
    .single();
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({
    calorie_goal: data.calorie_goal,
    protein_goal: data.protein_goal,
    carbs_goal: data.carbs_goal ?? 250,
    fat_goal: data.fat_goal ?? 70,
  });
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { calorie_goal, protein_goal, carbs_goal, fat_goal } = body;
    const nums = { calorie_goal, protein_goal, carbs_goal, fat_goal };
    for (const [k, v] of Object.entries(nums)) {
      if (typeof v !== 'number' || v < 0) {
        return Response.json({ error: `invalid ${k}` }, { status: 400 });
      }
    }
    const { error } = await supabase
      .from('goals')
      .update({
        calorie_goal: Math.round(calorie_goal),
        protein_goal: Math.round(protein_goal),
        carbs_goal: Math.round(carbs_goal),
        fat_goal: Math.round(fat_goal),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', 'me');
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error('goals PUT error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
