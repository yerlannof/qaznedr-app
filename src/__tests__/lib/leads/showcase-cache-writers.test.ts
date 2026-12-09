/** @jest-environment node */
// Completeness gate (P5, 09.12): every write to the `leads` table in src/
// must retire the cached showcase in the same file. A new writer without
// invalidateShowcase() turns this test red, so a sold or withdrawn card can
// never outlive its change in the cached /leads catalogue.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '../../..'); // src/
const WRITE = /\.(insert|update|upsert|delete)\s*\(/;
const FROM_LEADS = /\.from\(\s*['"`]leads['"`]\s*\)/g;

/** Files whose chain after .from('leads') writes, and that lack the reset. */
export function writersWithoutReset(files: { path: string; text: string }[]): {
  writers: string[];
  missing: string[];
} {
  const writers: string[] = [];
  const missing: string[] = [];
  for (const { path, text } of files) {
    let writes = false;
    for (const m of text.matchAll(FROM_LEADS)) {
      const rest = text.slice(m.index! + m[0].length);
      const next = rest.search(/\.from\(/);
      const chain = rest.slice(0, next < 0 ? 400 : Math.min(next, 400));
      if (WRITE.test(chain)) writes = true;
    }
    if (!writes) continue;
    writers.push(path);
    if (!/\binvalidateShowcase\(\)/.test(text)) missing.push(path);
  }
  return { writers, missing };
}

function sourceFiles(dir: string): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue;
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|js|mjs)$/.test(name)) {
      out.push({
        path: relative(ROOT, full),
        text: readFileSync(full, 'utf8'),
      });
    }
  }
  return out;
}

describe('every leads writer retires the cached showcase', () => {
  it('the source tree has no writer without invalidateShowcase()', () => {
    const { writers, missing } = writersWithoutReset(sourceFiles(ROOT));
    expect(missing).toEqual([]);
    // Known writers (09.12). The gate itself finds new ones; this only proves
    // the scan still sees the tree.
    expect(writers).toEqual(
      expect.arrayContaining([
        'app/api/admin/leads/route.ts',
        'app/api/admin/leads/[id]/route.ts',
        'app/api/admin/lead-entitlements/route.ts',
      ])
    );
  });

  it('flags a writer without the reset (red side)', () => {
    const text = `await svc.from('leads').update({ status: 'SOLD' }).eq('id', id);`;
    expect(writersWithoutReset([{ path: 'x.ts', text }]).missing).toEqual([
      'x.ts',
    ]);
  });

  it('accepts the same writer with the reset (green side)', () => {
    const text = `await svc.from('leads').update({ status: 'SOLD' }).eq('id', id);\ninvalidateShowcase();`;
    expect(writersWithoutReset([{ path: 'x.ts', text }]).missing).toEqual([]);
  });

  it('ignores readers and writes to other tables after a leads read', () => {
    const text = `await svc.from('leads').select('id').eq('code', c);\nawait svc.from('lead_access_log').insert(row);`;
    expect(writersWithoutReset([{ path: 'x.ts', text }]).writers).toEqual([]);
  });
});

// Writers outside src/ the scan cannot see, held by name (P5, 09.12):
// scripts/import-showcase.mjs here; scripts/site_gold_import.py lives in the
// geobase repository and is gated there (tests/test_site_gold_import_guards.py).
describe('external leads writers reset the cache', () => {
  const script = readFileSync(
    join(ROOT, '../scripts/import-showcase.mjs'),
    'utf8'
  );
  it('import-showcase refuses to write without the reset secret', () => {
    expect(script).toMatch(/if \(!dryRun && !REVALIDATE_SECRET\)\s*throw/);
  });
  it('import-showcase resets after publish and after the import', () => {
    const publish = script.indexOf('published ${changed.length}');
    const exit = script.indexOf('process.exit(0)', publish);
    expect(script.slice(publish, exit)).toContain('await resetSiteCache()');
    expect(
      script.trimEnd().endsWith('if (!dryRun) await resetSiteCache();')
    ).toBe(true);
  });
});
