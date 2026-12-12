import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(process.cwd(), 'src/styles/globals.css'), 'utf8');
const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

describe('design audit P2 — focus ring, reduced motion, checkboxes, button contrast', () => {
  it('draws the default keyboard focus ring in brand ink, not iOS blue', () => {
    const rule = css.match(/\n\s*:focus-visible\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('var(--brand-ink)');
    expect(css).not.toMatch(/#0a84ff/i);
  });

  it('keeps one global reduced-motion guard', () => {
    const globals = css.match(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*,/g
    );
    expect(globals).toHaveLength(1);
  });

  it('checks boxes in brand ink, so they stay visible in the dark theme', () => {
    for (const f of [
      'src/components/catalog/CatalogFilters.tsx',
      'src/components/features/InquiryForm.tsx',
    ]) {
      expect(src(f)).not.toContain('accent-[#253740]');
      expect(src(f)).toContain('accent-brand-ink');
    }
  });

  // Style v2 «Глубина» (12.12): the button is the kit's pill, its text the
  // kit's pill ink — 13.9:1 on the dark pill, 6.3:1 on the light one.
  it('writes the accent button in the kit pill ink, not slate (4.3:1)', () => {
    const rule = css.match(/\.brand-button\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('bg-brand-pill');
    expect(rule).toContain('text-brand-pill-ink');
    expect(rule).not.toContain('text-brand-slate');
  });

  it('rings the open login form fields in brand ink, not iOS blue', () => {
    const page = src('src/app/[locale]/auth/login/page.tsx');
    expect(page).not.toMatch(/#0A84FF/i);
    expect(page).toContain('focus:ring-brand-ink');
  });
});
