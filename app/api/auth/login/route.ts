import { cookies } from 'next/headers';

export const runtime = 'nodejs';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function POST(request: Request) {
  try {
    const { password } = await request.json();
    const expected = process.env.APP_PASSWORD;
    if (!expected) {
      // No password configured — accept any non-empty value (dev mode)
      const cookieStore = await cookies();
      cookieStore.set('ft-auth', password || 'open', {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: ONE_YEAR_SECONDS,
      });
      return Response.json({ ok: true });
    }
    if (typeof password !== 'string' || password !== expected) {
      return Response.json({ error: 'Wrong password' }, { status: 401 });
    }
    const cookieStore = await cookies();
    cookieStore.set('ft-auth', expected, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: ONE_YEAR_SECONDS,
    });
    return Response.json({ ok: true });
  } catch (err) {
    console.error('login error', err);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }
}
