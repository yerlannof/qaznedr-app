/**
 * Scan fragments are served from our own domain, not from *.supabase.co.
 *
 * The crops are the proof a buyer looks for, and the storage host sits behind
 * Cloudflare: Russian networks throttle Cloudflare, and *.supabase.co has been
 * blocked outright in other countries (India, UAE). A buyer from China or
 * Russia must not see a card whose evidence never loads, so the page links to
 * /media/showcase/... and the server fetches the object itself.
 */
export const SHOWCASE_MEDIA_PREFIX = '/media/showcase/';

const STORAGE_PUBLIC_SHOWCASE =
  /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/showcase\/(.+)$/;

/** Object path inside the bucket: plain segments only, no traversal. */
const SAFE_OBJECT_PATH =
  /^(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:webp|png|jpe?g)$/;

/** Storage URL of the showcase bucket → path on our domain; other URLs as is. */
export function showcaseMediaUrl(url: string): string {
  const m = STORAGE_PUBLIC_SHOWCASE.exec(url);
  return m && isSafeObjectPath(m[1]) ? `${SHOWCASE_MEDIA_PREFIX}${m[1]}` : url;
}

export function isSafeObjectPath(path: string): boolean {
  return (
    SAFE_OBJECT_PATH.test(path) && !path.split('/').some((s) => s === '..')
  );
}
