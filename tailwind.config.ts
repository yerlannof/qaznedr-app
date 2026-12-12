import type { Config } from 'tailwindcss';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Style v2 «Глубина» (docs/brand/BRAND_V2.md п.6). The brand kit's
// public/brand/v2/tokens.css is the only source of colour: theme-aware
// colours are var(--qn-*), and the few fixed ones (chalk text and deep
// panels over photos and video, which stay dark in both themes) are read
// from its dark block at build time, so no hex is copied here.
const tokensCss = readFileSync(
  join(process.cwd(), 'public/brand/v2/tokens.css'),
  'utf8'
);
const darkBlock =
  tokensCss.match(
    /:root,\s*\.dark,\s*\[data-theme="dark"\]\s*\{([^}]*)\}/
  )?.[1] ?? '';
function darkToken(name: string): string {
  const m = darkBlock.match(new RegExp(`--qn-${name}:\\s*(#[0-9A-Fa-f]{6})`));
  if (!m) throw new Error(`tokens.css: no dark --qn-${name}`);
  return m[1];
}

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    // renderMarkdown() wraps guide tables in .insight-table.
    './src/lib/insights/**/*.ts',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: 'var(--brand-bg)',
          surface: 'var(--brand-surface)',
          ink: 'var(--brand-ink)',
          muted: 'var(--brand-muted)',
          line: 'var(--brand-line)',
          accent: 'var(--qn-accent)',
          'accent-hi': 'var(--qn-pill)',
          pill: 'var(--qn-pill)',
          'pill-ink': 'var(--qn-pill-ink)',
          deep: darkToken('bg0'),
          slate: darkToken('bg1'),
          chalk: darkToken('ink'),
          hair: 'var(--brand-hair)',
          ok: 'var(--brand-ok)',
          warn: 'var(--brand-warn)',
          bad: 'var(--brand-bad)',
          // Style v2: the kit's focus colour and tints. Tailwind drops the
          // /NN opacity modifier on var() colours, so tints are color-mix.
          focus: 'var(--qn-focus)',
          'accent-tint':
            'color-mix(in srgb, var(--qn-accent) 14%, transparent)',
          'ok-tint': 'color-mix(in srgb, var(--brand-ok) 14%, transparent)',
          'warn-tint': 'color-mix(in srgb, var(--brand-warn) 14%, transparent)',
          'bad-tint': 'color-mix(in srgb, var(--brand-bad) 14%, transparent)',
          'surface-veil':
            'color-mix(in srgb, var(--brand-surface) 92%, transparent)',
        },
        primary: '#0A84FF',
        secondary: '#6B7280',
        gold: '#C8A24B',
        'gold-dark': '#A8842F',
        'gold-light': '#E0C674',
        background: '#FFFFFF',
        foreground: '#111827',
        muted: '#F3F4F6',
        'muted-foreground': '#6B7280',
        border: '#E5E7EB',
        card: '#FFFFFF',
        'card-foreground': '#111827',
        'dark-bg': '#0A0A0A',
        'dark-surface': '#141414',
        'dark-border': '#262626',
      },
      fontFamily: {
        // v2: Manrope for everything, headings 800; no antiqua (BRAND_V2 п.3).
        sans: ['var(--qn-font)'],
        serif: ['var(--qn-font)'],
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(0,0,0,0.04)',
        medium: '0 4px 12px rgba(0,0,0,0.08)',
        elevated: '0 8px 30px rgba(0,0,0,0.12)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'fade-out': 'fadeOut 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'spin-slow': 'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeOut: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
