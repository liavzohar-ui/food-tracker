import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow login/logout endpoints + the login page
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next();
  }

  // Allow common static assets
  if (
    pathname.match(/\.(png|jpe?g|gif|svg|webp|ico|webmanifest|txt)$/i) ||
    pathname === '/manifest.webmanifest'
  ) {
    return NextResponse.next();
  }

  const expected = process.env.APP_PASSWORD;
  // If no password is configured, the app is open (useful for local dev)
  if (!expected) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get('ft-auth');
  if (cookie?.value === expected) {
    return NextResponse.next();
  }

  // API requests get 401
  if (pathname.startsWith('/api/')) {
    return new NextResponse(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Page requests redirect to /login
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.searchParams.set('next', pathname + url.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|_next/data).*)'],
};
