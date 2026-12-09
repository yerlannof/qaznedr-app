import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { invalidateShowcase, SHOWCASE_TAG } from '@/lib/leads/showcase-cache';

export const dynamic = 'force-dynamic';

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// POST /api/revalidate — drop the cached showcase after a write made outside
// the app (scripts/import-showcase.mjs, a manual edit in the Supabase panel).
// Header: Authorization: Bearer $REVALIDATE_SECRET.
export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    return NextResponse.json(
      { success: false, error: 'Not configured' },
      { status: 503 }
    );
  }
  const auth = request.headers.get('authorization') ?? '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!given || !sameSecret(given, secret)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }
  invalidateShowcase();
  return NextResponse.json({
    success: true,
    tag: SHOWCASE_TAG,
    at: new Date().toISOString(),
  });
}
