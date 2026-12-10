/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import Page from '@/app/[locale]/leads/[code]/page';
import { fakeShowcase } from '../../../mocks/showcase-fixture';
jest.mock('@/components/layouts/Navigation', () => () => null);
jest.mock('@/components/layouts/Footer', () => () => null);
jest.mock('@/components/features/ContactChannels', () => () => null);
jest.mock('@/components/features/InquiryForm', () => () => null);
jest.mock('@/lib/leads/public-queries', () => ({
  getPublishedLeadByCode: () =>
    Promise.resolve({
      code: fakeShowcase.card_id,
      status: 'PUBLISHED',
      showcase: fakeShowcase,
    }),
  listCatalogShowcaseLeads: () => Promise.resolve([]),
}));

// Design audit P2 (ЗАДАЧИ 11.12): the area card ends on its own contact; the
// equipment listing invite («Разместите технику…») is not appended to it.
it('ends a showcase card without the equipment listing invite, even while intake is on', async () => {
  process.env.EQUIPMENT_MARKETPLACE_ENABLED = 'true';
  process.env.EQUIPMENT_INTAKE_ENABLED = 'true';
  try {
    const html = renderToStaticMarkup(
      await Page({
        params: Promise.resolve({ locale: 'ru', code: fakeShowcase.card_id }),
      })
    );
    expect(html).toContain(fakeShowcase.card_id);
    expect(html).not.toContain('data-post-listing');
    expect(html).not.toContain('Разместите технику');
  } finally {
    delete process.env.EQUIPMENT_MARKETPLACE_ENABLED;
    delete process.env.EQUIPMENT_INTAKE_ENABLED;
  }
});
