import { z } from 'zod';
import { isPublicPath } from '@/lib/analytics/attribution';

export const INQUIRY_CHANNELS = [
  'wechat',
  'whatsapp',
  'email',
  'phone',
  'telegram',
] as const;
export const INQUIRY_STATUSES = [
  'NEW',
  'CONTACTED',
  'MEETING',
  'DEAL',
  'REJECTED',
] as const;
export type InquiryChannel = (typeof INQUIRY_CHANNELS)[number];
/** С3: what the visitor asks for — information about the object, or an NDA. */
export const INQUIRY_REQUESTS = ['info', 'nda'] as const;
export type InquiryRequest = (typeof INQUIRY_REQUESTS)[number];
/** С3: «Кто вы». */
export const INQUIRY_ROLES = [
  'investor',
  'subsoil_user',
  'contractor',
  'other',
] as const;
export type InquiryRole = (typeof INQUIRY_ROLES)[number];
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

const text = (max: number) => z.string().trim().max(max);

/** Visitor text limit: storedMessage puts ~80 chars of «Запрос/Кто/Согласие»
 *  in front, and inquiries.message is capped at 2000 by the table. */
export const INQUIRY_MESSAGE_MAX = 1900;
const utmValue = z.string().max(200).optional();

export const inquirySchema = z.object({
  name: text(120).min(1),
  company: text(160).default(''),
  country: text(80).default(''),
  channel: z.enum(INQUIRY_CHANNELS),
  // Optional since 25.11 (Mukhtar): empty is allowed, anything typed is at least 3 chars.
  contact: text(160)
    .default('')
    .refine((v) => v === '' || v.length >= 3),
  message: text(INQUIRY_MESSAGE_MAX).default(''),
  request: z.enum(INQUIRY_REQUESTS).default('info'),
  role: z.enum(INQUIRY_ROLES),
  // С3: the form cannot be sent without ticking consent to data processing.
  consent: z.literal(true),
  leadCode: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Z0-9]{1,8}(-[A-Z0-9]{1,16}){1,3}$/)
    .optional(),
  locale: z.enum(['ru', 'kz', 'en', 'zh']),
  sourcePath: text(300).default(''),
  utm: z
    .object({
      source: utmValue,
      medium: utmValue,
      campaign: utmValue,
      term: utmValue,
      content: utmValue,
      landing_path: z
        .string()
        .max(300)
        .regex(/^\/(?:ru|kz|en|zh)(?:\/[A-Za-z0-9/-]*)?$/)
        .refine(isPublicPath)
        .optional(),
      referrer_host: z
        .string()
        .max(253)
        .regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i)
        .optional(),
    })
    .optional(),
  // Honeypot: real users never see or fill this field.
  website: z.string().max(200).default(''),
  // Time between form render and submit, measured client-side.
  elapsedMs: z.number().int().nonnegative(),
});

export type InquiryInput = z.infer<typeof inquirySchema>;

const MIN_FILL_MS = 2000;

export function isLikelySpam(input: InquiryInput): boolean {
  return input.website.trim() !== '' || input.elapsedMs < MIN_FILL_MS;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** PATCH body of the admin inbox: a uuid and a known status, else null. */
export function parseStatusUpdate(
  body: unknown
): { id: string; status: InquiryStatus } | null {
  if (!body || typeof body !== 'object') return null;
  const { id, status } = body as { id?: unknown; status?: unknown };
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  if (!(INQUIRY_STATUSES as readonly unknown[]).includes(status)) return null;
  return { id, status: status as InquiryStatus };
}

/** `?status=` of the admin inbox: missing → NEW, ALL, a known status, else null. */
export function parseStatusFilter(
  param: string | null
): InquiryStatus | 'ALL' | null {
  const value = param || 'NEW';
  if (value === 'ALL') return 'ALL';
  return (INQUIRY_STATUSES as readonly string[]).includes(value)
    ? (value as InquiryStatus)
    : null;
}
