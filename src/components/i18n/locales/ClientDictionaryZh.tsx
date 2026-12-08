'use client';

import type { ReactNode } from 'react';
import { registerDictionary, type Dictionary } from '@/lib/i18n/client';
import { zh } from '@/lib/i18n/locales/zh';

// Its own browser chunk (ClientDictionary loads it with next/dynamic): a page
// in one language fetches only that language's strings.
registerDictionary('zh', zh);

export default function ClientDictionaryZh({
  ruFill,
  children,
}: {
  ruFill?: Dictionary;
  children: ReactNode;
}) {
  registerDictionary('zh', zh, ruFill);
  return children;
}
