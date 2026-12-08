'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import type { Dictionary } from '@/lib/i18n/client';

// One chunk per language. next/dynamic renders the page's one on the server
// and puts a preload of its chunk into the HTML; the browser fetches that file
// once and keeps it cached, while HTML and RSC carry no dictionary. Children
// render inside it, so they see the strings already on their first render
// (server and hydration alike).
const byLocale = {
  ru: dynamic(() => import('./locales/ClientDictionaryRu')),
  kz: dynamic(() => import('./locales/ClientDictionaryKz')),
  en: dynamic(() => import('./locales/ClientDictionaryEn')),
  zh: dynamic(() => import('./locales/ClientDictionaryZh')),
};

export default function ClientDictionary({
  locale,
  ruFill,
  children,
}: {
  locale: string;
  ruFill?: Dictionary;
  children: ReactNode;
}) {
  const Strings = byLocale[locale as keyof typeof byLocale] ?? byLocale.ru;
  return <Strings ruFill={ruFill}>{children}</Strings>;
}
