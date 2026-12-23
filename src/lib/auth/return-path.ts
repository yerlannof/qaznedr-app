import { SITE_URL } from '@/lib/seo/site';

/**
 * A page of this site to come back to after sign-in, or null. Only a path is
 * accepted: a full address, "//host" and "/\host" lead to another site, and so
 * does "/.//host" once the browser resolves the dots, hence the second check.
 */
export function safeReturnPath(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 512) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\'))
    return null;
  try {
    const { origin, pathname, search } = new URL(raw, SITE_URL);
    if (origin !== SITE_URL || pathname.startsWith('//')) return null;
    return `${pathname}${search}`;
  } catch {
    return null;
  }
}

/** Where both sign-in buttons lead: the server picks the page from there. */
export function signedInPath(locale: string, callbackUrl: unknown): string {
  const next = safeReturnPath(callbackUrl);
  return `/${locale}/auth/done${next ? `?next=${encodeURIComponent(next)}` : ''}`;
}
