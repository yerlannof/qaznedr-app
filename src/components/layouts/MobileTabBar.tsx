'use client';

import { MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { translate } from '@/lib/i18n/client';
import type { ServiceTopic } from '@/lib/services/topics';
import {
  guideContactHref,
  guideFromPath,
  getGuideSlug,
} from '@/lib/insights/contact-context';

// Past this many pixels from the top, scrolling down slides the button away.
const HIDE_AFTER_PX = 120;
// Ignore jitter smaller than this (iOS rubber-band, address-bar resize).
const SCROLL_JITTER_PX = 8;
// Near the page end the button returns: <main> keeps pb-24 free under it there.
const SHOW_NEAR_END_PX = 160;

/**
 * The floating button sits over the right edge of the text on a phone. While the
 * reader scrolls down it slides off-screen, so no line ends under it; it comes
 * back on any upward scroll, near the top and near the end of the page.
 */
export function useHideOnScrollDown(): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const nearEnd =
        y + window.innerHeight >=
        document.documentElement.scrollHeight - SHOW_NEAR_END_PX;
      if (y <= HIDE_AFTER_PX || nearEnd) {
        setHidden(false);
      } else if (y - lastY > SCROLL_JITTER_PX) {
        setHidden(true);
      } else if (lastY - y > SCROLL_JITTER_PX) {
        setHidden(false);
      } else {
        return;
      }
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return hidden;
}

/**
 * Height of the screen strip the floating button covers (button 48 px + its
 * 20 px padding + a little air), measured on the live phone frames 12.12.
 */
export const FLOAT_ZONE_PX = 76;

/**
 * True while any element matching `selector` intersects the viewport, or only
 * its bottom `zonePx` strip when given. Re-armed per path (the bar outlives
 * client-side navigation) and on resize (the strip follows the screen height).
 */
function useMarkedInView(
  pathname: string,
  selector: string,
  zonePx?: number
): boolean {
  const [inView, setInView] = useState(false);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (zonePx === undefined) return;
    const onResize = () => setHeight(window.innerHeight);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [zonePx]);
  useEffect(() => {
    setInView(false);
    if (typeof IntersectionObserver === 'undefined') return;
    if (zonePx !== undefined && !height) return;
    const targets = Array.from(document.querySelectorAll(selector));
    if (!targets.length) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        }
        setInView(visible.size > 0);
      },
      zonePx === undefined
        ? undefined
        : { rootMargin: `-${Math.max(height - zonePx, 0)}px 0px 0px 0px` }
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [pathname, selector, zonePx, height]);
  return inView;
}

/**
 * A page may show its own contact buttons (the home hero: «Смотреть участки» +
 * «Обсудить участок»), marked `data-inline-contact`. While any of them is on
 * screen the floating button would only lie over them (phone frame 12.12), so
 * it steps aside and comes back once they scroll away.
 */
export function useInlineContactInView(pathname: string): boolean {
  return useMarkedInView(pathname, '[data-inline-contact]');
}

/**
 * Controls the button must not cover (catalogue kind tabs, the filters
 * toggle), marked `data-float-avoid`. They carry no contact of their own, so
 * the button steps aside only while one of them is in the strip it covers;
 * where that happens depends on the phone's height, a fixed gap would not do.
 */
export function useFloatZoneCovered(pathname: string): boolean {
  return useMarkedInView(pathname, '[data-float-avoid]', FLOAT_ZONE_PX);
}

function ContactAction({ locale, href }: { locale: string; href: string }) {
  const pathname = usePathname() || '/';
  const scrolledAway = useHideOnScrollDown();
  const inlineInView = useInlineContactInView(pathname);
  const zoneCovered = useFloatZoneCovered(pathname);
  const hidden = scrolledAway || inlineInView || zoneCovered;
  return (
    <div
      data-hidden={hidden ? 'true' : undefined}
      className={`fixed bottom-0 right-0 z-40 p-5 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none md:hidden ${
        hidden
          ? 'pointer-events-none translate-y-full opacity-0 focus-within:pointer-events-auto focus-within:translate-y-0 focus-within:opacity-100'
          : ''
      }`}
      style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
    >
      <Link
        href={href}
        className="brand-button brand-focus inline-flex min-h-12 items-center justify-center gap-2 px-5 text-sm shadow-md"
      >
        <MessageCircle aria-hidden="true" className="size-5" />
        {translate(locale, 'navigation.contact')}
      </Link>
    </div>
  );
}

/**
 * On a card the phone gets one pinned bar instead of the floating button: the
 * single next step and the reply time, never over the text (design audit п.3).
 * It stays put while scrolling; <main> keeps pb-24 free under it.
 */
function LeadRequestBar({ locale, href }: { locale: string; href: string }) {
  return (
    <div
      data-bar="lead-request"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-line bg-brand-surface-veil px-4 pt-2 backdrop-blur md:hidden dark:bg-brand-surface"
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
    >
      <Link
        href={href}
        className="brand-button brand-focus flex min-h-12 w-full items-center justify-center gap-2 text-sm"
      >
        <MessageCircle aria-hidden="true" className="size-5" />
        {translate(locale, 'contact.requestMaterials')}
      </Link>
      <p className="mt-1 text-center text-xs text-brand-muted">
        {translate(locale, 'contact.replyTime')}
      </p>
    </div>
  );
}

function ServiceContactAction({
  locale,
  serviceTopic,
}: {
  locale: string;
  serviceTopic?: ServiceTopic;
}) {
  const searchParams = useSearchParams();
  const guide =
    searchParams?.getAll('guide').length === 1
      ? getGuideSlug(searchParams.get('guide'))
      : undefined;
  return (
    <ContactAction
      locale={locale}
      href={guideContactHref(locale, guide, serviceTopic)}
    />
  );
}

export default function MobileTabBar() {
  const pathname = usePathname() || '/';
  const segments = pathname.split('/').filter(Boolean);
  const locale = ['ru', 'kz', 'en', 'zh'].includes(segments[0])
    ? segments[0]
    : 'ru';
  const section = segments[1];

  if (
    ['contact', 'admin', 'auth', 'dashboard', 'login', 'register'].includes(
      section
    ) ||
    // Marketplace pages carry their own author or WhatsApp contacts.
    section === 'equipment'
  ) {
    return null;
  }

  const isTeaser = section === 'leads' && segments.length === 3;
  const serviceTopic =
    section === 'services' && segments.length === 3
      ? segments[2] === 'legal'
        ? 'licensing'
        : segments[2] === 'geological'
          ? 'geology'
          : undefined
      : undefined;
  if (section === 'services' && (segments.length === 2 || serviceTopic)) {
    return (
      <Suspense
        fallback={
          <ContactAction
            locale={locale}
            href={guideContactHref(locale, undefined, serviceTopic)}
          />
        }
      >
        <ServiceContactAction locale={locale} serviceTopic={serviceTopic} />
      </Suspense>
    );
  }

  const isOffer = section === 'offers' && segments.length === 3;
  const isPlot = section === 'prospecting' && segments.length === 3;
  if (isTeaser) {
    return (
      <LeadRequestBar
        locale={locale}
        href={`${pathname.replace(/\/$/, '')}#contact`}
      />
    );
  }
  const href =
    isOffer || isPlot
      ? `${pathname.replace(/\/$/, '')}#contact`
      : guideContactHref(locale, guideFromPath(pathname));
  return <ContactAction locale={locale} href={href} />;
}
