import 'server-only';
import { createCipheriv, createHmac, randomBytes } from 'crypto';
import { gzipSync } from 'zlib';
import type { InquiryInput } from './schema';

/** Marks the log line the geobase script site_inquiry_rescue.py looks for. */
export const SEALED_COPY_MARK = 'inquiry-not-stored-v1';

/**
 * An inquiry the database refused, for the server log: until 22.12.2026 it was
 * lost whenever Telegram refused it too. Name and contact are personal data,
 * so the line is encrypted with a key derived from the server-only service key.
 */
export function sealInquiry(
  input: InquiryInput,
  secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  at = new Date()
): string | null {
  const clean = secret.replace(/\\n/g, '').trim();
  if (!clean) return null;
  const key = createHmac('sha256', clean).update(SEALED_COPY_MARK).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([
    cipher.update(gzipSync(JSON.stringify({ at: at.toISOString(), ...input }))),
    cipher.final(),
  ]);
  const packed = Buffer.concat([iv, body, cipher.getAuthTag()]);
  return `${SEALED_COPY_MARK} ${packed.toString('base64')}`;
}

/** Leaves the sealed copy in the server log. Never throws. */
export function logSealedInquiry(input: InquiryInput): void {
  try {
    const line = sealInquiry(input);
    if (line) console.error(line);
  } catch {
    // The copy must never break the delivery itself.
  }
}
