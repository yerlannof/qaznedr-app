// Generated illustration photos. They show the look of a commodity or of our
// work, never an actual area: every use carries the «Иллюстрация» label and no
// caption may tie a photo to a card's place.
// SPECIMENS and HEADERS: Nano Banana 3 via OpenRouter, 2026-12-11 (Erlan's
// word: illustrations again, documentary, not glossy); prompts and cost in the
// geobase, data/research/site_ai_images_2026-12-11/log.jsonl.
// SCENES: Higgsfield, 2026-10-20.

export const SPECIMENS = {
  gold: '/brand/photo/nb3/specimen-gold.webp',
  copper: '/brand/photo/nb3/specimen-copper.webp',
  coal: '/brand/photo/nb3/specimen-coal.webp',
  'lead-zinc': '/brand/photo/nb3/specimen-lead-zinc.webp',
  tungsten: '/brand/photo/nb3/specimen-tungsten.webp',
  molybdenum: '/brand/photo/nb3/specimen-molybdenum.webp',
  iron: '/brand/photo/nb3/specimen-iron.webp',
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
  catalog: '/brand/photo/nb3/scene-trench.webp',
  about: '/brand/photo/nb3/scene-map-desk.webp',
  services: '/brand/photo/nb3/scene-drill-rig.webp',
  contact: '/brand/photo/nb3/scene-field-camp.webp',
  insights: '/brand/photo/nb3/scene-core-store.webp',
  equipment: '/brand/photo/nb3/scene-machinery.webp',
  steppe: '/brand/photo/nb3/scene-steppe.webp',
  // Equipment catalogue: section tiles and bands (NB3, 2026-12-11).
  tools: '/brand/photo/nb3/scene-tools.webp',
  lab: '/brand/photo/nb3/scene-lab.webp',
  crew: '/brand/photo/nb3/scene-crew.webp',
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
