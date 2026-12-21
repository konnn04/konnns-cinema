// SERVER ONLY. Never import this (or anything under lib/providers except
// types.ts) from a client component: it holds upstream hostnames, and the
// whole point of the proxy layer is that they never reach the browser bundle.

import type {
  CategoryItem,
  CountryItem,
  FilterParams,
  ListResult,
  ListType,
  MovieDetail,
  MovieDetailResponse,
  MovieItem,
  MovieProvider,
  PaginationInfo,
  ServerEpisode,
} from './types';

export const DEFAULT_PAGINATION: PaginationInfo = { totalItems: 0, totalItemsPerPage: 24, currentPage: 1 };

const REQUEST_TIMEOUT_MS = 12_000;

export function isOk(status: unknown): boolean {
  return status === true || status === 'success';
}

/**
 * Template for a movie source. A new source = one subclass that implements
 * the abstract endpoint methods + registers itself in registry.ts. The UI,
 * the proxy and the image/stream handling never need to change.
 */
export abstract class BaseProvider implements MovieProvider {
  abstract readonly id: string;
  abstract readonly label: string;
  abstract readonly imageHosts: readonly string[];
  protected abstract readonly baseUrl: string;
  /** Prefix for relative image paths returned by the API. */
  protected abstract readonly imageBase: string;

  abstract getRecentlyUpdated(page?: number): Promise<ListResult>;
  abstract getMoviesByType(type: ListType, page?: number, filters?: FilterParams): Promise<ListResult>;
  abstract getMovieDetail(slug: string): Promise<MovieDetailResponse>;
  abstract searchMovies(keyword: string, page?: number, limit?: number, filters?: FilterParams): Promise<ListResult>;
  abstract getGenres(): Promise<CategoryItem[]>;
  abstract getCountries(): Promise<CountryItem[]>;
  abstract getMoviesByGenre(slug: string, page?: number, filters?: FilterParams): Promise<ListResult>;
  abstract getMoviesByCountry(slug: string, page?: number, filters?: FilterParams): Promise<ListResult>;
  abstract getMoviesByYear(year: number | string, page?: number, filters?: FilterParams): Promise<ListResult>;

  /** Default: home == recently updated. Override if the source has a curated home feed. */
  async getHomeMovies(page = 1): Promise<ListResult> {
    return this.getRecentlyUpdated(page);
  }

  /** Default: generated list. Override when the source exposes real years. */
  async getYears(): Promise<number[]> {
    const current = new Date().getFullYear();
    const years: number[] = [];
    for (let y = current; y >= 1990; y--) years.push(y);
    return years;
  }

  // ---------------------------------------------------------------- helpers

  protected async fetchJson<T>(path: string): Promise<T> {
    const url = path.startsWith('http') ? path : `${this.baseUrl}${path}`;
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`[${this.id}] upstream status ${res.status}`);
    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      // Some sources answer 200 with an HTML error page.
      throw new Error(`[${this.id}] upstream returned non-JSON`);
    }
  }

  protected qs(params: Record<string, string | number | undefined | null>): string {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    }
    return q.toString();
  }

  /** Turn whatever the API gave us (string, {}, null, relative path) into an absolute URL or ''. */
  protected resolveImage(raw: unknown, pathImage?: string): string {
    if (typeof raw !== 'string' || !raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return `https:${raw}`;
    const base = pathImage || this.imageBase;
    const origin = (() => {
      try {
        return new URL(base).origin;
      } catch {
        return '';
      }
    })();
    if (/^\/?uploads?\//.test(raw) && origin) return `${origin}${raw.startsWith('/') ? '' : '/'}${raw}`;
    return `${base.endsWith('/') ? base : `${base}/`}${raw.replace(/^\//, '')}`;
  }

  protected normPagination(p: any, fallbackLimit = 24, page = 1): PaginationInfo {
    if (!p || typeof p !== 'object') return { ...DEFAULT_PAGINATION, totalItemsPerPage: fallbackLimit, currentPage: page };
    return {
      totalItems: Number(p.totalItems) || 0,
      totalItemsPerPage: Number(p.totalItemsPerPage) || fallbackLimit,
      currentPage: Number(p.currentPage) || page,
      totalPages: p.totalPages != null ? Number(p.totalPages) : undefined,
      pageRanges: p.pageRanges != null ? Number(p.pageRanges) : undefined,
    };
  }

  protected normItem(raw: any, pathImage?: string): MovieItem {
    return {
      ...raw,
      _id: String(raw?._id ?? raw?.id ?? raw?.slug ?? ''),
      name: raw?.name ?? '',
      slug: raw?.slug ?? '',
      origin_name: raw?.origin_name ?? '',
      thumb_url: this.resolveImage(raw?.thumb_url, pathImage),
      poster_url: this.resolveImage(raw?.poster_url, pathImage),
      year: Number(raw?.year) || 0,
    };
  }

  protected normCategory(raw: any): CategoryItem {
    return { id: String(raw?.id ?? raw?._id ?? raw?.slug ?? ''), name: raw?.name ?? '', slug: raw?.slug ?? '' };
  }

  protected list(items: any[] | undefined, pagination: any, pathImage?: string, limit = 24, page = 1): ListResult {
    return {
      items: (items || []).map((i) => this.normItem(i, pathImage)),
      pagination: this.normPagination(pagination, limit, page),
      pathImage: '',
    };
  }

  protected emptyList(limit = 24, page = 1): ListResult {
    return { items: [], pagination: { ...DEFAULT_PAGINATION, totalItemsPerPage: limit, currentPage: page }, pathImage: '' };
  }

  protected normDetail(m: any): MovieDetail {
    return {
      ...m,
      _id: String(m?._id ?? m?.id ?? ''),
      thumb_url: this.resolveImage(m?.thumb_url),
      poster_url: this.resolveImage(m?.poster_url),
      content: m?.content ?? '',
      type: m?.type ?? '',
      status: m?.status ?? '',
      is_copyright: !!m?.is_copyright,
      sub_docquyen: !!m?.sub_docquyen,
      chieurap: !!m?.chieurap,
      is_published: m?.is_published !== false,
      trailer_url: m?.trailer_url ?? '',
      time: m?.time ?? '',
      episode_current: m?.episode_current ?? '',
      episode_total: m?.episode_total ?? '',
      quality: m?.quality ?? '',
      lang: m?.lang ?? '',
      year: Number(m?.year) || 0,
      view: Number(m?.view) || 0,
      actor: Array.isArray(m?.actor) ? m.actor : [],
      director: Array.isArray(m?.director) ? m.director : [],
      category: Array.isArray(m?.category) ? m.category.map((c: any) => this.normCategory(c)) : [],
      country: Array.isArray(m?.country) ? m.country.map((c: any) => this.normCategory(c)) : [],
    };
  }

  protected normEpisodes(raw: any): ServerEpisode[] {
    if (!Array.isArray(raw)) return [];
    return raw.map((s: any) => ({
      server_name: String(s?.server_name ?? '').replace(/\s+/g, ' ').trim(),
      is_ai: !!s?.is_ai,
      server_data: Array.isArray(s?.server_data)
        ? s.server_data.map((e: any) => ({
            name: e?.name ?? '',
            slug: e?.slug ?? '',
            filename: e?.filename ?? '',
            link_embed: e?.link_embed ?? '',
            link_m3u8: this.resolveStream(e),
          }))
        : [],
    }));
  }

  /** Override when the source needs to derive/rewrite its stream URL. */
  protected resolveStream(episode: any): string {
    return episode?.link_m3u8 ?? '';
  }
}
