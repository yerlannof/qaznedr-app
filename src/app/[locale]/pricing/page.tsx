import type { Metadata } from 'next';
import Link from 'next/link';
import Navigation from '@/components/layouts/Navigation';
import Footer from '@/components/layouts/Footer';
import { loadCatalog } from '@/lib/billing/catalog';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { HREFLANG, toLocale, type Locale } from '@/lib/seo/site';

// Prices live in the database (credit_packs, credit_settings); re-read every 5 minutes.
export const revalidate = 300;

const T: Record<Locale, Record<string, string>> = {
  ru: {
    yearLine: 'за год {p} ₸ (−{d} %)',
    seoTitle: 'Плагин и справки по блокам — цены',
    seoDesc:
      'Кредиты: открыть блок в плагине, справка по блоку, вопрос цифровому геологу. Тарифы помесячно.',
    eyebrow: 'Плагин и справки',
    title: 'Что сказано в геологических отчётах — по блоку на карте',
    subtitle:
      'Плагин для браузера: выбираете блок на карте недр и видите, что о нём написано в советских и современных отчётах, с адресом страницы. Полная справка по блоку — HTML-страница с фрагментами сканов.',
    draft:
      'Черновик: цены ещё не утверждены и могут измениться. Покупка пока недоступна.',
    whatTitle: 'За что списываются кредиты',
    open: 'Открыть блок в плагине',
    openNote: 'Краткая сводка по блоку',
    brief: 'Справка по блоку',
    briefNote:
      'За каждый блок. Готова в течение рабочего дня, приходит в кабинет',
    geolog: 'Вопрос цифровому геологу',
    geologNote: 'Ответ по отчётам с адресом страницы. Скоро',
    repeat: 'Повторно тот же блок в течение {d} дней — бесплатно.',
    empty:
      'Если по блоку в отчётах ничего не нашлось — кредиты не списываются.',
    rights: 'Права на недра в справку не входят: их перемеряют в день сделки.',
    cr1: 'кредит',
    cr2: 'кредита',
    cr5: 'кредитов',
    plansTitle: 'Тарифы',
    plansNote:
      'Кредиты тарифа начисляются каждый месяц и действуют до конца оплаченного месяца.',
    perMonth: 'в месяц',
    month: '₸ в месяц',
    year: '₸ в год',
    yearEq: '≈ {p} ₸ в месяц',
    noPrice: 'цена уточняется',
    plansSoon: 'Тарифы появятся здесь.',
    topupsTitle: 'Докупить кредиты',
    topupsNote: 'Действуют {d} дней.',
    topupsPlan: 'Только к действующему тарифу.',
    bonus:
      'При регистрации — {n} {c} на открытие блоков и вопросы геологу. Действуют {d} дней.',
    bonusNoTtl:
      'При регистрации — {n} {c} на открытие блоков и вопросы геологу.',
    pay: 'Оплата картой онлайн.',
    paySoon: 'Оплата картой онлайн — скоро.',
    cta: 'Войти и получить ключ плагина',
  },
  kz: {
    yearLine: 'жылына {p} ₸ (−{d} %)',
    seoTitle: 'Плагин және блок бойынша анықтамалар — бағалар',
    seoDesc:
      'Кредиттер: плагинде блокты ашу, блок бойынша анықтама, цифрлық геологқа сұрақ. Айлық тарифтер.',
    eyebrow: 'Плагин және анықтамалар',
    title: 'Геологиялық есептерде не жазылған — картадағы блок бойынша',
    subtitle:
      'Браузерге арналған плагин: жер қойнауы картасында блокты таңдайсыз да, ол туралы кеңестік және қазіргі есептерде не жазылғанын бет адресімен көресіз. Блок бойынша толық анықтама — скан үзінділері бар HTML-бет.',
    draft:
      'Жоба: бағалар әлі бекітілмеген және өзгеруі мүмкін. Сатып алу әзірге қолжетімсіз.',
    whatTitle: 'Кредиттер не үшін есептен шығарылады',
    open: 'Плагинде блокты ашу',
    openNote: 'Блок бойынша қысқаша мәлімет',
    brief: 'Блок бойынша анықтама',
    briefNote: 'Әр блок үшін. Жұмыс күні ішінде дайын болып, кабинетке келеді',
    geolog: 'Цифрлық геологқа сұрақ',
    geologNote: 'Бет адресімен есептер бойынша жауап. Жақында',
    repeat: 'Сол блокты {d} күн ішінде қайта ашу — тегін.',
    empty:
      'Блок бойынша есептерде ештеңе табылмаса — кредит есептен шығарылмайды.',
    rights:
      'Жер қойнауына құқықтар анықтамаға кірмейді: олар мәміле күні қайта тексеріледі.',
    cr1: 'кредит',
    cr2: 'кредит',
    cr5: 'кредит',
    plansTitle: 'Тарифтер',
    plansNote:
      'Тариф кредиттері ай сайын есептеліп, төленген айдың соңына дейін жарамды.',
    perMonth: 'айына',
    month: '₸ айына',
    year: '₸ жылына',
    yearEq: '≈ айына {p} ₸',
    noPrice: 'баға нақтыланады',
    plansSoon: 'Тарифтер осы жерде пайда болады.',
    topupsTitle: 'Кредит сатып алу',
    topupsNote: '{d} күн жарамды.',
    topupsPlan: 'Тек қолданыстағы тарифке қосымша.',
    bonus:
      'Тіркелгенде — блок ашуға және геологқа сұраққа {n} {c}. {d} күн жарамды.',
    bonusNoTtl: 'Тіркелгенде — блок ашуға және геологқа сұраққа {n} {c}.',
    pay: 'Картамен онлайн төлем.',
    paySoon: 'Картамен онлайн төлем — жақында.',
    cta: 'Кіру және плагин кілтін алу',
  },
  en: {
    yearLine: '{p} ₸ per year (−{d} %)',
    seoTitle: 'Plugin and block briefs — pricing',
    seoDesc:
      'Credits: open a block in the plugin, a block brief, a question to the digital geologist. Monthly plans.',
    eyebrow: 'Plugin and briefs',
    title: 'What the geological reports say — for a block on the map',
    subtitle:
      'A browser plugin: pick a block on the subsoil map and see what Soviet and modern reports say about it, with the page address. The full block brief is an HTML page with scan excerpts.',
    draft:
      'Draft: prices are not approved yet and may change. Purchase is not available yet.',
    whatTitle: 'What credits are spent on',
    open: 'Open a block in the plugin',
    openNote: 'Short summary of the block',
    brief: 'Block brief',
    briefNote:
      'Per block. Ready within a working day, delivered to your account',
    geolog: 'Question to the digital geologist',
    geologNote: 'Answer from the reports with the page address. Coming soon',
    repeat: 'The same block again within {d} days is free.',
    empty: 'If the reports have nothing on the block, no credits are charged.',
    rights:
      'Subsoil rights are not part of the brief: they are re-checked on the day of a deal.',
    cr1: 'credit',
    cr2: 'credits',
    cr5: 'credits',
    plansTitle: 'Plans',
    plansNote:
      'Plan credits arrive every month and last until the end of the paid month.',
    perMonth: 'per month',
    month: '₸ per month',
    year: '₸ per year',
    yearEq: '≈ {p} ₸ per month',
    noPrice: 'price to be set',
    plansSoon: 'Plans will appear here.',
    topupsTitle: 'Top up credits',
    topupsNote: 'Valid for {d} days.',
    topupsPlan: 'Only with an active plan.',
    bonus:
      'On sign-up: {n} {c} for opening blocks and questions to the geologist. Valid for {d} days.',
    bonusNoTtl:
      'On sign-up: {n} {c} for opening blocks and questions to the geologist.',
    pay: 'Card payment online.',
    paySoon: 'Card payment online — coming soon.',
    cta: 'Sign in and get a plugin key',
  },
  zh: {
    yearLine: '按年 {p} ₸（−{d} %）',
    seoTitle: '插件与区块简报 — 价格',
    seoDesc: '积分：在插件中打开区块、区块简报、向数字地质师提问。按月套餐。',
    eyebrow: '插件与简报',
    title: '地质报告怎么说 — 按地图上的区块查看',
    subtitle:
      '浏览器插件：在矿产地图上选择区块，即可看到苏联及现代报告中关于它的记载，并附页码。完整的区块简报是一份附扫描片段的 HTML 页面。',
    draft: '草稿：价格尚未确定，可能会调整。暂不可购买。',
    whatTitle: '积分用于',
    open: '在插件中打开区块',
    openNote: '区块简要概况',
    brief: '区块简报',
    briefNote: '按区块计费。一个工作日内完成，发送至账户',
    geolog: '向数字地质师提问',
    geologNote: '依据报告回答并附页码。即将推出',
    repeat: '{d} 天内再次打开同一区块免费。',
    empty: '如报告中没有该区块的内容，不扣积分。',
    rights: '简报不包含矿权信息：交易当天重新核实。',
    cr1: '积分',
    cr2: '积分',
    cr5: '积分',
    plansTitle: '套餐',
    plansNote: '套餐积分每月发放，有效期至已付月份结束。',
    perMonth: '每月',
    month: '₸ / 月',
    year: '₸ / 年',
    yearEq: '≈ {p} ₸ / 月',
    noPrice: '价格待定',
    plansSoon: '套餐将在此公布。',
    topupsTitle: '加购积分',
    topupsNote: '有效期 {d} 天。',
    topupsPlan: '仅限已有有效套餐时加购。',
    bonus: '注册赠送 {n} {c}，用于打开区块和向地质师提问。有效期 {d} 天。',
    bonusNoTtl: '注册赠送 {n} {c}，用于打开区块和向地质师提问。',
    pay: '支持在线银行卡支付。',
    paySoon: '在线银行卡支付即将开通。',
    cta: '登录并获取插件密钥',
  },
};

function credits(t: Record<string, string>, n: number, ru: boolean): string {
  const a = n % 10;
  const b = n % 100;
  const w = !ru
    ? n === 1
      ? t.cr1
      : t.cr5
    : a === 1 && b !== 11
      ? t.cr1
      : a >= 2 && a <= 4 && (b < 12 || b > 14)
        ? t.cr2
        : t.cr5;
  return `${n} ${w}`;
}

const money = (n: number) => n.toLocaleString('ru-RU');

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = T[locale];
  // Not indexed until prices are approved and sales open (separate «да» of Erlan).
  return buildPageMetadata({
    locale,
    path: '/pricing',
    title: t.seoTitle,
    description: t.seoDesc,
    noindex: true,
  });
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = toLocale((await params).locale);
  const t = T[locale];
  const c = await loadCatalog();
  const ru = locale === 'ru';

  const costRows: { name: string; note: string; n: number }[] = c.ready
    ? [
        { name: t.open, note: t.openNote, n: c.costs.blockOpen },
        { name: t.brief, note: t.briefNote, n: c.costs.brief },
        { name: t.geolog, note: t.geologNote, n: c.costs.geologQ },
      ].filter((r) => r.n > 0)
    : [];

  // One card per volume: the monthly price, and the year price on its own line (Erlan 18.12: year −20 %).
  const volumes = [...new Set(c.plans.map((p) => p.credits))];
  const planCard = (credits_: number) => {
    const m = c.plans.find(
      (p) => p.credits === credits_ && p.period === 'month'
    );
    const y = c.plans.find(
      (p) => p.credits === credits_ && p.period === 'year'
    );
    const off =
      m?.priceKzt && y?.priceKzt
        ? Math.round((1 - y.priceKzt / (m.priceKzt * 12)) * 100)
        : 0;
    return (
      <div key={credits_} className="border border-brand-hair rounded-lg p-5">
        <div className="font-serif text-3xl text-brand-ink tabular-nums">
          {credits_}
        </div>
        <div className="text-sm text-brand-muted">
          {credits(t, credits_, ru).replace(/^\d+\s*/, '')} {t.perMonth}
        </div>
        <div className="mt-4 text-base text-brand-ink tabular-nums">
          {m?.priceKzt
            ? `${money(m.priceKzt)} ${t.month}`
            : y?.priceKzt
              ? t.yearEq.replace('{p}', money(Math.round(y.priceKzt / 12)))
              : t.noPrice}
        </div>
        {y?.priceKzt ? (
          <div className="text-xs text-brand-muted tabular-nums">
            {off > 0
              ? t.yearLine
                  .replace('{p}', money(y.priceKzt))
                  .replace('{d}', String(off))
              : `${money(y.priceKzt)} ${t.year}`}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <>
      <Navigation />
      <div
        lang={HREFLANG[locale]}
        className="min-h-screen bg-brand-bg text-brand-ink pt-20 lg:pt-24"
      >
        <section className="brand-container max-w-[880px] pt-12 pb-12 lg:pt-16 lg:pb-16 border-b border-brand-line">
          <div className="inline-flex items-center gap-2 mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-accent" />
            <span className="text-xs font-semibold uppercase text-brand-muted">
              {t.eyebrow}
            </span>
          </div>
          <h1 className="font-serif font-light text-4xl lg:text-5xl tracking-tight text-brand-ink leading-[1.05]">
            {t.title}
          </h1>
          <p className="mt-6 text-lg text-brand-muted leading-relaxed">
            {t.subtitle}
          </p>
          {!c.approved && (
            <p
              role="note"
              className="mt-8 border border-brand-hair rounded-lg px-4 py-3 text-sm text-brand-ink"
            >
              {t.draft}
            </p>
          )}
        </section>

        {costRows.length > 0 && (
          <section className="brand-container max-w-[880px] py-12 lg:py-16 border-b border-brand-line">
            <h2 className="font-serif text-2xl text-brand-ink tracking-tight mb-6">
              {t.whatTitle}
            </h2>
            <div data-float-avoid className="divide-y divide-brand-line">
              {costRows.map((r) => (
                <div
                  key={r.name}
                  className="py-4 flex items-baseline justify-between gap-6"
                >
                  <div>
                    <div className="text-base text-brand-ink">{r.name}</div>
                    <div className="text-sm text-brand-muted">{r.note}</div>
                  </div>
                  <div className="text-base text-brand-ink tabular-nums whitespace-nowrap">
                    {credits(t, r.n, ru)}
                  </div>
                </div>
              ))}
            </div>
            <ul className="mt-6 space-y-1 text-sm text-brand-muted">
              {c.repeatFreeDays > 0 && (
                <li>{t.repeat.replace('{d}', String(c.repeatFreeDays))}</li>
              )}
              {c.emptyFree && <li>{t.empty}</li>}
              <li>{t.rights}</li>
            </ul>
          </section>
        )}

        <section className="brand-container max-w-[880px] py-12 lg:py-16 border-b border-brand-line">
          <h2 className="font-serif text-2xl text-brand-ink tracking-tight mb-2">
            {t.plansTitle}
          </h2>
          {c.plans.length > 0 ? (
            <>
              <p className="text-sm text-brand-muted mb-6">{t.plansNote}</p>
              <div
                data-float-avoid
                className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3"
              >
                {volumes.map(planCard)}
              </div>
            </>
          ) : (
            <p className="text-sm text-brand-muted">{t.plansSoon}</p>
          )}

          {c.topups.length > 0 && (
            <>
              <h3 className="mt-10 text-base font-semibold text-brand-ink mb-2">
                {t.topupsTitle}
              </h3>
              <p className="text-sm text-brand-muted mb-4">
                {c.topupNeedsPlan ? `${t.topupsPlan} ` : ''}
                {t.topupsNote.replace(
                  '{d}',
                  String(c.topups[0].validDays ?? c.topupValidDays)
                )}
              </p>
              <div className="grid sm:grid-cols-3 gap-3">
                {c.topups.map((p) => (
                  <div
                    key={p.id}
                    className="border border-brand-hair rounded-lg p-4 flex items-baseline justify-between"
                  >
                    <span className="text-brand-ink tabular-nums">
                      {credits(t, p.credits, ru)}
                    </span>
                    <span className="text-sm text-brand-muted tabular-nums">
                      {p.priceKzt ? `${money(p.priceKzt)} ₸` : t.noPrice}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="brand-container max-w-[880px] py-12 lg:py-16">
          <ul className="space-y-2 text-base text-brand-muted mb-8">
            {c.signupBonus > 0 && (
              <li>
                {(c.bonusValidDays ? t.bonus : t.bonusNoTtl)
                  .replace('{n} {c}', credits(t, c.signupBonus, ru))
                  .replace('{d}', String(c.bonusValidDays ?? ''))}
              </li>
            )}
            <li>{c.cardPayment ? t.pay : t.paySoon}</li>
          </ul>
          <Link
            href={`/${locale}/account`}
            className="brand-button brand-focus"
          >
            {t.cta}
          </Link>
        </section>
      </div>
      <Footer />
    </>
  );
}
