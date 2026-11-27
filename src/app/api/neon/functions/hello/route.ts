import { NextResponse } from 'next/server';
import { neonFunctionUrl } from '@/lib/neon-env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Calls the `hello` function declared in neon.ts and deployed by neon deploy. */
export async function GET() {
  try {
    const url = neonFunctionUrl('hello');
    const response = await fetch(url, { cache: 'no-store' });
    const body = await response.text();

    return NextResponse.json({
      ok: response.ok,
      status: response.status,
      url,
      body: body.slice(0, 1000),
    });
  } catch (error) {
    console.error('[api/neon/functions/hello] call failed:', error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Function call failed',
      },
      { status: 500 },
    );
  }
}
