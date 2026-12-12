import { z } from 'zod';
import type { Locale } from '@/lib/seo/site';
import { leadMineralName } from '@/lib/seo/lead-metadata';
import { showcaseMediaUrl } from '@/lib/media/showcase-url';

// Public showcase card (geobase package "qaznedr-showcase-v1"), stored in
// leads.showcase. Russian is the source text; other locales are optional
// reviewed translations. The contract forbids rewriting numbers, their type
// words or caveats, so rendering only picks and splits — it never composes.

export const localized = z.object({
  ru: z.string().min(1),
  kz: z.string().min(1).optional(),
  en: z.string().min(1).optional(),
  zh: z.string().min(1).optional(),
});

export const localizedList = z.object({
  ru: z.array(z.string().min(1)),
  kz: z.array(z.string().min(1)).optional(),
  en: z.array(z.string().min(1)).optional(),
  zh: z.array(z.string().min(1)).optional(),
});

export const HEADLINE_TYPES = [
  'spike',
  'average',
  'best_interval',
  'forecast',
  'reserve',
  'unknown',
] as const;

const showcaseSchema = z.object({
  package: z.string().min(1),
  card_id: z.string().regex(/^QN-\d{2,}$/),
  commodity: z.array(z.string().min(1)).min(1),
  commodity_ru: z.string().min(1).optional(),
  oblast: localized,
  zone: z.object({
    center_lat: z.number().min(40).max(56),
    center_lon: z.number().min(46).max(88),
    radius_km: z.number().positive().max(200),
  }),
  headline: localized,
  headline_type: z.enum(HEADLINE_TYPES),
  object_type: localized.nullable(),
  facts: localizedList,
  satellite: localizedList.optional(),
  source: localized.nullable(),
  images: z.array(
    z.object({
      url: z.url({ protocol: /^https$/ }),
      caption: localized,
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      v: z.string().regex(/^[0-9a-f]{12}$/),
    })
  ),
  // status is optional: anonymous cards may carry no public rights text
  // (Erlan 14.11). checked_at stays as internal data for the publish gate.
  rights: z.object({
    status: localized.optional(),
    checked_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  whatsapp_text: localized,
  featured: z
    .object({ rank: z.number().int().positive(), fact: localized })
    .optional(),
});

export type Showcase = z.infer<typeof showcaseSchema>;
export type HeadlineType = Showcase['headline_type'];
export type Localized = z.infer<typeof localized>;
export type LocalizedList = z.infer<typeof localizedList>;

/**
 * A card is shown only when the whole contract is present. Scan fragments
 * are linked through our own domain (lib/media/showcase-url.ts).
 */
export function parseShowcase(raw: unknown): Showcase | null {
  const parsed = showcaseSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    images: parsed.data.images.map((img) => ({
      ...img,
      url: showcaseMediaUrl(img.url),
    })),
  };
}

/** Coal package card: its own disclaimer, catalogue group and stage. */
export function isCoalShowcase(card: Pick<Showcase, 'commodity'>): boolean {
  return card.commodity.includes('coal');
}

/** Locale text, or the Russian source marked with lang="ru". */
export function pickText(
  value: Localized,
  locale: Locale
): { text: string; lang: 'ru' | undefined } {
  const own = value[locale];
  return own ? { text: own, lang: undefined } : { text: value.ru, lang: 'ru' };
}

/** A translated list is used only when it matches the source line for line. */
export function pickList(
  value: LocalizedList,
  locale: Locale
): { items: string[]; lang: 'ru' | undefined } {
  const own = value[locale];
  return own && own.length === value.ru.length
    ? { items: own, lang: undefined }
    : { items: value.ru, lang: 'ru' };
}

/**
 * A number and its unit never part at a line end: «0,09 %» stays whole
 * (design audit 10.12 п.6). Only the space between a digit and the unit
 * becomes a no-break space; the visible text is unchanged.
 */
export function glueUnits(text: string): string {
  return text.replace(
    /(\d)[ \t]+(?=(?:%|‰|ppm|г\/т|g\/t|克\/吨|г\/м[3³]|g\/m[3³])(?![\p{L}\d]))/gu,
    '$1\u00a0'
  );
}

/**
 * In Chinese a metal is one or two characters, and a line may break before
 * any of them: «银» stayed at the end of a line and «3 g/t» began the next
 * (home hero, 11.12). The space between a Chinese name and its number
 * becomes a no-break space, so the pair moves as one.
 */
export function glueCjkNames(text: string): string {
  return text.replace(/(\p{Script=Han})[ \t]+(?=\d)/gu, '$1\u00a0');
}

/**
 * "Type of value: number" → both halves verbatim, split at the first colon;
 * numbers keep their units on the same line (glueUnits), a Chinese metal
 * keeps its number (glueCjkNames).
 */
export function splitHeadline(text: string): { type: string; value: string } {
  const match = /^(.+?[:：])\s*(.+)$/.exec(text);
  const glue = (value: string) => glueCjkNames(glueUnits(value));
  return match
    ? { type: match[1], value: glue(match[2]) }
    : { type: '', value: glue(text) };
}

/**
 * Main figure and by-products of a headline value (ЗАДАЧИ 12.12, as in the
 * brand posts): "свинец 2,6 %, цинк 0,09 %, серебро 3 г/т" → main
 * "свинец 2,6 %", rest "цинк 0,09 %, серебро 3 г/т". The approved text is
 * only cut at its own list separator, never reworded or reordered. It is cut
 * only when every part carries a figure, so a qualifier such as
 * "5,0 г/т, одна проба" stays with its number; decimal commas ("2,6") are
 * not separators.
 */
export function splitByproducts(value: string): { main: string; rest: string } {
  const pieces = value.split(/(,\s+|，|；|;\s*)/);
  const parts = pieces.filter((_, i) => i % 2 === 0);
  if (parts.length < 2 || !parts.every((part) => /\d/.test(part))) {
    return { main: value, rest: '' };
  }
  return { main: pieces[0], rest: pieces.slice(2).join('') };
}

/** The card prints a rights block (text + check date) only when it has rights text. */
export function hasRightsText(card: Pick<Showcase, 'rights'>): boolean {
  return Boolean(card.rights.status);
}

/** 2026-09-28 → 28.09.2026; Chinese readers get 2026年9月28日. */
export function formatRightsDate(iso: string, locale: Locale): string {
  const [y, m, d] = iso.split('-');
  if (locale === 'zh') return `${y}年${Number(m)}月${Number(d)}日`;
  return `${d}.${m}.${y}`;
}

/**
 * "Золото, медь" / "Gold, copper" / "金、铜". Russian prefers the delivered
 * commodity_ru; unknown codes are kept verbatim (never lowercased).
 */
export function commodityLabel(
  commodity: string[],
  locale: Locale,
  ruLabel?: string
): string {
  if (locale === 'ru' && ruLabel) return ruLabel;
  const names = commodity.map((code) => ({
    code,
    name: leadMineralName(code, locale),
  }));
  if (locale === 'zh') return names.map((n) => n.name).join('、');
  return names
    .map((n, i) =>
      i === 0 || n.name === n.code ? n.name : n.name.toLowerCase()
    )
    .join(', ');
}

/**
 * A row that carries any showcase value is a showcase row even when the value
 * fails validation: it must then be hidden, never rendered by the legacy card
 * (which would print a bare "free" badge and number without caveats).
 */
export function isShowcaseRow(row: { showcase?: unknown }): boolean {
  return row.showcase !== null && row.showcase !== undefined;
}

/**
 * Public API shape: the circle centre is drawn on the page but is not handed
 * to agents as plain coordinates they could quote as the object location.
 * Legacy tier/exclusivity codes (internal jargon such as "TIER2_BOMB") and the
 * bare license_status code are dropped too: the card carries its own rights
 * text with the check date and caveat (or no rights text at all).
 */
export function apiTeaser<
  T extends { showcase?: unknown; map_centroid?: unknown },
>(row: T): T {
  if (!isShowcaseRow(row)) return row;
  const card = { ...(row.showcase as Record<string, unknown>) };
  delete card.zone;
  return {
    ...row,
    map_centroid: null,
    tier: null,
    exclusivity: null,
    license_status: null,
    showcase: card,
  };
}
