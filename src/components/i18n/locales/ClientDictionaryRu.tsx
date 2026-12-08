'use client';

import type { ReactNode } from 'react';
import { registerDictionary, type Dictionary } from '@/lib/i18n/client';
import { ru } from '@/lib/i18n/locales/ru';

// Its own browser chunk (ClientDictionary loads it with next/dynamic): a page
// in one language fetches only that language's strings.
registerDictionary('ru', ru);

export default function ClientDictionaryRu({
  ruFill,
  children,
}: {
  ruFill?: Dictionary;
  children: ReactNode;
}) {
  registerDictionary('ru', ru, ruFill);
  return children;
}
