import { render } from '@testing-library/react';
import ClosingCta from '@/components/features/ClosingCta';
import { GUIDE } from '@/lib/insights/registry';
import { SECTION_ART } from '@/lib/brand/art';

it('keeps the guide slug in the closing contact link', () => {
  const { container } = render(
    <ClosingCta locale="en" variant="brand" guideSlug={GUIDE.geologicalMap} />
  );
  expect(container.querySelector('a[href^="/en/contact"]')).toHaveAttribute(
    'href',
    `/en/contact?guide=${GUIDE.geologicalMap}`
  );
});

it('preserves an approved service topic in the closing contact action', () => {
  const { container } = render(
    <ClosingCta locale="en" variant="brand" serviceTopic="geology" />
  );
  expect(container.querySelector('a[href^="/en/contact"]')).toHaveAttribute(
    'href',
    '/en/contact?service=geology'
  );
});

it('keeps the general closing contact action without a service topic', () => {
  const { container } = render(<ClosingCta locale="en" variant="brand" />);
  expect(container.querySelector('a[href^="/en/contact"]')).toHaveAttribute(
    'href',
    '/en/contact'
  );
});

it('draws the brand closing band over the NB3 steppe illustration, labelled (Erlan 11.12)', () => {
  const { container } = render(<ClosingCta locale="ru" variant="brand" />);
  const img = container.querySelector('img');
  expect(img).not.toBeNull();
  expect(img!.getAttribute('src')).toContain(
    encodeURIComponent(SECTION_ART.closing)
  );
  expect(img).toHaveAttribute('alt', '');
  expect(container.querySelector('section')).not.toHaveClass(
    'photo-band-plain'
  );
  expect(container.textContent).toContain('Иллюстрация');
  const h2 = container.querySelector('h2');
  expect(h2?.id).toBeTruthy();
  expect(container.querySelector('section')).toHaveAttribute(
    'aria-labelledby',
    h2!.id
  );
});
