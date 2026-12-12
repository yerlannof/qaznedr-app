import { COVER_ART, SECTION_ART } from './art';

// Generated illustration photos. They show the look of a commodity or of our
// work, never an actual area: every use carries the «Иллюстрация» label and no
// caption may tie a photo to a card's place.
// Until 12.12 SPECIMENS and HEADERS were Nano Banana 3 photos (2026-12-11,
// files still under /brand/photo/nb3); SCENES: Higgsfield, 2026-10-20.

// «Глубина» (ЗАДАЧИ 12.12): the commodity pictures are the kit metal covers,
// the section headers the kit cut-block grounds — both from ./art, where the
// BRAND site set replaces them. Keys stay, so every page follows.
export const SPECIMENS = {
  gold: COVER_ART.gold,
  copper: COVER_ART.copper,
  coal: COVER_ART.coal,
  'lead-zinc': COVER_ART['lead-zinc'],
  tungsten: COVER_ART.tungsten,
  molybdenum: COVER_ART.molybdenum,
  iron: COVER_ART.iron,
} as const;

export type SpecimenKey = keyof typeof SPECIMENS;

const BY_SYMBOL: Record<string, SpecimenKey> = {
  Au: 'gold',
  Cu: 'copper',
  coal: 'coal',
  Pb: 'lead-zinc',
  Zn: 'lead-zinc',
  W: 'tungsten',
  Mo: 'molybdenum',
  Fe: 'iron',
};

/** The specimen for a card's first known commodity symbol, if any. */
export function specimenFor(commodity: readonly string[]): SpecimenKey | null {
  for (const symbol of commodity) {
    const key = BY_SYMBOL[symbol];
    if (key) return key;
  }
  return null;
}

/** Section headers (Nano Banana 3, 2026-12-11). */
export const HEADERS = {
  catalog: SECTION_ART.catalog,
  about: SECTION_ART.about,
  services: SECTION_ART.services,
  contact: SECTION_ART.contact,
  insights: SECTION_ART.insights,
  equipment: SECTION_ART.equipment,
  steppe: SECTION_ART.closing,
  // Equipment catalogue: section tiles and bands.
  tools: SECTION_ART.cube,
  lab: SECTION_ART.core,
  crew: SECTION_ART.team,
} as const;

export const SCENES = {
  mapDesk: '/brand/photo/scene-map-desk.webp',
  coreStore: '/brand/photo/scene-core-store.webp',
  fieldCamp: '/brand/photo/scene-field-camp.webp',
  geologists: '/brand/photo/scene-geologists.webp',
  drillRig: '/brand/photo/scene-drill-rig.webp',
  coreStill: '/brand/photo/scene-core-still.webp',
  foothills: '/brand/photo/foothills.webp',
  folds: '/brand/photo/folds.webp',
  geologist: '/brand/photo/geologist.webp',
  ridges: '/brand/photo/hero-ridges.webp',
  // Marketplace 21 (Higgsfield, 2026-10-20).
  machinery: '/brand/photo/scene-machinery.webp',
  lab: '/brand/photo/scene-lab.webp',
  instrument: '/brand/photo/scene-instrument.webp',
  tools: '/brand/photo/scene-tools.webp',
} as const;
