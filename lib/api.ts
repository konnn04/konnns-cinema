// Client-side data layer.
//
// IMPORTANT: this file is bundled into the browser, so it must not contain
// any upstream hostname or endpoint. It only talks to our own same-origin
// data endpoint; the actual sources live in lib/providers (server only).
// Server components should use getMovieDetailServer() from
// '@/lib/providers/service' instead of this module.

import { getSourceId } from '@/lib/source';
import type {
  CategoryItem,
  CountryItem,
  FilterParams,
  ListResult,
  ListType,
  MovieDetailResponse,
  SourceInfo,
} from '@/lib/providers/types';

export * from '@/lib/providers/types';

/** Images are pre-resolved (and proxied) server-side; this only guards empty values. */
export function resolveImageUrl(url: string | undefined, _pathImage?: string): string {
  return url || '';
}

const inflight = new Map<string, { at: number; promise: Promise<unknown> }>();
const TTL_MS = 30_000;

async function call<T>(op: string, args: unknown[] = []): Promise<T> {
  const params = new URLSearchParams({ o: op, s: getSourceId() });
  // Trim trailing undefined args so URLs (and cache keys) stay stable.
  const clean = [...args];
  while (clean.length && clean[clean.length - 1] === undefined) clean.pop();
  if (clean.length) params.set('a', JSON.stringify(clean));

  const key = params.toString();
  const hit = inflight.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise as Promise<T>;

  const promise = fetch(`/api/c?${key}`, { headers: { accept: 'application/json' } }).then(async (res) => {
    if (!res.ok) throw new Error(`Data request failed (${res.status})`);
    return (await res.json()) as T;
  });
  inflight.set(key, { at: Date.now(), promise });
  promise.catch(() => inflight.delete(key));
  return promise;
}

function absolutizeStreams(res: MovieDetailResponse): MovieDetailResponse {
  if (typeof window === 'undefined') return res;
  return {
    ...res,
    episodes: res.episodes.map((s) => ({
      ...s,
      server_data: s.server_data.map((e) => ({
        ...e,
        link_m3u8: e.link_m3u8.startsWith('/') ? `${window.location.origin}${e.link_m3u8}` : e.link_m3u8,
      })),
    })),
  };
}

export const api = {
  getRecentlyUpdated: (page = 1) => call<ListResult>('recent', [page]),
  getHomeMovies: (page = 1) => call<ListResult>('home', [page]),
  getMoviesByType: (type: ListType, page = 1, filters?: FilterParams) => call<ListResult>('type', [type, page, filters]),
  getMovieDetail: async (slug: string) => absolutizeStreams(await call<MovieDetailResponse>('detail', [slug])),
  searchMovies: (keyword: string, page = 1, limit = 12, filters?: FilterParams) =>
    call<ListResult>('search', [keyword, page, limit, filters]),
  getGenres: () => call<CategoryItem[]>('genres'),
  getCountries: () => call<CountryItem[]>('countries'),
  getYears: () => call<number[]>('years'),
  getMoviesByGenre: (slug: string, page = 1, filters?: FilterParams) => call<ListResult>('byGenre', [slug, page, filters]),
  getMoviesByCountry: (slug: string, page = 1, filters?: FilterParams) => call<ListResult>('byCountry', [slug, page, filters]),
  getMoviesByYear: (year: number | string, page = 1, filters?: FilterParams) => call<ListResult>('byYear', [year, page, filters]),
  getSources: async (): Promise<{ sources: SourceInfo[]; default: string }> => {
    const res = await fetch('/api/c?o=sources');
    if (!res.ok) throw new Error('sources unavailable');
    return res.json();
  },
};
