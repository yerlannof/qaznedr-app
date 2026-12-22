import {
  isPublicDoc,
  NOINDEX_HEADERS,
  RETIRED_LIST_VERSION,
} from '@/lib/offer-files/manifest';
import {
  loadManifest,
  notFound,
  redirectToFile,
} from '@/lib/offer-files/store';

export const dynamic = 'force-dynamic';

/**
 * /offer/ru|en|zh → the latest main-list PDF (download name has the version).
 * While the storage is closed, or still holds the retired list, the permanent
 * link opens the site catalogue in the same language.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ doc: string }> }
) {
  const { doc } = await params;
  if (!isPublicDoc(doc)) return notFound();
  const loaded = await loadManifest();
  const file = loaded?.manifest.docs[doc];
  if (!loaded || !file || file.version === RETIRED_LIST_VERSION)
    return new Response(null, {
      status: 302,
      headers: { ...NOINDEX_HEADERS, Location: `/${doc}/leads` },
    });
  return redirectToFile(request, doc, file, loaded.db);
}
