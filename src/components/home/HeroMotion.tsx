'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Slow 3D turn of the hero block (ЗАДАЧИ 12.12, Ерлан: «медленно вращался как
 * 3D и не утяжелял открытие»). The still picture stays the first frame and the
 * LCP; the loop is only added after the page has loaded and gone idle, starts
 * loading when it is on screen (preload none), pauses off screen, and fades in
 * once it really plays. Reduced motion, Save-Data and 2g keep the still.
 * A GLB turn would need a new dependency (model-viewer / three) and is not
 * wired until BREND picks it.
 */
export type HeroMotionCut = {
  /** In order of preference, e.g. VP9 webm first, H.264 mp4 for Safari. */
  sources: { src: string; type: string }[];
  /** The still of that cut, so the first frame never changes. */
  poster: string;
};
export type HeroMotionSpec = {
  kind: 'video';
  wide: HeroMotionCut;
  /** Phone cut (9:16). Absent: the phone keeps its own still — a 16:9 loop
   *  does not match the phone composition. */
  tall?: HeroMotionCut;
};

/**
 * The wide loop starts at desk width. On tablets (768–1279) the block already
 * stands behind the headline in the still; turning there makes the text
 * harder to read (frames 1024×768 and 820×1180, 12.12), so they keep the still.
 */
export const WIDE_FROM_PX = 1280;

type NetInfo = { saveData?: boolean; effectiveType?: string };

function stillOnly(): boolean {
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return true;
  const net = (navigator as Navigator & { connection?: NetInfo }).connection;
  if (net?.saveData) return true;
  return net?.effectiveType === '2g' || net?.effectiveType === 'slow-2g';
}

/** Calls `fn` once the page has loaded and the main thread is idle. */
function afterLoadIdle(fn: () => void): () => void {
  let cancelled = false;
  let idleId: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    if (cancelled) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    };
    if (w.requestIdleCallback)
      idleId = w.requestIdleCallback(fn, { timeout: 3000 });
    else timer = setTimeout(fn, 1200);
  };
  const onLoad = () => run();
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', onLoad, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', onLoad);
    if (timer) clearTimeout(timer);
    const w = window as Window & { cancelIdleCallback?: (id: number) => void };
    if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
  };
}

export default function HeroMotion({
  motion,
}: {
  motion: HeroMotionSpec | null;
}) {
  const [cut, setCut] = useState<HeroMotionCut | null>(null);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!motion || stillOnly()) return;
    return afterLoadIdle(() => {
      if (stillOnly()) return;
      const mq = (q: string) =>
        typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
      if (mq('(max-width: 767px)')) setCut(motion.tall ?? null);
      else if (mq(`(min-width: ${WIDE_FROM_PX}px)`)) setCut(motion.wide);
    });
  }, [motion]);

  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) void v.play()?.catch(() => {});
        else v.pause();
      }
    });
    observer.observe(v);
    return () => observer.disconnect();
  }, [cut]);

  if (!cut) return null;
  return (
    <video
      ref={ref}
      poster={cut.poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      className="home-hero-scene home-hero-motion"
      data-playing={playing ? 'true' : undefined}
      onPlaying={() => setPlaying(true)}
    >
      {cut.sources.map((x) => (
        <source key={x.src} src={x.src} type={x.type} />
      ))}
    </video>
  );
}
