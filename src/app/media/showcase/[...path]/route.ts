import { isSafeObjectPath } from '@/lib/media/showcase-url';
import { readShippedScan } from '@/lib/media/shipped-scans';

const STORAGE_TIMEOUT_MS = 5_000;

/**
 * Showcase scan fragments through our domain (see showcase-url.ts).
 * Every URL on the page carries ?v=<content hash>, so the CDN may keep a copy
 * for a year: a new crop gets a new v and with it a new cache key.
 * When the storage does not answer, the copy shipped with the build does; an
 * object the storage says it does not have stays a 404.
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
  if (!base || !isSafeObjectPath(objectPath)) {
    return new Response('Not found', { status: 404 });
  }
  const upstream = await fetch(
    `${base}/storage/v1/object/public/showcase/${objectPath}`,
    { cache: 'no-store', signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS) }
  ).catch(() => null);
  if (upstream?.status === 404 || upstream?.status === 400) {
    return new Response('Not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  const body: BodyInit | null = upstream?.ok
    ? upstream.body
    : ((await readShippedScan(objectPath)) as BodyInit | null);
  if (!body) {
    return new Response('Not found', {
      status: 502,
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
