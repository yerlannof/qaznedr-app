import Image from 'next/image';

/**
 * Full-bleed dark section; children sit on top. With `src` a generated
 * illustration lies under a scrim and carries the «Иллюстрация» label;
 * without it — the plain dark ground (design audit 10.12 п.5: no generated
 * pictures where the product can speak).
 */
export default function PhotoBand({
  src,
  label,
  children,
  className = '',
  labelledBy,
}: {
  src?: string;
  /** Visible «Иллюстрация» label; shown only with a picture. */
  label?: string;
  children: React.ReactNode;
  className?: string;
  labelledBy?: string;
}) {
  return (
    <section
      data-theme="dark"
      className={`photo-band ${src ? '' : 'photo-band-plain'} ${className}`}
      aria-labelledby={labelledBy}
    >
      {src && (
        <>
          <Image src={src} alt="" fill sizes="100vw" className="object-cover" />
          <div className="photo-band-scrim" aria-hidden="true" />
        </>
      )}
      <div
        className={`relative z-[1] brand-container ${src ? 'py-24 md:py-32 lg:py-44' : 'py-16 md:py-20 lg:py-24'}`}
      >
        {children}
      </div>
      {src && label && (
        <span className="absolute z-[1] right-5 bottom-3 text-[11px] text-brand-chalk/55">
          {label}
        </span>
      )}
    </section>
  );
}
