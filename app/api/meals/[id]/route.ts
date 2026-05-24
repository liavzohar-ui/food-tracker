import { supabase } from '@/lib/supabase';
import type { MealType } from '@/lib/types';

export const runtime = 'nodejs';

const VALID_MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  const { error } = await supabase.from('meals').delete().eq('id', id);
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const body = await request.json();
    const { description, calories, protein, carbs, fat, meal_type } = body;

    const patch: Record<string, unknown> = {};
    if (typeof description === 'string') {
      patch.description = description.slice(0, 200);
    }
    if (typeof calories === 'number' && calories >= 0) {
      patch.calories = Math.round(calories);
    }
    if (typeof protein === 'number' && protein >= 0) {
      patch.protein = Math.round(protein);
    }
    if (typeof carbs === 'number' && carbs >= 0) {
      patch.carbs = Math.round(carbs);
    }
    if (typeof fat === 'number' && fat >= 0) {
      patch.fat = Math.round(fat);
    }
    if (meal_type === null) {
      patch.meal_type = null;
    } else if (
      typeof meal_type === 'string' &&
      VALID_MEAL_TYPES.includes(meal_type as MealType)
    ) {
      patch.meal_type = meal_type;
    }

    if (Object.keys(patch).length === 0) {
      return Response.json({ error: 'nothing to update' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('meals')
      .update(patch)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json(data);
  } catch (err) {
    console.error('PATCH meal error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
