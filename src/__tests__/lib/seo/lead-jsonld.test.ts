import { leadJsonLd } from '@/lib/seo/lead-jsonld';

const lead = {
  code: 'AU-4',
  mineral: 'Au',
  region: 'Жамбылская',
  license_status: 'FREE_CONFIRMED',
  last_verified: null,
};

describe('lead JSON-LD', () => {
  it('describes a place, never a product for sale', () => {
    const { place } = leadJsonLd(lead, 'ru');
    const json = JSON.stringify(place);
    expect(place['@type']).toBe('Place');
    expect(json).not.toMatch(/Offer|InStock|SoldOut|Product|priceCurrency/);
  });

  it('reuses the SEO description, which says nothing about rights', () => {
    const { description } = leadJsonLd(lead, 'ru').place;
    expect(description).toContain('Геология изучена нашими геологами');
    expect(description).not.toMatch(/свобод|проверк/i);
  });

  it('names the breadcrumb in the page language', () => {
    const names = (loc: 'ru' | 'en') =>
      leadJsonLd(lead, loc).breadcrumb.itemListElement.map((i) => i.name);
    expect(names('ru')[1]).toBe('Участки');
    expect(names('en')[1]).toBe('Areas');
    expect(leadJsonLd(lead, 'en').breadcrumb.itemListElement[2].item).toBe(
      'https://qaznedr.kz/en/leads/AU-4'
    );
  });

  it('С2: puts the oblast crumb (the filtered catalogue) between the catalogue and the card', () => {
    const items = leadJsonLd(lead, 'ru', undefined, {
      name: 'Жамбылская область',
      path: '/leads?region=zhambyl',
    }).breadcrumb.itemListElement;
    expect(items.map((i) => i.position)).toEqual([1, 2, 3, 4]);
    expect(items[2]).toMatchObject({
      name: 'Жамбылская область',
      item: 'https://qaznedr.kz/ru/leads?region=zhambyl',
    });
    expect(items[3].item).toBe('https://qaznedr.kz/ru/leads/AU-4');
  });
});
