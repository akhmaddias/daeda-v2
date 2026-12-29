import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  if (process.env.DAEDA_FIREBASE_PROJECT_ID !== 'daeda-v2-staging') {
    return NextResponse.next();
  }

  const password = process.env.DAEDA_STAGING_PREVIEW_PASSWORD;
  if (!password) return new NextResponse('Staging preview unavailable', { status: 503 });

  const expected = Buffer.from('Basic ' + Buffer.from('staging:' + password).toString('base64'));
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new NextResponse('Staging preview', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Daeda staging"',
        'Cache-Control': 'private, no-store',
      },
    });
  }
  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
