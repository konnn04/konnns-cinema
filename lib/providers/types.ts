// Shared, provider-agnostic types. Pure types + one constant: safe to import
// from both client and server code (contains no upstream URLs).

export interface TMDBInfo {
  id: string | null;
  type: string | null;
  season?: number | null;
  vote_average: number;
  vote_count: number;
}

export interface IMDBInfo {
  id: string | null;
  vote_average: number;
  vote_count: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
}

// "Hoạt Hình" (anime) is a `type` on some sources, a genre on others. This
// lets personalization UIs offer it alongside real genres.
export const ANIME_PSEUDO_GENRE: CategoryItem = {
  id: 'pseudo-anime',
  name: 'Hoạt Hình',
  slug: 'hoat-hinh',
};

export interface CountryItem {
  id: string;
  name: string;
  slug: string;
}

export interface MovieItem {
  _id: string;
  name: string;
  slug: string;
  origin_name: string;
  thumb_url: string;
  poster_url: string;
  year: number;
  modified?: { time: string };
  type?: string;
  episode_current?: string;
  quality?: string;
  lang?: string;
  time?: string;
  status?: string;
  showtimes?: string;
  chieurap?: boolean;
  sub_docquyen?: boolean;
  category?: CategoryItem[];
  country?: CountryItem[];
  tmdb?: TMDBInfo;
  imdb?: IMDBInfo;
}

export interface PaginationInfo {
  totalItems: number;
  totalItemsPerPage: number;
  currentPage: number;
  totalPages?: number;
  pageRanges?: number;
}

export interface ServerData {
  name: string;
  slug: string;
  filename: string;
  link_embed: string;
  link_m3u8: string;
}

export interface ServerEpisode {
  server_name: string;
  is_ai: boolean;
  server_data: ServerData[];
}

export interface MovieDetail {
  _id: string;
  name: string;
  slug: string;
  origin_name: string;
  alternative_names?: string[];
  content: string;
  type: string;
  status: string;
  thumb_url: string;
  poster_url: string;
  is_copyright: boolean;
  sub_docquyen: boolean;
  chieurap: boolean;
  is_published: boolean;
  trailer_url: string;
  time: string;
  episode_current: string;
  episode_total: number | string;
  quality: string;
  lang: string;
  notify?: string;
  showtimes?: string;
  year: number;
  view: number;
  actor: string[];
  director: string[];
  category: CategoryItem[];
  country: CountryItem[];
  created?: { time: string };
  modified?: { time: string };
  tmdb?: TMDBInfo;
  imdb?: IMDBInfo;
}

export interface MovieDetailResponse {
  status: boolean;
  msg?: string;
  movie: MovieDetail;
  episodes: ServerEpisode[];
  /** Id of the source that actually served this title (may differ from the selected one). */
  source?: string;
}

export interface FilterParams {
  category?: string;
  country?: string;
  year?: string | number;
  sort_field?: 'modified.time' | '_id' | 'year';
  sort_type?: 'desc' | 'asc';
  sort_lang?: 'vietsub' | 'thuyet-minh' | 'long-tieng';
}

export type ListType = 'phim-le' | 'phim-bo' | 'hoat-hinh' | 'tv-shows';

export interface ListResult {
  items: MovieItem[];
  pagination: PaginationInfo;
  pathImage: string;
}

/** What the UI can learn about a source (never contains upstream URLs). */
export interface SourceInfo {
  id: string;
  label: string;
}

/** Contract every movie source must implement. */
export interface MovieProvider {
  readonly id: string;
  readonly label: string;
  getRecentlyUpdated(page?: number): Promise<ListResult>;
  getHomeMovies(page?: number): Promise<ListResult>;
  getMoviesByType(type: ListType, page?: number, filters?: FilterParams): Promise<ListResult>;
  getMovieDetail(slug: string): Promise<MovieDetailResponse>;
  searchMovies(keyword: string, page?: number, limit?: number, filters?: FilterParams): Promise<ListResult>;
  getGenres(): Promise<CategoryItem[]>;
  getCountries(): Promise<CountryItem[]>;
  getYears(): Promise<number[]>;
  getMoviesByGenre(slug: string, page?: number, filters?: FilterParams): Promise<ListResult>;
  getMoviesByCountry(slug: string, page?: number, filters?: FilterParams): Promise<ListResult>;
  getMoviesByYear(year: number | string, page?: number, filters?: FilterParams): Promise<ListResult>;
  /** Hosts this provider's images may be served from (for the image proxy allowlist). */
  readonly imageHosts: readonly string[];
}
