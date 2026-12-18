'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Navigation from '@/components/layouts/Navigation';
import { useTranslation } from '@/hooks/useTranslation';
import { Loader2, KeyRound, Coins, Copy } from 'lucide-react';

type Lang = 'ru' | 'kz' | 'en' | 'zh';
const ruPl = (n: number) => {
  const a = n % 10;
  const b = n % 100;
  return a === 1 && b !== 11
    ? 'кредит'
    : a >= 2 && a <= 4 && (b < 12 || b > 14)
      ? 'кредита'
      : 'кредитов';
};
const T: Record<Lang, Record<string, string>> = {
  ru: {
    orders: 'Мои справки',
    noOrders:
      'Справок пока нет. Заказать справку можно в плагине: кнопка «Справка по блоку».',
    st_ready: 'готова — открыть',
    st_building: 'собирается',
    st_closed: 'не собрана, кредиты возвращены',
    st_closed_free: 'не собрана, кредиты не списывались',
    st_pay: 'данные по блоку обновились — нужна оплата, закажите заново',
    freeRep: 'повтор, бесплатно',
    title: 'Кредиты и ключ плагина',
    balance: 'Баланс',
    held: 'в резерве',
    bonusOnly:
      'из них бонусных {n} — только на открытие блоков и вопросы геологу',
    credits: 'кредитов',
    buy: 'Пополнить',
    buyBtn: 'Купить',
    plans: 'Тарифы',
    perMonth: 'в месяц',
    priceMonth: '/ месяц',
    priceYear: '/ год, кредиты помесячно',
    topups: 'Докупить кредиты',
    topupHint: 'Пакеты докупки — только к действующему тарифу. Живут {d} дней.',
    burnSoon: 'До {at} нужно потратить: {n}',
    renew: 'Продлить',
    planOn: 'Тариф: {n} в месяц, оплачен до {at}',
    planBurn: 'Кредиты тарифа живут до конца оплаченного месяца.',
    needsPlan: 'Сначала выберите тариф.',
    noPrice: 'цена скоро',
    payOff: 'Оплата картой скоро. Пока — по счёту: напишите нам.',
    journal: 'Журнал',
    empty: 'Пока пусто',
    keys: 'Ключ плагина',
    newKey: 'Выпустить ключ',
    revoke: 'Отозвать',
    keyOnce:
      'Скопируйте ключ сейчас — больше мы его не покажем. Вставьте его в настройки плагина.',
    paidOk: 'Оплата получена, кредиты начислены.',
    paidWait: 'Ждём подтверждение оплаты — обновите страницу через минуту.',
    k_bonus: 'Бонус',
    k_purchase: 'Пополнение',
    k_spend: 'Списание',
    k_hold: 'Резерв',
    k_capture: 'Списан резерв',
    k_release: 'Возврат резерва',
    k_refund: 'Возврат',
    k_adjust: 'Поправка',
    k_expire: 'Сгорание',
    a_block_open: 'открытие блока',
    a_block_brief: 'справка по блоку',
    a_geolog_q: 'вопрос геологу',
    tooMany: 'Не больше двух ключей. Отзовите старый.',
  },
  kz: {
    orders: 'Менің анықтамаларым',
    noOrders:
      'Әзірге анықтама жоқ. Анықтаманы плагинде тапсыруға болады: «Блок бойынша анықтама» батырмасы.',
    st_ready: 'дайын — ашу',
    st_building: 'жиналуда',
    st_closed: 'жиналмады, кредиттер қайтарылды',
    st_closed_free: 'жиналмады, кредиттер алынбады',
    st_pay: 'блок деректері жаңарды — төлем қажет, қайта тапсырыс беріңіз',
    freeRep: 'қайталау, тегін',
    title: 'Кредиттер және плагин кілті',
    balance: 'Баланс',
    held: 'резервте',
    bonusOnly: 'оның ішінде бонус {n} — тек блок ашуға және геологқа сұраққа',
    credits: 'кредит',
    buy: 'Толықтыру',
    buyBtn: 'Сатып алу',
    plans: 'Тарифтер',
    perMonth: 'айына',
    priceMonth: '/ ай',
    priceYear: '/ жыл, кредиттер ай сайын',
    topups: 'Кредит сатып алу',
    topupHint: 'Қосымша пакеттер — тек белсенді тарифке. {d} күн жарамды.',
    burnSoon: '{at} дейін жұмсау керек: {n}',
    renew: 'Ұзарту',
    planOn: 'Тариф: айына {n}, {at} дейін төленген',
    planBurn: 'Тариф кредиттері төленген айдың соңына дейін жарамды.',
    needsPlan: 'Алдымен тарифті таңдаңыз.',
    noPrice: 'бағасы жақында',
    payOff: 'Картамен төлеу жақында. Әзірге — шот бойынша: бізге жазыңыз.',
    journal: 'Журнал',
    empty: 'Әзірге бос',
    keys: 'Плагин кілті',
    newKey: 'Кілт шығару',
    revoke: 'Қайтарып алу',
    keyOnce:
      'Кілтті қазір көшіріңіз — оны қайта көрсетпейміз. Плагин баптауларына қойыңыз.',
    paidOk: 'Төлем алынды, кредиттер есептелді.',
    paidWait:
      'Төлемнің расталуын күтудеміз — бір минуттан кейін бетті жаңартыңыз.',
    k_bonus: 'Бонус',
    k_purchase: 'Толықтыру',
    k_spend: 'Есептен шығару',
    k_hold: 'Резерв',
    k_capture: 'Резерв шығарылды',
    k_release: 'Резерв қайтарылды',
    k_refund: 'Қайтару',
    k_adjust: 'Түзету',
    k_expire: 'Мерзімі өтті',
    a_block_open: 'блокты ашу',
    a_block_brief: 'блок бойынша анықтама',
    a_geolog_q: 'геологқа сұрақ',
    tooMany: 'Екі кілттен артық емес. Ескісін қайтарып алыңыз.',
  },
  en: {
    orders: 'My briefs',
    noOrders:
      'No briefs yet. You can order one in the plugin: the «Block brief» button.',
    st_ready: 'ready — open',
    st_building: 'being built',
    st_closed: 'not built, credits returned',
    st_closed_free: 'not built, no credits were charged',
    st_pay: 'block data has been updated — payment needed, please order again',
    freeRep: 'repeat, free',
    title: 'Credits and plugin key',
    balance: 'Balance',
    held: 'on hold',
    bonusOnly:
      '{n} of them are bonus credits — for block openings and geologist questions only',
    credits: 'credits',
    buy: 'Top up',
    buyBtn: 'Buy',
    plans: 'Plans',
    perMonth: 'per month',
    priceMonth: '/ month',
    priceYear: '/ year, credits monthly',
    topups: 'Top up credits',
    topupHint: 'Top-up packs work only with an active plan. Valid {d} days.',
    burnSoon: 'Use by {at}: {n}',
    renew: 'Renew',
    planOn: 'Plan: {n} per month, paid until {at}',
    planBurn: 'Plan credits are valid until the end of the paid month.',
    needsPlan: 'Choose a plan first.',
    noPrice: 'price soon',
    payOff:
      'Card payment is coming soon. For now, pay by invoice: write to us.',
    journal: 'History',
    empty: 'Nothing yet',
    keys: 'Plugin key',
    newKey: 'Issue a key',
    revoke: 'Revoke',
    keyOnce:
      'Copy the key now — we will not show it again. Paste it into the plugin settings.',
    paidOk: 'Payment received, credits added.',
    paidWait: 'Waiting for the payment confirmation — refresh in a minute.',
    k_bonus: 'Bonus',
    k_purchase: 'Top-up',
    k_spend: 'Charge',
    k_hold: 'Hold',
    k_capture: 'Hold charged',
    k_release: 'Hold released',
    k_refund: 'Refund',
    k_adjust: 'Adjustment',
    k_expire: 'Expired',
    a_block_open: 'block opened',
    a_block_brief: 'block brief',
    a_geolog_q: 'question to the geologist',
    tooMany: 'Two keys at most. Revoke an old one.',
  },
  zh: {
    orders: '我的简报',
    noOrders: '暂无简报。可在插件中点击「区块简报」订购。',
    st_ready: '已完成 — 打开',
    st_building: '生成中',
    st_closed: '未生成，积分已退回',
    st_closed_free: '未生成，未扣积分',
    st_pay: '区块数据已更新——需要付费，请重新下单',
    freeRep: '重复，免费',
    title: '积分与插件密钥',
    balance: '余额',
    held: '冻结',
    bonusOnly: '其中 {n} 为赠送积分——仅可用于打开区块和咨询地质师',
    credits: '积分',
    buy: '充值',
    buyBtn: '购买',
    plans: '套餐',
    perMonth: '每月',
    priceMonth: '/ 月',
    priceYear: '/ 年，积分按月发放',
    topups: '加购积分',
    topupHint: '加购包仅限有效套餐用户使用，有效期 {d} 天。',
    burnSoon: '{at} 前需使用：{n}',
    renew: '续订',
    planOn: '套餐：每月 {n}，已付至 {at}',
    planBurn: '套餐积分在已付月份结束前有效。',
    needsPlan: '请先选择套餐。',
    noPrice: '价格即将公布',
    payOff: '银行卡支付即将开通。目前可凭发票付款，请联系我们。',
    journal: '记录',
    empty: '暂无记录',
    keys: '插件密钥',
    newKey: '生成密钥',
    revoke: '撤销',
    keyOnce: '请立即复制密钥，之后将不再显示。将其粘贴到插件设置中。',
    paidOk: '已收到付款，积分已到账。',
    paidWait: '正在等待付款确认，请一分钟后刷新页面。',
    k_bonus: '奖励',
    k_purchase: '充值',
    k_spend: '扣除',
    k_hold: '冻结',
    k_capture: '冻结已扣除',
    k_release: '冻结已退回',
    k_refund: '退回',
    k_adjust: '调整',
    k_expire: '过期',
    a_block_open: '打开区块',
    a_block_brief: '区块简报',
    a_geolog_q: '咨询地质师',
    tooMany: '最多两个密钥，请先撤销旧密钥。',
  },
};

type Me = {
  balance: number;
  held: number;
  ledger: {
    id: number;
    at: string;
    kind: string;
    d_balance: number;
    action: string | null;
    ref: string | null;
    balance_after: number;
  }[];
  packs: {
    id: string;
    credits: number;
    price_kzt: number | null;
    kind: 'pack' | 'plan' | 'test';
    period: 'month' | 'year' | null;
    validDays: number | null;
  }[];
  plan: { pack: string; period: string; paidUntil: string } | null;
  burn: { n: number; at: string } | null;
  topupNeedsPlan: boolean;
  bonusLeft?: number;
  cardPayment: boolean;
  keys: { id: string; createdAt: string }[];
  orders: {
    id: string;
    blocks: string[];
    status: 'ready' | 'building' | 'closed' | 'needs_payment';
    createdAt: string;
    free: boolean;
  }[];
};

export default function CreditsPage() {
  const { locale } = useTranslation();
  const lang: Lang = (['ru', 'kz', 'en', 'zh'] as const).includes(
    locale as Lang
  )
    ? (locale as Lang)
    : 'ru';
  const t = T[lang];
  const router = useRouter();
  const params = useSearchParams();
  const { status: authStatus } = useSession();
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/billing/me');
    if (r.ok) setMe(await r.json());
  }, []);

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push(`/${locale}/auth/login`);
      return;
    }
    if (authStatus === 'authenticated') load();
  }, [authStatus, load, locale, router]);

  useEffect(() => {
    const paid = params.get('paid');
    if (!paid || !me) return;
    const hit = me.ledger.some((l) => l.kind === 'purchase' && l.ref === paid);
    setNote(hit ? t.paidOk : t.paidWait);
  }, [params, me, t]);

  async function buy(pack: string) {
    setBusy(true);
    try {
      const r = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pack, locale: lang }),
      });
      const b = await r.json();
      if (r.ok && b.redirectUrl) window.location.href = b.redirectUrl;
    } finally {
      setBusy(false);
    }
  }

  async function issueKey() {
    setBusy(true);
    try {
      const r = await fetch('/api/billing/keys', { method: 'POST' });
      const b = await r.json();
      if (r.ok) setNewKey(b.key);
      else if (b.error === 'too_many_keys') setNote(t.tooMany);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/billing/keys?id=${id}`, { method: 'DELETE' });
      await load();
    } finally {
      setBusy(false);
    }
  }

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(
      lang === 'kz'
        ? 'kk-KZ'
        : lang === 'zh'
          ? 'zh-CN'
          : lang === 'en'
            ? 'en-GB'
            : 'ru-RU'
    );
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(
      lang === 'kz'
        ? 'kk-KZ'
        : lang === 'zh'
          ? 'zh-CN'
          : lang === 'en'
            ? 'en-GB'
            : 'ru-RU'
    );

  return (
    <>
      <Navigation />
      <div className="min-h-screen bg-brand-surface pt-16 lg:pt-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <h1 className="text-2xl font-bold text-brand-ink">{t.title}</h1>
          {!me ? (
            <Loader2 className="w-6 h-6 animate-spin text-brand-muted" />
          ) : (
            <>
              {note && (
                <p className="text-sm text-brand-ink border border-brand-hair rounded-lg px-4 py-3">
                  {note}
                </p>
              )}

              <section className="flex items-baseline gap-3">
                <Coins className="w-6 h-6 text-brand-muted self-center" />
                <span className="text-4xl font-bold text-brand-ink tabular-nums">
                  {me.balance}
                </span>
                <span className="text-brand-muted">
                  {lang === 'ru' ? ruPl(me.balance) : t.credits}
                </span>
                {me.held > 0 && (
                  <span className="text-sm text-brand-muted">
                    · {me.held} {t.held}
                  </span>
                )}
              </section>
              {!!me.bonusLeft && (
                <p className="text-sm text-brand-muted -mt-5">
                  {t.bonusOnly.replace('{n}', String(me.bonusLeft))}
                </p>
              )}
              {(me.plan || me.burn) && (
                <section className="text-sm text-brand-muted -mt-5 space-y-1">
                  {me.plan && (
                    <p>
                      {t.planOn
                        .replace(
                          '{n}',
                          ((n) =>
                            n == null
                              ? ''
                              : `${n} ${lang === 'ru' ? ruPl(n) : t.credits}`)(
                            me.packs.find((x) => x.id === me.plan?.pack)
                              ?.credits
                          )
                        )
                        .replace('{at}', day(me.plan.paidUntil))}
                    </p>
                  )}
                  {me.burn && (
                    <p>
                      {t.burnSoon
                        .replace(
                          '{n}',
                          `${me.burn.n} ${lang === 'ru' ? ruPl(me.burn.n) : t.credits}`
                        )
                        .replace('{at}', day(me.burn.at))}
                    </p>
                  )}
                </section>
              )}

              <section>
                <h2 className="text-lg font-semibold text-brand-ink mb-3">
                  {t.buy}
                </h2>
                {!me.cardPayment && (
                  <p className="text-sm text-brand-muted mb-3">{t.payOff}</p>
                )}
                {me.packs.some((x) => x.kind === 'plan') && (
                  <>
                    <h3 className="text-sm font-semibold text-brand-ink mb-2">
                      {t.plans}
                    </h3>
                    <p className="text-sm text-brand-muted mb-3">
                      {t.planBurn}
                    </p>
                    <div className="grid sm:grid-cols-4 gap-3 mb-6">
                      {me.packs
                        .filter((x) => x.kind === 'plan')
                        .map((p) => (
                          <div
                            key={p.id}
                            className={`border rounded-lg p-4 ${me.plan?.pack === p.id ? 'border-brand-ink' : 'border-brand-hair'}`}
                          >
                            <div className="text-xl font-semibold text-brand-ink tabular-nums">
                              {p.credits}
                            </div>
                            <div className="text-sm text-brand-muted">
                              {lang === 'ru' ? ruPl(p.credits) : t.credits}{' '}
                              {t.perMonth}
                            </div>
                            <div className="text-sm text-brand-ink my-3">
                              {p.price_kzt
                                ? `${p.price_kzt.toLocaleString('ru-RU')} ₸ ${p.period === 'year' ? t.priceYear : t.priceMonth}`
                                : t.noPrice}
                            </div>
                            <button
                              disabled={busy || !p.price_kzt || !me.cardPayment}
                              onClick={() => buy(p.id)}
                              className="px-4 py-2 text-sm rounded-lg bg-brand-pill text-brand-pill-ink disabled:opacity-40"
                            >
                              {me.plan?.pack === p.id ? t.renew : t.buyBtn}
                            </button>
                          </div>
                        ))}
                    </div>
                    <h3 className="text-sm font-semibold text-brand-ink mb-2">
                      {t.topups}
                    </h3>
                    {me.topupNeedsPlan && (
                      <p className="text-sm text-brand-muted mb-3">
                        {t.topupHint.replace(
                          '{d}',
                          String(
                            me.packs.find((x) => x.kind === 'pack')
                              ?.validDays ?? 90
                          )
                        )}
                      </p>
                    )}
                  </>
                )}
                <div className="grid sm:grid-cols-3 gap-3">
                  {me.packs
                    .filter((x) => x.kind !== 'plan')
                    .map((p) => (
                      <div
                        key={p.id}
                        className="border border-brand-hair rounded-lg p-4"
                      >
                        <div className="text-xl font-semibold text-brand-ink tabular-nums">
                          {p.credits}{' '}
                          {lang === 'ru' ? ruPl(p.credits) : t.credits}
                        </div>
                        <div className="text-sm text-brand-muted mb-3">
                          {p.price_kzt
                            ? `${p.price_kzt.toLocaleString('ru-RU')} ₸`
                            : t.noPrice}
                        </div>
                        <button
                          disabled={
                            busy ||
                            !p.price_kzt ||
                            !me.cardPayment ||
                            (p.kind === 'pack' && me.topupNeedsPlan && !me.plan)
                          }
                          title={
                            p.kind === 'pack' && me.topupNeedsPlan && !me.plan
                              ? t.needsPlan
                              : undefined
                          }
                          onClick={() => buy(p.id)}
                          className="px-4 py-2 text-sm rounded-lg bg-brand-pill text-brand-pill-ink disabled:opacity-40"
                        >
                          {t.buyBtn}
                        </button>
                      </div>
                    ))}
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-brand-ink mb-3">
                  {t.orders}
                </h2>
                {me.orders.length === 0 ? (
                  <p className="text-sm text-brand-muted">{t.noOrders}</p>
                ) : (
                  <ul className="space-y-2">
                    {me.orders.map((o) => (
                      <li
                        key={o.id}
                        className="flex flex-wrap items-baseline gap-x-3 text-sm border-t border-brand-hair pt-2"
                      >
                        <span className="font-mono text-brand-ink">
                          {o.blocks.join(', ')}
                        </span>
                        <span className="text-brand-muted">
                          {fmt(o.createdAt)}
                        </span>
                        {o.free && (
                          <span className="text-brand-muted">
                            · {t.freeRep}
                          </span>
                        )}
                        <span className="ml-auto">
                          {o.status === 'ready' ? (
                            <a
                              className="underline text-brand-ink"
                              href={`/api/reports/open?order=${o.id}`}
                              target="_blank"
                              rel="noopener"
                            >
                              {t.st_ready}
                            </a>
                          ) : (
                            <span className="text-brand-muted">
                              {o.status === 'building'
                                ? t.st_building
                                : o.status === 'needs_payment'
                                  ? t.st_pay
                                  : o.free
                                    ? t.st_closed_free
                                    : t.st_closed}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h2 className="text-lg font-semibold text-brand-ink mb-3">
                  {t.keys}
                </h2>
                {newKey && (
                  <div className="border border-brand-hair rounded-lg p-4 mb-3">
                    <p className="text-sm text-brand-muted mb-2">{t.keyOnce}</p>
                    <div className="flex items-center gap-2">
                      <code className="text-sm break-all text-brand-ink">
                        {newKey}
                      </code>
                      <button
                        onClick={() => navigator.clipboard.writeText(newKey)}
                        aria-label="copy"
                      >
                        <Copy className="w-4 h-4 text-brand-muted" />
                      </button>
                    </div>
                  </div>
                )}
                <ul className="space-y-2 mb-3">
                  {me.keys.map((k) => (
                    <li key={k.id} className="flex items-center gap-3 text-sm">
                      <KeyRound className="w-4 h-4 text-brand-muted" />
                      <span className="text-brand-ink font-mono">{k.id}…</span>
                      <span className="text-brand-muted">
                        {fmt(k.createdAt)}
                      </span>
                      <button
                        disabled={busy}
                        onClick={() => revoke(k.id)}
                        className="ml-auto text-brand-muted underline"
                      >
                        {t.revoke}
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  disabled={busy}
                  onClick={issueKey}
                  className="px-4 py-2 text-sm rounded-lg border border-brand-hair text-brand-ink disabled:opacity-40"
                >
                  {t.newKey}
                </button>
              </section>

              <section>
                <h2 className="text-lg font-semibold text-brand-ink mb-3">
                  {t.journal}
                </h2>
                {me.ledger.length === 0 ? (
                  <p className="text-sm text-brand-muted">{t.empty}</p>
                ) : (
                  <table className="w-full text-sm">
                    <tbody>
                      {me.ledger.map((l) => (
                        <tr key={l.id} className="border-t border-brand-hair">
                          <td className="py-2 text-brand-muted whitespace-nowrap">
                            {fmt(l.at)}
                          </td>
                          <td className="py-2 text-brand-ink">
                            {t[`k_${l.kind}`] ?? l.kind}
                            {l.action
                              ? ` · ${t[`a_${l.action}`] ?? l.action}`
                              : ''}
                            {l.action === 'block_open' && l.ref
                              ? ` ${l.ref}`
                              : ''}
                          </td>
                          <td
                            className={`py-2 text-right tabular-nums ${l.d_balance > 0 ? 'text-brand-ink' : 'text-brand-muted'}`}
                          >
                            {l.d_balance > 0
                              ? `+${l.d_balance}`
                              : l.d_balance || ''}
                          </td>
                          <td className="py-2 text-right tabular-nums text-brand-muted">
                            {l.balance_after}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
