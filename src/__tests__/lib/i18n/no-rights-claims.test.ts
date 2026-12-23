import { existsSync, readdirSync, readFileSync } from 'fs';
import { translate } from '@/lib/i18n/translations';
import { faqFor } from '@/lib/content/faq';
import { termsFor } from '@/lib/content/terms';

// The site says nothing about areas being free or about our rights checks:
// that conversation belongs to the deal (buyer canon, 22.12.2026).
const CLAIM: Record<string, RegExp> = {
  ru: /свобод|нашей проверк|дат[уае] (проверки|в карточке)|статус/i,
  kz: /(^|[^а-яёәғқңөұүһі])бос([^а-яёәғқңөұүһі]|$)|тексеруіміз|тексеру күн|мәртебе/i,
  en: /\bfree\b|our check|check date|\bstatus\b/i,
  zh: /空白|未设矿|核查|权属状态|矿区状态/,
};
// The FAQ promises the legal status after an NDA; that is not a claim.
const afterNda = /правовой статус|legal status|құқықтық мәртебе\S*|法律状态/gi;
const KEYS = [
  'holdingCompany.areas',
  'seo.leads.description',
  'dealSteps.step1Desc',
  'leadsHero.eyebrow',
  'leadsHero.subtitle',
  'catalog.eyebrow',
  'catalog.lede',
  'catalog.ledeNoPlots',
  'leadsCatalog.eyebrow',
  'leadsCatalog.title',
  'leadsCatalog.valueProp2',
  'leadDetail.howItWorksPoint1',
  'leadDetail.howItWorksPoint2',
  'leadDetail.howItWorksPoint3',
];

describe.each(['ru', 'kz', 'en', 'zh'] as const)('%s', (locale) => {
  it.each(KEYS)('%s makes no rights claim', (key) => {
    const value = translate(locale, key);
    expect(value).not.toBe(key);
    expect(value).not.toMatch(CLAIM[locale]);
  });

  it('FAQ answers make no rights claim', () => {
    for (const { a } of faqFor(locale))
      expect(a.replace(afterNda, '')).not.toMatch(CLAIM[locale]);
  });

  it('terms make no rights claim', () => {
    const bodies = termsFor(locale).sections.flatMap((s) => [
      s.heading,
      ...s.body,
    ]);
    for (const b of bodies) expect(b).not.toMatch(CLAIM[locale]);
  });
});

it('llms.txt does not call our areas free', () => {
  expect(readFileSync('public/llms.txt', 'utf8')).not.toMatch(
    /per our check|areas are free/i
  );
});

it.each(['public/.well-known/ai-plugin.json', 'public/api/openapi.json'])(
  '%s says nothing about rights checks',
  (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(
      /company('s own)? check|no active subsoil|check date|availability is/i
    );
  }
);

// These pages print the raw registry status when a row has no showcase card.
it.each([
  'src/app/[locale]/leads/[code]/page.tsx',
  'src/components/features/HomePageContent.tsx',
])('%s prints neither a free status nor a check date', (file) => {
  expect(readFileSync(file, 'utf8')).not.toMatch(
    /freeVerified|freeRegistry|statusPending|verifyDate/
  );
});

// Articles explain how anyone checks an area; they must not say ours are free.
const OWN_AREAS: Record<string, RegExp> = {
  ru: /свободн\S* по нашей проверке|статус каждого участка проверяется/i,
  kz: /тексеруіміз бойынша бос|мәртебесі көрсетілген күнге тексеріледі/i,
  en: /free according to our check|status of each area is checked/i,
  zh: /(经|据)我们核查|经我方截至|每个矿区的状态按所示日期核查/,
};
it.each(['ru', 'kz', 'en', 'zh'])(
  '%s articles do not call our areas free',
  (locale) => {
    for (const slug of readdirSync('content/insights')) {
      const file = `content/insights/${slug}/${locale}.md`;
      if (!existsSync(file)) continue; // not translated
      const text = readFileSync(file, 'utf8');
      expect({ slug, claim: text.match(OWN_AREAS[locale])?.[0] }).toEqual({
        slug,
        claim: undefined,
      });
    }
  }
);
