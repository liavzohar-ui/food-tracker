import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function GET() {
  const { data, error } = await supabase
    .from('measurements')
    .select('*')
    .order('measured_on', { ascending: true });
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json(data ?? []);
}

type MeasurementInput = {
  measured_on?: string;
  arms_cm?: number | null;
  chest_cm?: number | null;
  hips_cm?: number | null;
  belly_cm?: number | null;
};

export async function POST(request: Request) {
  try {
    const body: MeasurementInput = await request.json();
    const { measured_on, arms_cm, chest_cm, hips_cm, belly_cm } = body;

    const nums = [arms_cm, chest_cm, hips_cm, belly_cm];
    const allEmpty = nums.every((v) => v == null || v === undefined);
    if (allEmpty) {
      return Response.json(
        { error: 'enter at least one measurement' },
        { status: 400 }
      );
    }
    for (const v of nums) {
      if (v != null && (typeof v !== 'number' || v < 0 || v > 500)) {
        return Response.json({ error: 'invalid measurement' }, { status: 400 });
      }
    }

    const payload: MeasurementInput = {
      arms_cm: arms_cm ?? null,
      chest_cm: chest_cm ?? null,
      hips_cm: hips_cm ?? null,
      belly_cm: belly_cm ?? null,
    };
    if (typeof measured_on === 'string' && measured_on) {
      payload.measured_on = measured_on;
    }

    const { data, error } = await supabase
      .from('measurements')
      .insert(payload)
      .select()
      .single();
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json(data);
  } catch (err) {
    console.error('measurements POST error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
