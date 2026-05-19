import { anthropic, MODEL } from '@/lib/anthropic';

export const runtime = 'nodejs';

const SYSTEM_PROMPT = `You are a nutrition analyzer. The user describes food they have eaten. Estimate the total calories and total grams of protein.

Rules:
- Anchor to standard nutritional references (USDA-style values per common serving).
- If the user specifies brand or weight, use that. Otherwise assume a typical adult serving.
- Sum across all items they mention. Account for added oil/butter/sauces if mentioned.
- Be honest about uncertainty — round to sensible numbers (no false precision).
- Output ONLY a valid JSON object. No prose, no markdown, no code fences.
- Schema:
  {
    "description": string (under 80 chars, summarizing what was eaten),
    "calories": integer (kcal),
    "protein": integer (grams),
    "reasoning": string (under 200 chars, briefly explain the estimate — e.g. "180g cooked chicken breast ~165kcal/100g + 100g rice ~130kcal + butter ~30kcal")
  }
- If the input does not describe food at all, return {"description":"","calories":0,"protein":0,"reasoning":""}

Examples:
Input: "2 scrambled eggs and a slice of buttered toast"
Output: {"description":"2 scrambled eggs, buttered toast","calories":340,"protein":15,"reasoning":"2 large eggs ~150kcal/13g protein, white bread slice ~80kcal/3g, butter ~70kcal, scrambled w/oil ~40kcal"}

Input: "chicken breast 200g with rice and broccoli"
Output: {"description":"200g chicken breast, rice, broccoli","calories":540,"protein":50,"reasoning":"200g cooked chicken breast ~330kcal/62g protein, ~150g cooked white rice ~195kcal/4g, broccoli ~15kcal"}`;

export async function POST(request: Request) {
  try {
    const { text } = await request.json();
    if (!text || typeof text !== 'string' || !text.trim()) {
      return Response.json({ error: 'text is required' }, { status: 400 });
    }

    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 400,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: text }],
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

    if (parsed.calories === 0 && parsed.protein === 0 && !parsed.description) {
      return Response.json(
        { error: "That doesn't look like food — try describing what you ate." },
        { status: 422 }
      );
    }

    return Response.json({
      description: parsed.description || text,
      calories: Math.max(0, Math.round(parsed.calories)),
      protein: Math.max(0, Math.round(parsed.protein)),
      reasoning: parsed.reasoning || '',
    });
  } catch (err) {
    console.error('estimate error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
