import Image from 'next/image';
import { keepWords } from '@/lib/i18n/keep-words';

/**
 * Header for inner pages under the transparent overlay header (Navigation
 * `overlay`): a generated illustration under the h1, or — without `src` —
 * the plain dark ground with no picture and no «Иллюстрация» label (the
 * catalogue since the design audit 10.12 п.5: the cards are the picture).
 */
export default function PageHero({
  src,
  eyebrow,
  title,
  lede,
  label,
  children,
  position = 'center',
  compact = false,
  locale = '',
}: {
  src?: string;
  eyebrow?: string;
  title: string;
  lede?: string;
  /** Visible «Иллюстрация» label; shown only with a picture. */
  label?: string;
  children?: React.ReactNode;
  position?: string;
  /** Lower header for working pages (catalogue): filters stay near the top. */
  compact?: boolean;
  /** zh headings keep names such as 哈萨克斯坦 on one line. */
  locale?: string;
}) {
  return (
    <header
      data-theme="dark"
      className={`photo-band page-hero ${compact ? 'page-hero-compact' : ''} ${src ? '' : 'page-hero-plain'}`}
    >
      {src && (
        <>
          <Image
            src={src}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: position }}
          />
          <div className="photo-band-scrim" aria-hidden="true" />
        </>
      )}
      <div className="relative z-[1] brand-container flex min-h-[inherit] flex-col justify-end pt-32 pb-12 lg:pb-16">
        {eyebrow && (
          <p className="holding-eyebrow">{eyebrow}</p>
        )}
        <h1 className="font-serif mt-4 max-w-[20ch] text-[40px] sm:text-[52px] lg:text-[72px] leading-[1.02] tracking-[-0.03em]">
          {keepWords(title, locale)}
        </h1>
        {/* v2 signature 01: the one mint depth line, between H1 and lead */}
        <hr aria-hidden="true" className="qn-depth mt-7 w-full max-w-[420px]" />
        {lede && (
          <p className="mt-6 max-w-[58ch] text-base lg:text-lg leading-relaxed text-brand-chalk/85">
            {lede}
          </p>
        )}
        {children}
      </div>
      {src && label && (
        <span className="absolute z-[1] right-5 bottom-3 text-[11px] text-brand-chalk/55">
          {label}
        </span>
      )}
    </header>
  );
}
