import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';

const FIELDS = [
  'chest_cm',
  'belly_cm',
  'right_arm_cm',
  'left_arm_cm',
  'right_leg_cm',
  'left_leg_cm',
] as const;

type MeasurementInput = {
  measured_on?: string;
  chest_cm?: number | null;
  belly_cm?: number | null;
  right_arm_cm?: number | null;
  left_arm_cm?: number | null;
  right_leg_cm?: number | null;
  left_leg_cm?: number | null;
};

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

export async function POST(request: Request) {
  try {
    const body: MeasurementInput = await request.json();
    const values = FIELDS.map((f) => body[f]);
    const allEmpty = values.every((v) => v == null);
    if (allEmpty) {
      return Response.json(
        { error: 'enter at least one measurement' },
        { status: 400 }
      );
    }
    for (const v of values) {
      if (v != null && (typeof v !== 'number' || v < 0 || v > 500)) {
        return Response.json({ error: 'invalid measurement' }, { status: 400 });
      }
    }

    const payload: MeasurementInput = {};
    for (const f of FIELDS) {
      payload[f] = body[f] ?? null;
    }
    if (typeof body.measured_on === 'string' && body.measured_on) {
      payload.measured_on = body.measured_on;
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
