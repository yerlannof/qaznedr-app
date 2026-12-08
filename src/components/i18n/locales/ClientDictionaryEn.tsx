'use client';

import type { ReactNode } from 'react';
import { registerDictionary, type Dictionary } from '@/lib/i18n/client';
import { en } from '@/lib/i18n/locales/en';

// Its own browser chunk (ClientDictionary loads it with next/dynamic): a page
// in one language fetches only that language's strings.
registerDictionary('en', en);

export default function ClientDictionaryEn({
  ruFill,
  children,
}: {
  ruFill?: Dictionary;
  children: ReactNode;
}) {
  registerDictionary('en', en, ruFill);
  return children;
}
