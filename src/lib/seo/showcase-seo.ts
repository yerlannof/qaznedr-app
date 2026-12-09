import { translate } from '@/lib/i18n/translations';
import {
  commodityLabel,
  formatRightsDate,
  pickText,
  type Showcase,
} from '@/lib/leads/showcase';
import type { Locale } from './site';

const DESCRIPTION_MAX = 200;

/** Title/description for a showcase card: its own words, no added claims. */
export function showcaseSeoText(
  card: Showcase,
  locale: Locale
): { title: string; description: string } {
  const oblast = pickText(card.oblast, locale).text;
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  const title = clean(
    translate(locale, 'showcase.seoTitle', {
      commodity: commodityLabel(card.commodity, locale, card.commodity_ru),
      code: card.card_id,
      oblast,
    })
  );
  const render = (headline: string) =>
    clean(
      translate(
        locale,
        card.rights.status
          ? 'showcase.seoDescription'
          : 'showcase.seoDescriptionNoRights',
        {
          headline,
          oblast,
          date: formatRightsDate(card.rights.checked_at, locale),
          code: card.card_id,
        }
      )
    );
  const headline = clean(pickText(card.headline, locale).text);
  let description = render(headline);
  if (description.length > DESCRIPTION_MAX) {
    // С4: shorten the headline only, so the oblast and the card code always
    // stay in the description (three coal cards had the same cut text).
    const room = DESCRIPTION_MAX - (render('').length + 1);
    const cut = headline.slice(0, Math.max(0, room)).replace(/\s+\S*$/, '');
    description = render(`${cut}…`).replace(/…[.。]/, '…');
  }
  return { title, description };
}
