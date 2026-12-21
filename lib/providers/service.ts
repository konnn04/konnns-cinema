// SERVER ONLY. Dispatches a client "op" to the selected provider, rewrites
// upstream image URLs to our image proxy, and falls back across sources for
// title lookups.

import { fallbackProviders, getProvider } from './registry';
import { imageProxyUrl } from './opaque';
import type { ListResult, MovieDetailResponse, MovieItem } from './types';

const hideImages = <T extends { thumb_url?: string; poster_url?: string }>(m: T): T => ({
  ...m,
  thumb_url: imageProxyUrl(m.thumb_url || ''),
  poster_url: imageProxyUrl(m.poster_url || ''),
});

const hideList = (r: ListResult): ListResult => ({ ...r, items: r.items.map((i: MovieItem) => hideImages(i)) });

async function detailWithFallback(sourceId: string, slug: string): Promise<MovieDetailResponse> {
  const primary = getProvider(sourceId);
  try {
    return await primary.getMovieDetail(slug);
  } catch (err) {
    for (const p of fallbackProviders(primary.id)) {
      try {
        return await p.getMovieDetail(slug);
      } catch {
        /* try next */
      }
    }
    throw err;
  }
}

export const OPS = [
  'recent', 'home', 'type', 'detail', 'search', 'genres', 'countries', 'years', 'byGenre', 'byCountry', 'byYear',
] as const;
export type Op = (typeof OPS)[number];

export async function runOp(op: Op, args: any[], sourceId: string): Promise<unknown> {
  const p = getProvider(sourceId);
  switch (op) {
    case 'recent': return hideList(await p.getRecentlyUpdated(args[0]));
    case 'home': return hideList(await p.getHomeMovies(args[0]));
    case 'type': return hideList(await p.getMoviesByType(args[0], args[1], args[2]));
    case 'detail': {
      const d = await detailWithFallback(p.id, String(args[0]));
      return { ...d, movie: hideImages(d.movie) };
    }
    case 'search': return hideList(await p.searchMovies(String(args[0] ?? ''), args[1], args[2], args[3]));
    case 'genres': return p.getGenres();
    case 'countries': return p.getCountries();
    case 'years': return p.getYears();
    case 'byGenre': return hideList(await p.getMoviesByGenre(String(args[0]), args[1], args[2]));
    case 'byCountry': return hideList(await p.getMoviesByCountry(String(args[0]), args[1], args[2]));
    case 'byYear': return hideList(await p.getMoviesByYear(args[0], args[1], args[2]));
  }
}

/** For server components (layouts / metadata): same data, direct call, no HTTP hop. */
export async function getMovieDetailServer(slug: string, sourceId?: string | null): Promise<MovieDetailResponse> {
  // Raw upstream image URLs on purpose: this feeds <head> metadata / the OG
  // renderer, which fetches server-side and can't use our gated image proxy.
  return detailWithFallback(getProvider(sourceId).id, slug);
}
