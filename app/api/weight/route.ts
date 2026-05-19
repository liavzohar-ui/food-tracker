import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function GET() {
  const { data, error } = await supabase
    .from('weights')
    .select('*')
    .order('measured_on', { ascending: true });
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json(data ?? []);
}

export async function POST(request: Request) {
  try {
    const { measured_on, weight_kg } = await request.json();
    if (typeof weight_kg !== 'number' || weight_kg <= 0) {
      return Response.json({ error: 'invalid weight' }, { status: 400 });
    }
    const payload: { weight_kg: number; measured_on?: string } = {
      weight_kg,
    };
    if (typeof measured_on === 'string' && measured_on) {
      payload.measured_on = measured_on;
    }
    const { data, error } = await supabase
      .from('weights')
      .insert(payload)
      .select()
      .single();
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json(data);
  } catch (err) {
    console.error('weight POST error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
