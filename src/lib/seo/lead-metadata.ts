import { REGIONS } from '@/lib/data/filter-config';
import { translate } from '@/lib/i18n/translations';
import { formatCheckDate } from '@/lib/leads/check-date';
import type { Locale } from './site';

export interface LeadSeoInput {
  code: string;
  mineral: string | null;
  region: string | null;
  license_status: string | null;
  last_verified?: string | null;
}

// Chemical symbols used by the leads export → localized names.
const MINERALS: Record<string, Record<Locale, string>> = {
  AU: { ru: 'Золото', kz: 'Алтын', en: 'Gold', zh: '金' },
  CU: { ru: 'Медь', kz: 'Мыс', en: 'Copper', zh: '铜' },
  ZN: { ru: 'Цинк', kz: 'Мырыш', en: 'Zinc', zh: '锌' },
  SN: { ru: 'Олово', kz: 'Қалайы', en: 'Tin', zh: '锡' },
  NI: { ru: 'Никель', kz: 'Никель', en: 'Nickel', zh: '镍' },
  W: { ru: 'Вольфрам', kz: 'Вольфрам', en: 'Tungsten', zh: '钨' },
  PB: { ru: 'Свинец', kz: 'Қорғасын', en: 'Lead', zh: '铅' },
  AG: { ru: 'Серебро', kz: 'Күміс', en: 'Silver', zh: '银' },
  MO: { ru: 'Молибден', kz: 'Молибден', en: 'Molybdenum', zh: '钼' },
  FE: { ru: 'Железо', kz: 'Темір', en: 'Iron', zh: '铁' },
  // Titanium and zirconium (chemical symbols) from the placer cards of
  // the showcase package qaznedr-showcase-bulk-v3.
  TI: { ru: 'Титан', kz: 'Титан', en: 'Titanium', zh: '钛' },
  ZR: { ru: 'Цирконий', kz: 'Цирконий', en: 'Zirconium', zh: '锆' },
  MN: { ru: 'Марганец', kz: 'Марганец', en: 'Manganese', zh: '锰' },
  CR: { ru: 'Хром', kz: 'Хром', en: 'Chromium', zh: '铬' },
  U: { ru: 'Уран', kz: 'Уран', en: 'Uranium', zh: '铀' },
  // Coal (ТПИ) from the coal showcase package; not a chemical symbol.
  COAL: { ru: 'Уголь', kz: 'Көмір', en: 'Coal', zh: '煤炭' },
  // Construction stone (ОПИ) in the unified catalogue; not a chemical symbol.
  STONE: {
    ru: 'Строительный камень',
    kz: 'Құрылыс тасы',
    en: 'Construction stone',
    zh: '建筑石材',
  },
  // Tuff (facing and wall stone, ОПИ); not a chemical symbol.
  TUFF: { ru: 'Туф', kz: 'Туф', en: 'Tuff', zh: '凝灰岩' },
  // Graphite (ТПИ, non-metal) from the other-minerals showcase package
  // (qaznedr-showcase-other-v1); not a chemical symbol.
  GRAPHITE: { ru: 'Графит', kz: 'Графит', en: 'Graphite', zh: '石墨' },
  // Beryllium and bismuth (chemical symbols) and phosphorite (ТПИ, non-metal;
  // not a chemical symbol) from the other-minerals showcase package.
  BE: { ru: 'Бериллий', kz: 'Бериллий', en: 'Beryllium', zh: '铍' },
  BI: { ru: 'Висмут', kz: 'Висмут', en: 'Bismuth', zh: '铋' },
  PHOSPHORITE: {
    ru: 'Фосфориты',
    kz: 'Фосфорит',
    en: 'Phosphorite',
    zh: '磷块岩',
  },
  // Cobalt and antimony (chemical symbols) — filter showed raw «Co», «Sb» (18.11).
  CO: { ru: 'Кобальт', kz: 'Кобальт', en: 'Cobalt', zh: '钴' },
  SB: { ru: 'Сурьма', kz: 'Сурьма', en: 'Antimony', zh: '锑' },
  // Niobium and tantalum (rare metals) — filter and table showed raw «Nb», «Ta» (09.12).
  NB: { ru: 'Ниобий', kz: 'Ниобий', en: 'Niobium', zh: '铌' },
  TA: { ru: 'Тантал', kz: 'Тантал', en: 'Tantalum', zh: '钽' },
  // Germanium (chemical symbol) from the brown-coal germanium showcase card (13.12).
  GE: { ru: 'Германий', kz: 'Германий', en: 'Germanium', zh: '锗' },
};

// Region spellings used by the leads export that differ from filter-config.
const REGION_ALIASES: Record<string, string> = {
  вко: 'восточно-казахстанская',
  костанай: 'костанайская',
  'семипалатинская/абайская': 'абайская',
};

/**
 * Registry commodity → localized name. Handles 'Au', 'Pb-Zn', 'Au+Cu' and
 * annotated values like 'Au россыпь'; unknown values are returned as-is.
 */
export function leadMineralName(
  mineral: string | null | undefined,
  locale: Locale
): string {
  const raw = (mineral ?? '').trim();
  const head = raw.split(/\s+/)[0] ?? '';
  const names = head
    .split(/[+\-–\/]/)
    .filter(Boolean)
    .map((part) => MINERALS[part.toUpperCase()]?.[locale]);
  if (!names.length || names.some((n) => !n)) return raw;
  const parts = names as string[];
  if (locale === 'zh') return parts.join('');
  if (locale === 'en') return parts.join('-');
  return [parts[0], ...parts.slice(1).map((n) => n.toLowerCase())].join('-');
}

/** Localized region name, or '' when the export value is not a known region. */
export function leadRegionName(
  region: string | null | undefined,
  locale: Locale
): string {
  const raw = (region ?? '').trim().toLowerCase();
  if (!raw) return '';
  const key = REGION_ALIASES[raw] ?? raw;
  const match = REGIONS.find(
    (r) =>
      r.id === key || Object.values(r.name).some((n) => n.toLowerCase() === key)
  );
  return match ? match.name[locale] : '';
}

export function leadSeoText(
  lead: LeadSeoInput,
  locale: Locale
): { title: string; description: string } {
  const mineral = leadMineralName(lead.mineral, locale);
  const region = leadRegionName(lead.region, locale);
  const where = region
    ? translate(locale, 'seo.lead.where', { region })
    : translate(locale, 'seo.lead.whereNone');
  const params = {
    mineral,
    where,
    code: lead.code,
    checked: formatCheckDate(lead.last_verified, locale),
  };
  const free = (lead.license_status ?? '').startsWith('FREE');
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  return {
    title: clean(translate(locale, 'seo.lead.title', params)),
    description: clean(
      translate(
        locale,
        free ? 'seo.lead.descriptionFree' : 'seo.lead.descriptionOther',
        params
      )
    ).slice(0, 200),
  };
}
