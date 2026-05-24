import { anthropic, MODEL } from '@/lib/anthropic';
import { fetchRecentFoods } from '@/lib/foodLibrary';

export const runtime = 'nodejs';

const BASE_RULES = `You are a nutrition analyzer. The user describes food they have eaten (in text and/or by photo of a label or meal). Estimate the totals for calories, protein, carbs, and fat.

Rules:
- If the image contains a NUTRITION FACTS LABEL: read the per-serving values, then multiply by the number of servings the user describes (default 1 if unspecified).
- If the image shows food (not a label): estimate portions visually.
- If the user gives only text: anchor to standard nutritional references (USDA-style values per common serving).
- If the user's text overlaps a food in their "FOOD HISTORY" below, prefer those numbers for consistency (the user has already validated them).
- Sum across all items. Account for added oil/butter/sauces if mentioned.
- Be honest about uncertainty — round to sensible numbers.
- Output ONLY a valid JSON object. No prose, no markdown, no code fences.
- Schema:
  {
    "description": string (under 80 chars summarizing what was eaten),
    "calories": integer (kcal),
    "protein": integer (grams),
    "carbs": integer (grams),
    "fat": integer (grams),
    "reasoning": string (under 240 chars, brief breakdown including which food-history entries were used if any)
  }
- If the input does not describe food at all, return {"description":"","calories":0,"protein":0,"carbs":0,"fat":0,"reasoning":""}`;

type ImageMediaType = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';

type ContentBlock =
  | { type: 'text'; text: string }
  | {
      type: 'image';
      source: { type: 'base64'; media_type: ImageMediaType; data: string };
    };

function buildHistoryBlock(
  foods: { description: string; calories: number; protein: number; carbs: number | null; fat: number | null }[]
): string {
  if (!foods.length) return '';
  const lines = foods.map(
    (f) =>
      `- ${f.description}: ${f.calories}kcal, ${f.protein}g protein${
        f.carbs != null ? `, ${f.carbs}g carbs` : ''
      }${f.fat != null ? `, ${f.fat}g fat` : ''}`
  );
  return `\n\nFOOD HISTORY (user's previously-saved entries — reuse these numbers when relevant):\n${lines.join('\n')}`;
}

const ALLOWED_IMAGE_TYPES: ImageMediaType[] = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
];

function extractDataUrl(image: string): {
  mediaType: ImageMediaType;
  base64: string;
} | null {
  const m = image.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!m) return null;
  const mt = m[1] as ImageMediaType;
  if (!ALLOWED_IMAGE_TYPES.includes(mt)) return null;
  return { mediaType: mt, base64: m[2] };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const text: string = typeof body.text === 'string' ? body.text.trim() : '';
    const image: string | null = typeof body.image === 'string' ? body.image : null;

    if (!text && !image) {
      return Response.json(
        { error: 'text or image is required' },
        { status: 400 }
      );
    }

    const foods = await fetchRecentFoods(40);
    const systemPrompt = BASE_RULES + buildHistoryBlock(foods);

    const content: ContentBlock[] = [];
    if (image) {
      const parsed = extractDataUrl(image);
      if (!parsed) {
        return Response.json({ error: 'invalid image data' }, { status: 400 });
      }
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: parsed.mediaType,
          data: parsed.base64,
        },
      });
    }
    if (text) {
      content.push({ type: 'text', text });
    } else if (image) {
      content.push({
        type: 'text',
        text: 'Estimate calories and macros from this image.',
      });
    }

    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 500,
      system: systemPrompt,
      messages: [{ role: 'user', content }],
    });

    const raw = msg.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as { type: 'text'; text: string }).text)
      .join('')
      .trim();

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[0] : raw;

    let parsed: {
      description: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      reasoning?: string;
    };
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      console.error('Failed to parse Claude response:', raw);
      return Response.json(
        { error: "Couldn't understand that — try being more specific." },
        { status: 422 }
      );
    }

    if (
      typeof parsed.calories !== 'number' ||
      typeof parsed.protein !== 'number'
    ) {
      return Response.json(
        { error: "Couldn't understand that — try being more specific." },
        { status: 422 }
      );
    }

    if (
      parsed.calories === 0 &&
      parsed.protein === 0 &&
      !parsed.description
    ) {
      return Response.json(
        { error: "That doesn't look like food — try describing what you ate." },
        { status: 422 }
      );
    }

    return Response.json({
      description: parsed.description || text || 'Photo-logged meal',
      calories: Math.max(0, Math.round(parsed.calories)),
      protein: Math.max(0, Math.round(parsed.protein)),
      carbs: Math.max(0, Math.round(parsed.carbs ?? 0)),
      fat: Math.max(0, Math.round(parsed.fat ?? 0)),
      reasoning: parsed.reasoning || '',
    });
  } catch (err) {
    console.error('estimate error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
