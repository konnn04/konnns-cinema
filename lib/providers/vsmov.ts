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

/**
 * VSMOV source. Differences from KKPhim (verified against the live API):
 *  - list endpoints return a flat `{ status, items, pagination, pathImage }`
 *  - only `phim-le` / `phim-bo` exist under /danh-sach; anime is the
 *    `hoat-hinh` genre; there is no `tv-shows` list
 *  - /danh-sach/{type} ignores category/country/year -> use the taxonomy
 *    endpoints (/the-loai, /quoc-gia, /nam) when filters are present
 *  - no list of years
 *  - episodes only carry `link_embed`; the HLS master playlist is derivable
 *    from it: {embedOrigin}/video/{id} -> {embedOrigin}/stream/{id}/master.m3u8
 *  - `poster_url` can be `{}` instead of a string
 */
export class VSMovProvider extends BaseProvider {
  readonly id = 'vsmov';
  readonly label = 'VSMOV';
  readonly imageHosts = ['vsmov.com', 'vsphim.com', 'image.tmdb.org'];

  protected readonly baseUrl = env('VSMOV_API_BASE') || 'https://vsmov.com/api';
  protected readonly imageBase = env('VSMOV_IMAGE_BASE') || 'https://nguon.vsphim.com/storage/images/';

  private parse(res: any, limit = 24, page = 1): ListResult {
    if (!isOk(res?.status) || !Array.isArray(res?.items ?? res?.data?.items)) return this.emptyList(limit, page);
    const d = res.items ? res : res.data;
    return this.list(d.items, d.pagination ?? d.params?.pagination, res.pathImage ?? d.pathImage, limit, page);
  }

  async getRecentlyUpdated(page = 1): Promise<ListResult> {
    return this.parse(await this.fetchJson<any>(`/danh-sach/phim-moi-cap-nhat?page=${page}`), 24, page);
  }

  async getMoviesByType(type: ListType, page = 1, filters?: FilterParams): Promise<ListResult> {
    if (type === 'tv-shows') return this.emptyList(24, page);

    const { category, country, year } = filters ?? {};
    // Anime is a genre on this source.
    const genre = category || (type === 'hoat-hinh' ? 'hoat-hinh' : undefined);

    let path: string;
    if (genre) path = `/the-loai/${genre}?${this.qs({ page, country, year })}`;
    else if (country) path = `/quoc-gia/${country}?${this.qs({ page, year })}`;
    else if (year) path = `/nam/${year}?${this.qs({ page })}`;
    else path = `/danh-sach/${type}?${this.qs({ page })}`;

    return this.parse(await this.fetchJson<any>(path), 24, page);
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

  protected resolveStream(ep: any): string {
    if (ep?.link_m3u8) return ep.link_m3u8;
    const embed: string = ep?.link_embed ?? '';
    const m = embed.match(/^(https?:\/\/[^/]+)\/video\/([\w-]+)/i);
    if (!m) return '';
    const direct = `${m[1]}/stream/${m[2]}/master.m3u8`;
    // Route through our HLS proxy: the segment host checks Referer/CORS.
    return `/api/proxy/hls?url=${encodeURIComponent(direct)}`;
  }

  async searchMovies(keyword: string, page = 1, limit = 12, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ keyword, page, limit, category: filters?.category, country: filters?.country, year: filters?.year });
    return this.parse(await this.fetchJson<any>(`/tim-kiem?${query}`), limit, page);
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

  async getMoviesByGenre(slug: string, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ page, country: filters?.country, year: filters?.year });
    return this.parse(await this.fetchJson<any>(`/the-loai/${slug}?${query}`), 24, page);
  }

  async getMoviesByCountry(slug: string, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ page, category: filters?.category, year: filters?.year });
    return this.parse(await this.fetchJson<any>(`/quoc-gia/${slug}?${query}`), 24, page);
  }

  async getMoviesByYear(year: number | string, page = 1, filters?: FilterParams): Promise<ListResult> {
    const query = this.qs({ page, category: filters?.category, country: filters?.country });
    return this.parse(await this.fetchJson<any>(`/nam/${year}?${query}`), 24, page);
  }
}
