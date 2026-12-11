import { NextResponse } from 'next/server';
import { dbGetSchoolInfo } from '@/lib/db/serverDb';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Lightweight daily keep-alive endpoint for Vercel Cron.
 * Performs a minimal read-only query against Supabase to prevent Free Tier
 * 7-day inactivity auto-pause. Exposes ZERO PII / PDPA data.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  const timestamp = new Date().toISOString();
  try {
    await dbGetSchoolInfo();
    return NextResponse.json(
      { ok: true, status: 'alive', timestamp },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[API /api/cron/keepalive Error]', err?.message || err);
    return NextResponse.json(
      { ok: false, status: 'unreachable', timestamp },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
