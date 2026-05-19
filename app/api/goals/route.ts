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
  });
}

export async function PUT(request: Request) {
  try {
    const { calorie_goal, protein_goal } = await request.json();
    if (
      typeof calorie_goal !== 'number' ||
      typeof protein_goal !== 'number' ||
      calorie_goal < 0 ||
      protein_goal < 0
    ) {
      return Response.json({ error: 'invalid goals' }, { status: 400 });
    }
    const { error } = await supabase
      .from('goals')
      .update({
        calorie_goal: Math.round(calorie_goal),
        protein_goal: Math.round(protein_goal),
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
