import 'server-only';
import { createDecipheriv, createHmac } from 'crypto';
import { gunzipSync, gzipSync } from 'zlib';
import { unstable_cache } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/server';
import { hasShippedScan } from '@/lib/media/shipped-scans';
import copyFile from '@/data/leads-copy.json';
import { TEASER_COLUMNS, type LeadTeaser } from './types';

// 21.12.2026: every catalogue and card view read the whole showcase (580 KB)
// from the database; crawlers used up the monthly traffic, the database was
// restricted and the catalogue answered 500. Now all pages share one list:
// about one read per 3-minute window for the whole site, and when the
// database does not answer, the last good copy.
//
// The window is part of the cache key, so an expired list is never served
// while the database is up: a withdrawn card leaves within the window plus
// the CDN time (next.config.mjs), 5 minutes in total.
const WINDOW_MS = 180_000;
const DB_TIMEOUT_MS = 5_000;
const RETRY_AFTER_MS = 30_000;
const PAGE_SIZE = 1000;

export interface PublishedLeads {
  rows: LeadTeaser[];
  /** false: the database did not answer and the rows are the last copy. */
  live: boolean;
}

let memory: { window: number; rows: LeadTeaser[] } | null = null;
let failedAt = 0;

/** Every published row in the default showcase order; never a partial list. */
async function readDatabase(): Promise<LeadTeaser[]> {
  const supabase = createPublicClient();
  const rows: LeadTeaser[] = [];
  for (let offset = 0; offset < 20000; offset += PAGE_SIZE) {
    const { data, error } = await (supabase as any)
      .from('leads')
      .select(TEASER_COLUMNS)
      .eq('status', 'PUBLISHED')
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('code', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error('Unable to load areas');
    rows.push(...((data ?? []) as LeadTeaser[]));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
  throw new Error('Unable to load complete catalogue');
}

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('Unable to load areas')),
      DB_TIMEOUT_MS
    );
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

// Compressed: the shared cache caps one entry at 2 MB. Errors are not cached.
async function readShared(window: number): Promise<LeadTeaser[]> {
  const packed = await unstable_cache(
    async () =>
      gzipSync(JSON.stringify(await withTimeout(readDatabase()))).toString(
        'base64'
      ),
    ['published-leads-v1', String(window)],
    { revalidate: WINDOW_MS / 1000 }
  )();
  return JSON.parse(
    gunzipSync(Buffer.from(packed, 'base64')).toString('utf8')
  ) as LeadTeaser[];
}

/**
 * The copy shipped with the build. The repository is public and the rows carry
 * the zone circles we do not hand out as plain coordinates, so the file is
 * encrypted with a key derived from the server-only service key. Written by
 * the geobase script site_leads_copy.py.
 */
export function readShippedCopy(
  secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  packed: string = copyFile.data
): LeadTeaser[] {
  const clean = secret.replace(/\\n/g, '').trim();
  if (!clean) throw new Error('Unable to load areas');
  const key = createHmac('sha256', clean).update('leads-copy-v1').digest();
  const raw = Buffer.from(packed, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12), {
    authTagLength: 16,
  });
  decipher.setAuthTag(raw.subarray(raw.length - 16));
  const zipped = Buffer.concat([
    decipher.update(raw.subarray(12, raw.length - 16)),
    decipher.final(),
  ]);
  return JSON.parse(gunzipSync(zipped).toString('utf8')) as LeadTeaser[];
}

/**
 * The scans are in the storage of the same project and close together with the
 * database (21.12.2026: 85 of 85 failed). Only those shipped with the build
 * stay: a card without a scan is a normal card, an empty frame with a broken
 * picture is not. The same holds while the database is up: our media route
 * serves only the scans of this build.
 */
function shippedScansOnly(row: LeadTeaser): LeadTeaser {
  if (!row.showcase || typeof row.showcase !== 'object') return row;
  const { images } = row.showcase as { images?: unknown };
  return {
    ...row,
    showcase: {
      ...row.showcase,
      images: (Array.isArray(images) ? images : []).filter((img) =>
        hasShippedScan(String(img?.url), String(img?.v))
      ),
    },
  };
}

export async function loadPublishedLeads(
  now = Date.now()
): Promise<PublishedLeads> {
  const window = Math.floor(now / WINDOW_MS);
  if (memory?.window === window)
    return { rows: memory.rows.map(shippedScansOnly), live: true };
  if (now - failedAt >= RETRY_AFTER_MS) {
    try {
      const rows = await readShared(window);
      memory = { window, rows };
      failedAt = 0;
      return { rows: rows.map(shippedScansOnly), live: true };
    } catch {
      failedAt = now;
      console.error('[leads] database unavailable, serving the last copy');
    }
  }
  return {
    rows: (memory?.rows ?? readShippedCopy()).map(shippedScansOnly),
    live: false,
  };
}
