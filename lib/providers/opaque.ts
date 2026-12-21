// Tiny reversible encoding so upstream URLs don't appear in plain text in the
// browser's network tab / DOM. This is obfuscation, NOT security: access
// control for the proxies is the host allowlist + the site gate.

export function encodeOpaque(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

export function decodeOpaque(token: string): string | null {
  try {
    return Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

export function imageProxyUrl(absoluteUrl: string): string {
  return absoluteUrl ? `/api/img?u=${encodeOpaque(absoluteUrl)}` : '';
}
