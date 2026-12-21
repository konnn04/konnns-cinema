import { BaseProvider, isOk } from './base';
import type {
  CategoryItem,
  CountryItem,
  FilterParams,
  ListResult,
  ListType,
  MovieDetailResponse,
} from './types';

function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim().replace(/\/+$/, '') : undefined;
}

/** KKPhim-style API (v1 list endpoints, classic detail endpoint). */
export class KKPhimProvider extends BaseProvider {
  readonly id = 'kkphim';
  readonly label = 'KKPhim';
  readonly imageHosts = ['phimimg.com', 'phimapi.com', 'image.tmdb.org'];

  // Server-only env first; the old NEXT_PUBLIC_* names still work so existing
  // deployments don't break (note: NEXT_PUBLIC_* are inlined into client
  // bundles, which is exactly what we want to stop doing).
  protected readonly baseUrl =
    env('KKPHIM_API_BASE') || env('NEXT_PUBLIC_API_BASE_URL') || 'https://phimapi.com';
  protected readonly imageBase =
    env('KKPHIM_IMAGE_BASE') || env('NEXT_PUBLIC_IMAGE_CDN_URL') || 'https://phimimg.com/upload/vod/';

  private fromV1(res: any, limit = 24, page = 1): ListResult | null {
    if (isOk(res?.status) && (res.data?.items || res.items)) {
      const d = res.data ?? res;
      return this.list(d.items, d.pagination ?? d.params?.pagination ?? res.pagination, res.pathImage ?? d.pathImage, limit, page);
    }
    return null;
  }

  async getRecentlyUpdated(page = 1): Promise<ListResult> {
    try {
      const v1 = this.fromV1(await this.fetchJson<any>(`/v1/api/danh-sach?page=${page}`), 24, page);
      if (v1) return v1;
    } catch {
      /* fall through to classic endpoint */
    }
    const c = await this.fetchJson<any>(`/danh-sach/phim-moi-cap-nhat?page=${page}`);
    return this.list(c.items, c.pagination, c.pathImage, 24, page);
  }

  async getHomeMovies(page = 1): Promise<ListResult> {
    try {
      const res = await this.fetchJson<any>(`/v1/api/home?page=${page}`);
      if (Array.isArray(res?.items)) return this.list(res.items, res.pagination, res.pathImage, 24, page);
    } catch {
      /* fall back below */
    }
    return this.getRecentlyUpdated(page);
  }

  async getMoviesByType(type: ListType, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({
      page,
      category: filters?.category,
      country: filters?.country,
      year: filters?.year,
      sort_field: filters?.sort_field,
      sort_type: filters?.sort_type,
      sort_lang: filters?.sort_lang,
    });
    try {
      const v1 = this.fromV1(await this.fetchJson<any>(`/v1/api/danh-sach/${type}?${query}`), 24, page);
      if (v1) return v1;
    } catch {
      /* fall back to classic */
    }
    const c = await this.fetchJson<any>(`/danh-sach/${type}?page=${page}`);
    return this.list(c.items, c.pagination, c.pathImage, 24, page);
  }

  async getMovieDetail(slug: string): Promise<MovieDetailResponse> {
    const res = await this.fetchJson<any>(`/phim/${encodeURIComponent(slug)}`);
    if (!res?.movie) throw new Error(`[${this.id}] movie not found`);
    return {
      status: isOk(res.status),
      msg: res.msg,
      movie: this.normDetail(res.movie),
      episodes: this.normEpisodes(res.episodes),
      source: this.id,
    };
  }

  async searchMovies(keyword: string, page = 1, limit = 12, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({
      keyword,
      page,
      limit,
      category: filters?.category,
      country: filters?.country,
      year: filters?.year,
    });
    return this.fromV1(await this.fetchJson<any>(`/v1/api/tim-kiem?${query}`), limit, page) ?? this.emptyList(limit, page);
  }

  private async taxonomy(path: string): Promise<CategoryItem[]> {
    const res = await this.fetchJson<any>(path);
    const items = Array.isArray(res) ? res : res?.data?.items;
    return Array.isArray(items) ? items.map((i: any) => this.normCategory(i)) : [];
  }

  getGenres(): Promise<CategoryItem[]> {
    return this.taxonomy('/the-loai');
  }

  getCountries(): Promise<CountryItem[]> {
    return this.taxonomy('/quoc-gia');
  }

  async getYears(): Promise<number[]> {
    try {
      const res = await this.fetchJson<any>('/nam-phat-hanh');
      const items = Array.isArray(res) ? res : res?.data?.items;
      const years = Array.isArray(items) ? items.map((i: any) => Number(i.year)).filter(Boolean) : [];
      if (years.length) return years;
    } catch {
      /* use generated list */
    }
    return super.getYears();
  }

  async getMoviesByGenre(slug: string, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ page, country: filters?.country, year: filters?.year });
    return this.fromV1(await this.fetchJson<any>(`/v1/api/the-loai/${slug}?${query}`), 24, page) ?? this.emptyList(24, page);
  }

  async getMoviesByCountry(slug: string, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ page, category: filters?.category, year: filters?.year });
    return this.fromV1(await this.fetchJson<any>(`/v1/api/quoc-gia/${slug}?${query}`), 24, page) ?? this.emptyList(24, page);
  }

  async getMoviesByYear(year: number | string, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ page, category: filters?.category, country: filters?.country });
    return this.fromV1(await this.fetchJson<any>(`/v1/api/nam/${year}?${query}`), 24, page) ?? this.emptyList(24, page);
  }
}
