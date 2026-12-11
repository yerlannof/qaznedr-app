import { isSafeObjectPath } from '@/lib/media/showcase-url';

/**
 * Showcase scan fragments through our domain (see showcase-url.ts).
 * Every URL on the page carries ?v=<content hash>, so the CDN may keep a copy
 * for a year: a new crop gets a new v and with it a new cache key.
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
    { cache: 'no-store' }
  );
  if (!upstream.ok || !upstream.body) {
    return new Response('Not found', {
      status: upstream.status === 404 || upstream.status === 400 ? 404 : 502,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  const ext = objectPath.slice(objectPath.lastIndexOf('.') + 1).toLowerCase();
  return new Response(upstream.body, {
    headers: {
      'Content-Type': TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
