// Client-side helpers for the selected movie source. The choice lives in a
// cookie (not just localStorage) so server components / route handlers see it too.

export const SOURCE_COOKIE = 'cinema_source';

export function getSourceId(): string {
  if (typeof document === 'undefined') return '';
  const m = document.cookie.match(new RegExp(`(?:^|; )${SOURCE_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : '';
}

export function setSourceId(id: string): void {
  if (typeof document === 'undefined') return;
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${SOURCE_COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`;
}
