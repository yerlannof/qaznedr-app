// The full four-language dictionary for client code that really needs another
// locale's strings (admin moderation: Russian labels on every locale). Only
// '@/lib/i18n/translations' is swapped for the page's dictionary in the
// browser (next.config); this relative import is not. Keep it to admin pages.
export { translate, translations } from './translations';
