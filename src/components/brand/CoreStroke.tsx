/**
 * Signature 03, the core stroke: five strata top to bottom with the mint
 * notch (the depth line) between the 4th and the 5th. `seam` runs it the full
 * width as the joint of a card or the top of the footer; `vertical` stands it
 * up beside a quote. Decorative: hidden from assistive tech.
 */
export default function CoreStroke({
  variant = 'mark',
  className = '',
}: {
  variant?: 'mark' | 'seam' | 'vertical';
  className?: string;
}) {
  const kind =
    variant === 'seam'
      ? 'qn-core qn-seam'
      : variant === 'vertical'
        ? 'qn-core v'
        : 'qn-core';
  return <span aria-hidden="true" className={`${kind} ${className}`.trim()} />;
}
