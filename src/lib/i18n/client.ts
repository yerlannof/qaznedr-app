// Client-side translate(): same signature and result as the one in
// ./translations, but it reads only the strings of the page's locale. Each
// locale is its own file (./locales/<locale>.ts) and its own browser chunk;
// ClientDictionary loads the page's one. The few Russian strings such a page
// still needs (keys its locale lacks, pinned keys) come from the [locale]
// layout as a small prop. The four-language dictionary stays on the server.
//
// Client components import translate from here. Shared modules that import
// ./translations (contacts, guides, SEO text) get this module in the browser
// too: next.config swaps it in for the client bundle only, so the server and
// SSR keep the full dictionary (src/__tests__/lib/i18n/client-dictionary.test.ts).

export type Dictionary = Record<string, unknown>;

const own: Record<string, Dictionary> = {};
// Russian strings a page of another locale needs (getClientRuFill), by locale.
const ruFills: Record<string, Dictionary> = {};
let lastFill: Dictionary | undefined;

/** Called by the locale's ClientDictionary module, before its children render. */
export function registerDictionary(
  locale: string,
  dictionary: Dictionary,
  ruFill?: Dictionary
) {
  own[locale] = dictionary;
  if (ruFill) {
    ruFills[locale] = ruFill;
    lastFill = ruFill;
  }
}

const MISSING = Symbol('missing');

function walk(dictionary: unknown, parts: string[]): unknown {
  let current = dictionary;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return MISSING;
    }
  }
  return current;
}

export function translate(
  locale: string,
  key: string,
  params?: Record<string, unknown>
): string {
  const parts = key.split('.');
  // Russian, as the server falls back to: the whole of it on a ru page,
  // the part this page needs elsewhere.
  const ru = own.ru ?? ruFills[locale] ?? lastFill;
  let current = walk(own[locale] ?? ru, parts);
  if (current === MISSING) current = walk(ru, parts);
  if (current === MISSING) return key;

  let result = typeof current === 'string' ? current : key;

  if (params && typeof result === 'string') {
    Object.entries(params).forEach(([paramKey, value]) => {
      result = result.replace(
        new RegExp(`\\{${paramKey}\\}`, 'g'),
        String(value)
      );
    });
  }

  return result;
}

/** Same shape as the server helper, for server code bundled into the client. */
export function getServerTranslation(locale: string) {
  return {
    locale,
    t: (key: string, params?: Record<string, unknown>) =>
      translate(locale, key, params),
  };
}
