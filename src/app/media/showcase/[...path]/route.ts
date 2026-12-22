import { isSafeObjectPath } from '@/lib/media/showcase-url';
import { isShippedPath, readShippedScan } from '@/lib/media/shipped-scans';

const STORAGE_TIMEOUT_MS = 5_000;

/**
 * Showcase scan fragments through our domain (see showcase-url.ts).
 * Every URL on the page carries ?v=<content hash>, so the CDN may keep a copy
 * for a year: a new crop gets a new v and with it a new cache key.
 * Only the scans in this build's index are served, whatever the storage holds:
 * a withdrawn scan leaves with the deploy and does not come back when the
 * storage does. When the storage does not answer, or does not have the object
 * (a new scan ships with the build first), the shipped copy does, provided its
 * bytes match the content hash; without one, a missing object is a 404.
 */
const TYPES: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const objectPath = path.join('/');
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !isSafeObjectPath(objectPath) || !isShippedPath(objectPath)) {
    return new Response('Not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  const upstream = await fetch(
    `${base}/storage/v1/object/public/showcase/${objectPath}`,
    { cache: 'no-store', signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS) }
  ).catch(() => null);
  const body: BodyInit | null = upstream?.ok
    ? upstream.body
    : ((await readShippedScan(objectPath)) as BodyInit | null);
  if (!body) {
    const missing = upstream?.status === 404 || upstream?.status === 400;
    return new Response('Not found', {
      status: missing ? 404 : 502,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  const ext = objectPath.slice(objectPath.lastIndexOf('.') + 1).toLowerCase();
  return new Response(body, {
    headers: {
      'Content-Type': TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
