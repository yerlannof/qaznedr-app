import Image from 'next/image';

// Style v2 «Глубина» (docs/brand/BRAND_V2.md): the site's octagonal Q and
// wordmark from the brand kit, recoloured, with the core stroke under HOLDING.

export default function BrandLogo({
  className = '',
  inverse = false,
}: {
  className?: string;
  /** Force the chalk logo, e.g. on a photo or video. */
  inverse?: boolean;
}) {
  return (
    <span className={`inline-block ${className}`}>
      <Image
        src="/brand/v2/elements/svg/logo/qn_h_ink.svg"
        alt="QAZNEDR HOLDING"
        width={634}
        height={146}
        className={`block w-full h-auto dark:hidden ${inverse ? '!hidden' : ''}`}
      />
      <Image
        src="/brand/v2/elements/svg/logo/qn_h_white.svg"
        alt="QAZNEDR HOLDING"
        width={634}
        height={146}
        className={`w-full h-auto ${inverse ? '!block' : 'hidden dark:block'}`}
      />
    </span>
  );
}
