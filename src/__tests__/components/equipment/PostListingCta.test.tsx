import { render, screen, fireEvent } from '@testing-library/react';
import PostListingCta from '@/components/equipment/PostListingCta';
import { safeTrack } from '@/lib/analytics/events';
import { LOCALES } from '@/lib/seo/site';

jest.mock('@/lib/analytics/events', () => ({ safeTrack: jest.fn() }));

describe('PostListingCta (С7б)', () => {
  beforeEach(() => {
    process.env.EQUIPMENT_MARKETPLACE_ENABLED = 'true';
    process.env.EQUIPMENT_INTAKE_ENABLED = 'true';
  });
  afterEach(() => {
    delete process.env.EQUIPMENT_MARKETPLACE_ENABLED;
    delete process.env.EQUIPMENT_INTAKE_ENABLED;
  });

  it('renders nothing while the intake form is switched off', () => {
    delete process.env.EQUIPMENT_INTAKE_ENABLED;
    const { container } = render(<PostListingCta locale="ru" place="home" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('leads to the intake form and counts the click with its place', () => {
    render(
      <PostListingCta locale="ru" place="lead" whatsappNumber="77000000000" />
    );
    const button = screen.getByRole('link', {
      name: 'Разместить технику/услугу бесплатно',
    });
    expect(button).toHaveAttribute('href', '/ru/equipment/new');
    button.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(button);
    expect(safeTrack).toHaveBeenCalledWith('equipment_cta_click', {
      locale: 'ru',
      place: 'lead',
    });
    const wa = screen.getByRole('link', { name: 'Прислать в WhatsApp' });
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/77000000000/);
    wa.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(wa);
    expect(safeTrack).toHaveBeenLastCalledWith('click_whatsapp', {
      locale: 'ru',
      place: 'post_listing_lead',
    });
  });

  it('hides the WhatsApp button when no number is configured', () => {
    render(<PostListingCta locale="ru" place="home" />);
    expect(
      screen.queryByRole('link', { name: 'Прислать в WhatsApp' })
    ).not.toBeInTheDocument();
  });

  it.each(LOCALES)('has every string in %s', (locale) => {
    const { container } = render(
      <PostListingCta locale={locale} place="guide" whatsappNumber="7" />
    );
    expect(container.textContent).not.toMatch(/postListing\./);
    expect(screen.getByRole('heading', { level: 2 }).textContent).not.toBe('');
  });
});
