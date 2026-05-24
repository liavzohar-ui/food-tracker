import { supabase } from './supabase';
import type { FoodLibraryEntry } from './types';

/**
 * Fetch the user's "food library" — distinct previously-saved meals, ranked by recency.
 * Used to give Claude context so its future estimates align with the user's prior corrections.
 */
export async function fetchRecentFoods(limit = 40): Promise<FoodLibraryEntry[]> {
  const { data, error } = await supabase
    .from('meals')
    .select('description, calories, protein, carbs, fat, created_at')
    .order('created_at', { ascending: false })
    .limit(300);

  if (error || !data) return [];

  const seen = new Set<string>();
  const out: FoodLibraryEntry[] = [];
  for (const m of data) {
    const key = (m.description || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      description: m.description as string,
      calories: m.calories,
      protein: m.protein,
      carbs: m.carbs,
      fat: m.fat,
    });
    if (out.length >= limit) break;
  }
  return out;
}
