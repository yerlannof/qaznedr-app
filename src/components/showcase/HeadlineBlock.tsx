import {
  ArrowUpToLine,
  CircleHelp,
  Equal,
  Package,
  Ruler,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import type { Locale } from '@/lib/seo/site';
import type { HeadlineType } from '@/lib/leads/showcase';
import { splitByproducts, splitHeadline } from '@/lib/leads/showcase';

const ICONS: Record<HeadlineType, LucideIcon> = {
  spike: ArrowUpToLine,
  average: Equal,
  best_interval: Ruler,
  forecast: TrendingUp,
  reserve: Package,
  unknown: CircleHelp,
};

/**
 * The main number with its type words: type small above, value large. With
 * `byproductsOf` (the lead page hero, ЗАДАЧИ 12.12) only the main metal is
 * large and the by-products go in a small line under it, as on the home hero;
 * splitByproducts cuts only when every later part is a metal with its figure.
 */
export default function HeadlineBlock({
  text,
  lang,
  type,
  size = 'md',
  byproductsOf,
}: {
  text: string;
  lang?: string;
  type: HeadlineType;
  size?: 'md' | 'lg';
  /** Locale of the text itself; when given, by-products go small. */
  byproductsOf?: Locale;
}) {
  const Icon = ICONS[type];
  const parts = splitHeadline(text);
  const figure =
    byproductsOf && parts.type
      ? splitByproducts(parts.value, byproductsOf)
      : { main: parts.value, rest: '' };
  return (
    <div lang={lang} className="border-t border-brand-line pt-4">
      {parts.type && (
        <p className="flex items-center gap-2 text-brand-muted">
          <Icon aria-hidden className="size-4 shrink-0" />
          <span>{parts.type}</span>
        </p>
      )}
      <p
        className={`mt-1 hyphens-auto font-serif leading-tight [overflow-wrap:anywhere] ${
          size === 'lg' ? 'text-4xl lg:text-5xl' : 'text-3xl lg:text-4xl'
        }`}
      >
        {figure.main}
      </p>
      {figure.rest && (
        <p
          data-byproducts
          className="mt-2 text-base tabular-nums text-brand-muted lg:text-lg"
        >
          {figure.rest}
        </p>
      )}
    </div>
  );
}
