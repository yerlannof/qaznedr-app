import fs from 'fs';
import path from 'path';
import {
  translations,
  translate as serverTranslate,
  getClientRuFill,
  CLIENT_RU_PINS,
} from '@/lib/i18n/translations';

const LOCALES = ['ru', 'kz', 'en', 'zh'] as const;

function keyPaths(node: unknown, prefix: string, out: Set<string>) {
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const p = prefix ? `${prefix}.${k}` : k;
    out.add(p);
    keyPaths(v, p, out);
  }
}

// A browser tab of one locale: a fresh lib/i18n/client that has seen only
// what the [locale] layout hands it — the locale's own file and the fill.
function pageOf(locale: (typeof LOCALES)[number]) {
  let client: typeof import('@/lib/i18n/client') | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    client = require('@/lib/i18n/client');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const own = require(`@/lib/i18n/locales/${locale}`)[locale];
    client!.registerDictionary(locale, own, getClientRuFill(locale));
  });
  return client!;
}

describe('client dictionary = server translate, locale by locale', () => {
  const keys = new Set<string>();
  for (const l of LOCALES) keyPaths(translations[l], '', keys);
  keys.add('no.such.key');
  keys.add('homeV2.no-such-leaf');
  keys.add('homeV2.coalTile.deeper');

  it.each(LOCALES)('%s page: every key gives the same string', (locale) => {
    const client = pageOf(locale);
    const differ: string[] = [];
    for (const key of Array.from(keys)) {
      const params = { count: 3, label: 'X', area: '12,5' };
      if (
        client.translate(locale, key) !== serverTranslate(locale, key) ||
        client.translate(locale, key, params) !==
          serverTranslate(locale, key, params)
      )
        differ.push(key);
    }
    expect(keys.size).toBeGreaterThan(1000);
    expect(differ).toEqual([]);
  });

  it.each(['kz', 'en', 'zh'] as const)(
    '%s page: the pinned Russian keys match the server',
    (locale) => {
      const client = pageOf(locale);
      for (const key of CLIENT_RU_PINS)
        expect(client.translate('ru', key)).toBe(serverTranslate('ru', key));
    }
  );

  it.each(['kz', 'en', 'zh'] as const)(
    '%s page: the Russian fill is small, the rest is the locale file',
    (locale) => {
      const fill = JSON.stringify(getClientRuFill(locale)).length;
      expect(fill).toBeGreaterThan(0);
      expect(fill).toBeLessThan(JSON.stringify(translations.ru).length / 20);
    }
  );

  it('ru page needs no fill', () => {
    expect(getClientRuFill('ru')).toBeUndefined();
  });

  it('server dictionary is the four locale files, unchanged', () => {
    for (const l of LOCALES) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      expect(require(`@/lib/i18n/locales/${l}`)[l]).toBe(translations[l]);
    }
  });
});

describe('each locale file is its own browser chunk', () => {
  const root = process.cwd();
  const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

  it.each(LOCALES)(
    '%s: its ClientDictionary module imports only its file',
    (l) => {
      const name = `ClientDictionary${l[0].toUpperCase()}${l.slice(1)}`;
      const text = read(`src/components/i18n/locales/${name}.tsx`);
      const imports = text.match(/from '@\/lib\/i18n\/locales\/\w+'/g);
      expect(imports).toEqual([`from '@/lib/i18n/locales/${l}'`]);
      expect(read('src/components/i18n/ClientDictionary.tsx')).toContain(
        `${l}: dynamic(() => import('./locales/${name}'))`
      );
    }
  );

  it('no other file imports a locale file', () => {
    function files(dir: string, out: string[] = []): string[] {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== '__tests__') files(p, out);
        } else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
      }
      return out;
    }
    const users = files(path.join(root, 'src'))
      .map((f) => path.relative(root, f))
      .filter((f) => /(i18n|\.)\/locales\/(ru|kz|en|zh)'/.test(read(f)));
    expect(users.sort()).toEqual(
      [
        'src/components/i18n/locales/ClientDictionaryEn.tsx',
        'src/components/i18n/locales/ClientDictionaryKz.tsx',
        'src/components/i18n/locales/ClientDictionaryRu.tsx',
        'src/components/i18n/locales/ClientDictionaryZh.tsx',
        'src/lib/i18n/translations.ts',
      ].sort()
    );
  });
});

describe('client components never import the four-language dictionary', () => {
  const runtimeImport =
    /^import\s+(?!type\b)[^;]*from\s+'@\/lib\/i18n\/translations'/m;
  const fullImport = /from\s+'@\/lib\/i18n\/translations-full'/;

  function files(dir: string, out: string[] = []): string[] {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== '__tests__') files(p, out);
      } else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
    }
    return out;
  }

  it('no "use client" file imports translate from lib/i18n/translations', () => {
    const root = process.cwd();
    const offenders = files(path.join(root, 'src'))
      .map((f) => path.relative(root, f))
      .filter((f) => {
        const text = fs.readFileSync(path.join(root, f), 'utf8');
        return /^\s*['"]use client['"]/.test(text) && runtimeImport.test(text);
      });
    expect(offenders).toEqual([]);
  });

  it('the full dictionary in the browser: admin pages only', () => {
    const root = process.cwd();
    const users = files(path.join(root, 'src'))
      .map((f) => path.relative(root, f))
      .filter((f) =>
        fullImport.test(fs.readFileSync(path.join(root, f), 'utf8'))
      );
    expect(users.every((f) => f.startsWith('src/app/[locale]/admin/'))).toBe(
      true
    );
  });
});
