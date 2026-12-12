import type { HeroMotionSpec } from '@/components/home/HeroMotion';
// «Глубина» art slots (ЗАДАЧИ 12.12): every picture of the site comes from one
// of these slots, so a new BRAND picture replaces a path here and nowhere else.
// Two sources, both generated illustrations of the genre, never of a place:
//   SITE — the BRAND site set (docs/brand/v2_site_depth in the geobase, 12.12):
//          heroes, metal cubes, section grounds, ornaments;
//   KIT  — the v2 kit renders (docs/brand/v2_kit), for the slots the set does
//          not cover (equipment tiles, core/cube/steps grounds).
// Every use keeps «Иллюстрация», and no caption ties a picture to a card's place.

const KIT = '/brand/v2';
const SITE = '/brand/v2/site';

/** The four home heroes of the set; Erlan picks one (button by ЗАДАЧИ). */
export const HERO_OPTIONS = {
  a: `${SITE}/hero/hero_a.webp`,
  b: `${SITE}/hero/hero_b.webp`,
  c: `${SITE}/hero/hero_c.webp`,
  d: `${SITE}/hero/hero_d.webp`,
} as const;

/** Home first screen: 16:9 for desk (subject right), 9:16 for phone (subject top). */
export const HERO_ART = {
  wide: HERO_OPTIONS.a,
  tall: `${SITE}/hero/hero_phone_a.webp`,
} as const;

/**
 * Slow 3D turn of the hero block over the still (ЗАДАЧИ 12.12, БРЕНД spin of
 * hero a: 8 s seamless loops, first frame ≈ the still): 16:9 on desk from
 * 1280px, 9:16 of hero_phone_a on phone; tablets keep the still (HeroMotion).
 * null = the still everywhere.
 */
export const HERO_MOTION: HeroMotionSpec | null = {
  kind: 'video',
  wide: {
    sources: [
      { src: `${SITE}/hero/hero_a_spin_1920.webm`, type: 'video/webm' },
      { src: `${SITE}/hero/hero_a_spin_1920.mp4`, type: 'video/mp4' },
    ],
    poster: HERO_ART.wide,
  },
  tall: {
    sources: [
      { src: `${SITE}/hero/hero_phone_a_spin_720.webm`, type: 'video/webm' },
      { src: `${SITE}/hero/hero_phone_a_spin_720.mp4`, type: 'video/mp4' },
    ],
    poster: HERO_ART.tall,
  },
};

/** Section grounds: subject on the right, deep space on the left for the text. */
export const SECTION_ART = {
  catalog: `${SITE}/sections/showcase.webp`,
  about: `${SITE}/sections/about.webp`,
  services: `${SITE}/sections/services.webp`,
  insights: `${SITE}/sections/guides.webp`,
  equipment: `${SITE}/sections/tech.webp`,
  contact: `${SITE}/sections/contact.webp`,
  closing: `${SITE}/sections/deal.webp`,
  team: `${SITE}/sections/team.webp`,
  core: `${KIT}/bg/core_tray.webp`,
  cube: `${KIT}/bg/cube_cut.webp`,
  steps: `${KIT}/bg/glass_steps.webp`,
} as const;

/**
 * Metal cubes of the set (4:3): one cut cube, the metal's mineral in the vein.
 * Keyed by commodity symbol as the catalogue writes it.
 */
const METAL_COVER: Record<string, string> = {
  Au: 'au',
  Cu: 'cu',
  Pb: 'pbzn',
  Zn: 'pbzn',
  W: 'w',
  Mo: 'mo',
  Fe: 'fe',
  coal: 'coal',
  graphite: 'graphite',
  Be: 'be',
  P: 'p',
  Mn: 'mn',
  Ag: 'ag',
  Cr: 'cr',
  Ni: 'ni',
  Sn: 'sn',
  Li: 'li',
  Ti: 'ti',
  REE: 'ree',
};
const metalCover = (file: string) => `${SITE}/metals/${file}.webp`;

/** The metal cube for a card's first commodity symbol that has one. */
export function coverFor(commodity: readonly string[]): string | null {
  for (const symbol of commodity) {
    if (METAL_COVER[symbol]) return metalCover(METAL_COVER[symbol]);
  }
  return null;
}

/** Hub metal pages and home tiles (hub slug → metal cube). */
export const COVER_ART = {
  gold: metalCover('au'),
  copper: metalCover('cu'),
  'lead-zinc': metalCover('pbzn'),
  tungsten: metalCover('w'),
  molybdenum: metalCover('mo'),
  iron: metalCover('fe'),
  coal: metalCover('coal'),
} as const;

/** Ornaments of the set (SVG, drawn by hand). */
export const ORNAMENT = {
  cardFrame: `${SITE}/ornaments/card-frame.svg`,
  divider: `${SITE}/ornaments/divider-core.svg`,
} as const;

/** Kit icon sprite (stroke 1.75, colour = currentColor; 20 metals since 12.12). */
export const ICON_SPRITE = `${KIT}/elements/svg/sprite.svg`;

/** Kit metal icon for a card's first known commodity symbol (sprite id without «qn-»). */
const METAL_ICON: Record<string, string> = {
  Au: 'metal-au',
  Ag: 'metal-ag',
  Cu: 'metal-cu',
  Pb: 'metal-pbzn',
  Zn: 'metal-pbzn',
  Mo: 'metal-mo',
  W: 'metal-w',
  Fe: 'metal-fe',
  Ti: 'metal-ti',
  U: 'metal-u',
  REE: 'metal-ree',
  Ge: 'metal-ge',
  coal: 'metal-coal',
  graphite: 'metal-graphite',
  Be: 'metal-be',
  P: 'metal-p',
  Mn: 'metal-mn',
  Cr: 'metal-cr',
  Ni: 'metal-ni',
  Sn: 'metal-sn',
  Li: 'metal-li',
};
export function metalIcon(commodity: readonly string[]): string | null {
  for (const symbol of commodity) {
    if (METAL_ICON[symbol]) return METAL_ICON[symbol];
  }
  return null;
}
