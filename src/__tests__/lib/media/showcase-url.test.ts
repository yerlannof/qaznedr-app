import { isSafeObjectPath, showcaseMediaUrl } from '@/lib/media/showcase-url';
import { parseShowcase } from '@/lib/leads/showcase';
import { fakeShowcase } from '../../mocks/showcase-fixture';

const STORE =
  'https://jiomlzyyvqpfeqyurnim.supabase.co/storage/v1/object/public';

test('a showcase crop is linked through our own domain', () => {
  expect(showcaseMediaUrl(`${STORE}/showcase/other_v1/img/QN-201_1.webp`)).toBe(
    '/media/showcase/other_v1/img/QN-201_1.webp'
  );
});

test('other buckets, other hosts and odd paths stay as they are', () => {
  for (const url of [
    `${STORE}/equipment/a.webp`,
    'https://example.com/storage/v1/object/public/showcase/v1/a.webp',
    `${STORE}/showcase/../secret/a.webp`,
    `${STORE}/showcase/v1/a.svg`,
  ]) {
    expect(showcaseMediaUrl(url)).toBe(url);
  }
});

test('the proxy accepts plain object paths only', () => {
  expect(isSafeObjectPath('coal_v1/img/QN-101_1.webp')).toBe(true);
  expect(isSafeObjectPath('../x.webp')).toBe(false);
  expect(isSafeObjectPath('v1/.hidden.webp')).toBe(false);
  expect(isSafeObjectPath('v1/a.html')).toBe(false);
  expect(isSafeObjectPath('v1//a.webp')).toBe(false);
});

test('a parsed card never points the page at supabase.co', () => {
  const card = parseShowcase(fakeShowcase)!;
  expect(card.images.length).toBeGreaterThan(0);
  for (const img of card.images)
    expect(img.url).toMatch(/^\/media\/showcase\//);
});
