import { ICON_SPRITE } from '@/lib/brand/art';

/**
 * One icon of the v2 kit sprite (metal-*, work-*, stage-*, ui-*): contour 1.75,
 * round joins, colour = currentColor. The sprite keeps its stroke settings on
 * its own root, which an external <use> does not inherit, so they are set here.
 */
export default function KitIcon({
  name,
  className = 'size-5',
  title,
}: {
  name: string;
  className?: string;
  /** Spoken name; without it the icon is decorative. */
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <use href={`${ICON_SPRITE}#qn-${name}`} />
    </svg>
  );
}
