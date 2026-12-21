import { NextRequest, NextResponse } from 'next/server';
import { decodeOpaque } from '@/lib/providers/opaque';
import { allImageHosts } from '@/lib/providers/registry';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_HOPS = 2;

function isAllowedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return allImageHosts().some((allowed) => h === allowed || h.endsWith(`.${allowed}`));
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('u');
  const target = token ? decodeOpaque(token) : null;
  if (!target) return new NextResponse(null, { status: 400 });

  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  try {
    // Follow redirects by hand so every hop is re-checked against the allowlist.
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      if (url.protocol !== 'https:' || !isAllowedHost(url.hostname)) {
        return new NextResponse(null, { status: 403 });
      }

      const upstream = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
        },
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const loc = upstream.headers.get('location');
        if (!loc) return new NextResponse(null, { status: 502 });
        url = new URL(loc, url);
        continue;
      }

      if (!upstream.ok || !upstream.body) return new NextResponse(null, { status: 404 });

      const type = upstream.headers.get('content-type') || '';
      if (!type.startsWith('image/')) return new NextResponse(null, { status: 415 });

      const length = Number(upstream.headers.get('content-length') || 0);
      if (length > MAX_BYTES) return new NextResponse(null, { status: 413 });

      return new NextResponse(upstream.body, {
        status: 200,
        headers: {
          'Content-Type': type,
          ...(length ? { 'Content-Length': String(length) } : {}),
          'Cache-Control': 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    return new NextResponse(null, { status: 508 });
  } catch (err) {
    console.error('[api/img] failed:', err);
    return new NextResponse(null, { status: 502 });
  }
}
