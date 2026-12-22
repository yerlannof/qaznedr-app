import 'server-only';
import { createDecipheriv, createHash, createHmac } from 'crypto';
import { readFile } from 'fs/promises';
import path from 'path';
import index from '@/data/scans/index.json';
import { SHOWCASE_MEDIA_PREFIX, showcaseMediaUrl } from './showcase-url';

// The published scan fragments, shipped with the build: their storage closes
// together with the database (21.12.2026: 85 of 85 failed). The repository is
// public and never forgets, so a scan withdrawn later must not stay readable
// in its history: every file is encrypted with a key derived from the
// server-only service key. Written with the catalogue copy by the geobase
// script site_leads_copy.py, under the content hash (`v`) the card carries.
const scans: Record<string, string> = index.scans;

/** Whether the build lists this object path, under any content hash. */
export function isShippedPath(objectPath: string): boolean {
  return Object.hasOwn(scans, objectPath);
}

/** Whether the build has this very file (same path, same content hash). */
export function hasShippedScan(url: string, v: string): boolean {
  const local = showcaseMediaUrl(url);
  return (
    local.startsWith(SHOWCASE_MEDIA_PREFIX) &&
    Object.hasOwn(scans, local.slice(SHOWCASE_MEDIA_PREFIX.length)) &&
    scans[local.slice(SHOWCASE_MEDIA_PREFIX.length)] === v
  );
}

/** The scan by its object path; null when there is none or it cannot be read. */
export async function readShippedScan(
  objectPath: string,
  secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
): Promise<Buffer | null> {
  const clean = secret.replace(/\\n/g, '').trim();
  if (!clean || !Object.hasOwn(scans, objectPath)) return null;
  const v = scans[objectPath];
  try {
    const raw = await readFile(
      path.join(process.cwd(), 'src/data/scans', `${v}.bin`)
    );
    const key = createHmac('sha256', clean)
      .update('showcase-scans-v1')
      .digest();
    const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const body = Buffer.concat([
      decipher.update(raw.subarray(12, raw.length - 16)),
      decipher.final(),
    ]);
    const hash = createHash('sha256').update(body).digest('hex');
    return hash.startsWith(v) ? body : null;
  } catch {
    return null;
  }
}
