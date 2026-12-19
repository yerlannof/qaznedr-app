import { billingDb, setting } from '@/lib/billing/credits';
import { getProvider, TEST_PACK_PREFIX } from '@/lib/billing/provider';

/** Public price list for /pricing: everything comes from the database (credit_packs, credit_settings), nothing is
 * priced in code. Prices in tenge are Erlan's word only; until the row prices_approved = true exists the page says
 * «черновик» and is not indexed. Test packs are never shown here. */
export type CatalogPack = {
  id: string;
  kind: 'plan' | 'pack';
  credits: number;
  priceKzt: number | null;
  period: 'month' | 'year' | null;
  validDays: number | null;
};

export type Catalog = {
  ready: boolean; // credits schema present
  approved: boolean;
  cardPayment: boolean;
  plans: CatalogPack[];
  topups: CatalogPack[];
  costs: { blockOpen: number; brief: number; geologQ: number };
  repeatFreeDays: number;
  emptyFree: boolean;
  signupBonus: number;
  bonusValidDays: number | null;
  topupNeedsPlan: boolean;
  topupValidDays: number;
};

export const EMPTY_CATALOG: Catalog = {
  ready: false,
  approved: false,
  cardPayment: false,
  plans: [],
  topups: [],
  costs: { blockOpen: 0, brief: 0, geologQ: 0 },
  repeatFreeDays: 0,
  emptyFree: true,
  signupBonus: 0,
  bonusValidDays: null,
  topupNeedsPlan: false,
  topupValidDays: 90,
};

export async function loadCatalog(): Promise<Catalog> {
  const db = billingDb();
  if (!db) return EMPTY_CATALOG;
  const { data: packs, error } = await db
    .from('credit_packs')
    .select('*')
    .eq('active', true)
    .order('sort');
  if (error) return EMPTY_CATALOG; // before 20261219000000 the table is absent
  const num = (v: unknown, d: number) =>
    typeof v === 'number' ? v : Number.isFinite(Number(v)) ? Number(v) : d;
  const [blockOpen, brief, geologQ, repeat, chargeEmpty, bonus, bonusDays] =
    await Promise.all([
      setting<unknown>(db, 'cost_block_open', 0),
      setting<unknown>(db, 'cost_block_brief', 0),
      setting<unknown>(db, 'cost_geolog_q', 0),
      setting<unknown>(db, 'repeat_free_days', 0),
      setting<unknown>(db, 'charge_empty_block', false),
      setting<unknown>(db, 'signup_bonus', 0),
      setting<unknown>(db, 'bonus_valid_days', null),
    ]);
  const [needsPlan, topupDays, approved] = await Promise.all([
    setting<unknown>(db, 'topup_needs_plan', false),
    setting<unknown>(db, 'topup_valid_days_default', 90),
    setting<unknown>(db, 'prices_approved', false),
  ]);
  const rows = (packs ?? []) as Record<string, unknown>[];
  const list: CatalogPack[] = rows
    .filter(
      (r) => !String(r.id).startsWith(TEST_PACK_PREFIX) && r.kind !== 'test'
    )
    .map((r) => ({
      id: String(r.id),
      kind: r.kind === 'plan' ? 'plan' : 'pack',
      credits: num(r.credits, 0),
      priceKzt: r.price_kzt == null ? null : num(r.price_kzt, 0),
      period: r.period === 'month' || r.period === 'year' ? r.period : null,
      validDays: r.valid_days == null ? null : num(r.valid_days, 0),
    }));
  const provider = getProvider();
  return {
    ready: true,
    approved: approved === true || approved === 'true',
    cardPayment: !!provider && provider.name !== 'test',
    plans: list.filter((p) => p.kind === 'plan'),
    topups: list.filter((p) => p.kind === 'pack'),
    costs: {
      blockOpen: num(blockOpen, 0),
      brief: num(brief, 0),
      geologQ: num(geologQ, 0),
    },
    repeatFreeDays: num(repeat, 0),
    emptyFree: !(chargeEmpty === true || chargeEmpty === 'true'),
    signupBonus: num(bonus, 0),
    bonusValidDays: bonusDays == null ? null : num(bonusDays, 0),
    topupNeedsPlan: needsPlan === true || needsPlan === 'true',
    topupValidDays: num(topupDays, 90),
  };
}
