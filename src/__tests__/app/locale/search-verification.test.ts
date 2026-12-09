/**
 * С4: Search Console ownership comes from the Vercel environment only — the
 * key never lives in git. Without the variable there is no tag at all.
 */
import { generateMetadata } from '@/app/[locale]/layout';

jest.mock('next/font/local', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('@/providers/ThemeProvider', () => ({ ThemeProvider: () => null }));
jest.mock('@/providers/AuthProvider', () => ({ AuthProvider: () => null }));
jest.mock('@/components/monitoring/WebVitalsTracker', () => ({
  WebVitalsTracker: () => null,
}));
jest.mock('@/components/i18n/ClientDictionary', () => () => null);
jest.mock('@/components/layouts/MobileTabBar', () => () => null);
jest.mock('sonner', () => ({ Toaster: () => null }));
jest.mock('@vercel/analytics/react', () => ({ Analytics: () => null }));
jest.mock('@vercel/speed-insights/next', () => ({ SpeedInsights: () => null }));

const params = Promise.resolve({ locale: 'en' });

describe('search engine verification meta', () => {
  const saved = process.env.GOOGLE_SITE_VERIFICATION;
  afterEach(() => {
    if (saved === undefined) delete process.env.GOOGLE_SITE_VERIFICATION;
    else process.env.GOOGLE_SITE_VERIFICATION = saved;
  });

  it('emits the Google tag only from the environment variable', async () => {
    process.env.GOOGLE_SITE_VERIFICATION = 'test-token-from-env';
    const meta = await generateMetadata({ params });
    expect(meta.verification).toMatchObject({ google: 'test-token-from-env' });
  });

  it('emits no Google tag when the variable is not set', async () => {
    delete process.env.GOOGLE_SITE_VERIFICATION;
    const meta = await generateMetadata({ params });
    expect(meta.verification?.google).toBeUndefined();
  });
});
