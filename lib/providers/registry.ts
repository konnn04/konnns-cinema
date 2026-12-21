// SERVER ONLY. The single place where sources are registered.
//
// Adding a source:
//   1. create lib/providers/<name>.ts with `class X extends BaseProvider`
//   2. add `new X()` to PROVIDERS below
// Nothing else (UI, proxy, image handling) needs to change.

import { KKPhimProvider } from './kkphim';
import { VSMovProvider } from './vsmov';
import type { MovieProvider, SourceInfo } from './types';

const PROVIDERS: MovieProvider[] = [new KKPhimProvider(), new VSMovProvider()];

const byId = new Map(PROVIDERS.map((p) => [p.id, p]));

export const SOURCE_COOKIE = 'cinema_source';

export function defaultSourceId(): string {
  const want = process.env.DEFAULT_API_SOURCE?.trim();
  return want && byId.has(want) ? want : PROVIDERS[0].id;
}

export function listSources(): SourceInfo[] {
  return PROVIDERS.map((p) => ({ id: p.id, label: p.label }));
}

export function getProvider(id?: string | null): MovieProvider {
  return (id && byId.get(id)) || byId.get(defaultSourceId())!;
}

/** Providers to try after `primary` fails (used for title lookups only). */
export function fallbackProviders(primary: string): MovieProvider[] {
  return PROVIDERS.filter((p) => p.id !== primary);
}

export function allImageHosts(): string[] {
  return PROVIDERS.flatMap((p) => [...p.imageHosts]);
}
