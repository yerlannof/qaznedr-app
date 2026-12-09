/** Public catalogue, listing pages, sitemap entries and menu item. */
export const equipmentCatalogEnabled = () =>
  process.env.EQUIPMENT_MARKETPLACE_ENABLED === 'true' &&
  process.env.EQUIPMENT_CATALOG_ENABLED === 'true';

/** The intake form (/equipment/new) and the "list for free" bands that lead to it. */
export const equipmentIntakeEnabled = () =>
  process.env.EQUIPMENT_MARKETPLACE_ENABLED === 'true' &&
  process.env.EQUIPMENT_INTAKE_ENABLED === 'true';
