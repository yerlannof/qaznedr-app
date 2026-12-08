// Shared translation dictionary — usable from both client (useTranslation hook)
// and server components (getServerTranslation). Single source of truth.

import { en } from './locales/en';
import { kz } from './locales/kz';
import { ru } from './locales/ru';
import { zh } from './locales/zh';

export const translations = { ru, kz, en, zh };

export type SupportedLocale = keyof typeof translations;
export type TranslationKeys = typeof translations.ru;

export function translate(
  locale: string,
  key: string,
  params?: Record<string, unknown>
): string {
  const currentTranslations =
    (translations as Record<string, unknown>)[locale] || translations.ru;
  const keys = key.split('.');
  let current: unknown = currentTranslations;

  for (const keyPart of keys) {
    if (current && typeof current === 'object' && keyPart in current) {
      current = (current as Record<string, unknown>)[keyPart];
    } else {
      // Fallback to Russian if key not found
      let fallback: unknown = translations.ru;
      for (const fbPart of keys) {
        if (fallback && typeof fallback === 'object' && fbPart in fallback) {
          fallback = (fallback as Record<string, unknown>)[fbPart];
        } else {
          return key; // Return key itself if not found
        }
      }
      current = fallback;
      break;
    }
  }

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

/**
 * Server-safe translation accessor for Server Components.
 * Returns a bound `t` function for the given locale.
 */
export function getServerTranslation(locale: string) {
  return {
    locale,
    t: (key: string, params?: Record<string, unknown>) =>
      translate(locale, key, params),
  };
}

/** Keys client code reads in Russian on every locale (contacts.ts: the
 * WhatsApp greeting). A new translate('ru', …) in client code belongs here. */
export const CLIENT_RU_PINS = ['contact.whatsappGreeting'];

function setAt(out: Record<string, unknown>, parts: string[], value: unknown) {
  let dst = out;
  parts.slice(0, -1).forEach((part) => {
    if (!dst[part] || typeof dst[part] !== 'object') dst[part] = {};
    dst = dst[part] as Record<string, unknown>;
  });
  dst[parts[parts.length - 1]] = value;
}

// Every place where the walk through `own` stops but Russian goes on: there
// translate() above switches to Russian, so the page needs that subtree.
function collectRussianGaps(
  ru: unknown,
  own: unknown,
  path: string[],
  out: Record<string, unknown>
) {
  if (!ru || typeof ru !== 'object') return;
  for (const [k, v] of Object.entries(ru as Record<string, unknown>)) {
    const p = [...path, k];
    if (own && typeof own === 'object' && k in own) {
      collectRussianGaps(v, (own as Record<string, unknown>)[k], p, out);
    } else {
      setAt(out, p, JSON.parse(JSON.stringify(v)));
    }
  }
}

const clientRuFills = new Map<string, Record<string, unknown>>();

/**
 * Russian strings a page of this locale needs besides its own file
 * (lib/i18n/locales/<locale>.ts): the keys the locale lacks, where
 * translate() falls back to Russian, and CLIENT_RU_PINS. A few KB; the
 * [locale] layout passes it to ClientDictionary. Undefined on ru pages, which
 * load the whole Russian file. Server only.
 */
export function getClientRuFill(
  locale: string
): Record<string, unknown> | undefined {
  if (!(locale in translations) || locale === 'ru') return undefined;
  let fill = clientRuFills.get(locale);
  if (!fill) {
    fill = {};
    collectRussianGaps(
      translations.ru,
      (translations as Record<string, unknown>)[locale],
      [],
      fill
    );
    for (const key of CLIENT_RU_PINS) {
      const parts = key.split('.');
      let src: unknown = translations.ru;
      for (const part of parts) src = (src as Record<string, unknown>)?.[part];
      setAt(fill, parts, src);
    }
    clientRuFills.set(locale, fill);
  }
  return fill;
}
