'use client';

import type { ReactNode } from 'react';
import { registerDictionary, type Dictionary } from '@/lib/i18n/client';
import { kz } from '@/lib/i18n/locales/kz';

// Its own browser chunk (ClientDictionary loads it with next/dynamic): a page
// in one language fetches only that language's strings.
registerDictionary('kz', kz);

export default function ClientDictionaryKz({
  ruFill,
  children,
}: {
  ruFill?: Dictionary;
  children: ReactNode;
}) {
  registerDictionary('kz', kz, ruFill);
  return children;
}
