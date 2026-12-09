/**
 * С6: world market prices for the metal hub pages — World Bank monthly
 * averages (The Pink Sheet, CC BY 4.0). The file is written by the geo
 * repository's scripts/site_metal_prices.py and changes only by a reviewed
 * commit, once a month. Molybdenum and tungsten have no open series: no block.
 */
import data from './prices.v1.json';
import { HREFLANG, type Locale } from '@/lib/seo/site';

export type PriceUnit =
  | 'usd_per_troy_oz'
  | 'usd_per_tonne'
  | 'usd_per_dry_tonne';
export interface PricePoint {
  month: string; // YYYY-MM
  value: number;
}
export interface PriceSeries {
  symbol: string;
  unit: PriceUnit;
  points: PricePoint[];
}

export const METAL_PRICES = data as {
  source: string;
  source_page: string;
  review_url: string | null;
  licence: string;
  licence_url: string;
  updated: string;
  last_month: string;
  series: Record<string, { unit: PriceUnit; points: PricePoint[] }>;
};

/** Series for a hub's symbols, in the hub's order; empty when none is open. */
export function seriesFor(symbols: readonly string[]): PriceSeries[] {
  return symbols.flatMap((symbol) => {
    const s = METAL_PRICES.series[symbol];
    return s ? [{ symbol, unit: s.unit, points: s.points }] : [];
  });
}

/** Percent change of the last month against the first one (12 months back). */
export function yearChange(points: PricePoint[]): number | null {
  if (points.length < 2) return null;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  return first > 0 ? ((last - first) / first) * 100 : null;
}

export function formatPrice(value: number, locale: Locale): string {
  return new Intl.NumberFormat(HREFLANG[locale], {
    maximumFractionDigits: value >= 1000 ? 0 : 1,
  }).format(value);
}

/** Signed percent in the locale's own style (ru «−8,1 %», en «-8.1%»). */
export function formatChange(percent: number, locale: Locale): string {
  return new Intl.NumberFormat(HREFLANG[locale], {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  }).format(percent / 100);
}

export function formatMonth(month: string, locale: Locale): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(HREFLANG[locale], {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** Sparkline path in a width×height box; min..max of the series fills it. */
export function sparkPath(points: PricePoint[], width: number, height: number) {
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values
    .map((v, i) => {
      const x = (i * step).toFixed(1);
      const y = (height - ((v - lo) / span) * height).toFixed(1);
      return `${i ? 'L' : 'M'}${x} ${y}`;
    })
    .join(' ');
}
