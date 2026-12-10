import Image from 'next/image';
import { ArrowUpRight, FileText } from 'lucide-react';

/**
 * A scan fragment exactly as delivered: no re-encoding (unoptimized), no crop,
 * no overlay; space reserved from the real size, never wider than 2x.
 * Small type in a narrow column reads badly, so the full-size link is printed
 * as text under the scan (design audit 10.12 п.4); the image stays a link for
 * the mouse but out of the tab order, so the keyboard meets one link.
 */
export default function ScanFigure({
  url,
  v,
  width,
  height,
  caption,
  captionLang,
  openLabel,
}: {
  url: string;
  v: string;
  width: number;
  height: number;
  caption: string;
  captionLang?: string;
  openLabel: string;
}) {
  const src = `${url}?v=${v}`;
  return (
    <figure className="m-0">
      <a
        href={src}
        target="_blank"
        rel="noopener"
        aria-label={openLabel}
        tabIndex={-1}
        className="brand-focus block overflow-hidden border border-brand-line bg-white"
        style={{ maxWidth: `min(100%, ${width * 2}px)` }}
      >
        <Image
          src={src}
          width={width}
          height={height}
          alt={caption}
          unoptimized
          sizes="(max-width: 1264px) 100vw, 1200px"
          className="block h-auto w-full"
        />
      </a>
      <figcaption
        lang={captionLang}
        className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-brand-muted"
      >
        <FileText aria-hidden className="size-4 shrink-0" />
        <span>{caption}</span>
        <a
          href={src}
          target="_blank"
          rel="noopener"
          className="brand-focus ml-auto inline-flex shrink-0 items-center gap-1 font-medium text-brand-ink underline underline-offset-4"
        >
          {openLabel}
          <ArrowUpRight aria-hidden className="size-4" />
        </a>
      </figcaption>
    </figure>
  );
}
