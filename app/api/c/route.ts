import { NextRequest, NextResponse } from 'next/server';
import { OPS, runOp, type Op } from '@/lib/providers/service';
import { SOURCE_COOKIE, defaultSourceId, getProvider, listSources } from '@/lib/providers/registry';

// Single, neutrally-named data endpoint. The browser never talks to an
// upstream movie API: it asks us for an "op" and we call the right source.
export const dynamic = 'force-dynamic';

const CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const op = sp.get('o') || '';

  if (op === 'sources') {
    return NextResponse.json(
      { sources: listSources(), default: defaultSourceId() },
      { headers: { 'Cache-Control': CACHE } },
    );
  }

  if (!(OPS as readonly string[]).includes(op)) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  let args: unknown[] = [];
  const raw = sp.get('a');
  if (raw) {
    if (raw.length > 2000) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('args');
      args = parsed;
    } catch {
      return NextResponse.json({ error: 'bad_request' }, { status: 400 });
    }
  }

  const sourceId = getProvider(sp.get('s') || request.cookies.get(SOURCE_COOKIE)?.value).id;

  try {
    const data = await runOp(op as Op, args, sourceId);
    return NextResponse.json(data, { headers: { 'Cache-Control': CACHE, 'X-Source': sourceId } });
  } catch (err) {
    // Log the real cause server-side only; never leak upstream URLs/messages.
    console.error(`[api/c] ${op} (${sourceId}) failed:`, err);
    return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  }
}
