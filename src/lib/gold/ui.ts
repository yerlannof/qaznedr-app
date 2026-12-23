// UI words of the gold showcase. Cards themselves are Russian (APPSALE export); the frame is translated.
// The Kazakh version waits for a native speaker (23.12): /kz keeps the Russian one.
const RU = {
  title: 'Золото — витрина объектов',
  lead: 'Советские паспорта и отчёты по золоту: регион, тип, главная цифра, права. Название, лист и точка — после покупки.',
  mapTitle: 'Карта квадратами ~100 км: число карточек в квадрате',
  mapNote:
    'Квадрат — ячейка сетки 1° × 1,4°, а не место объекта. Точки нет до покупки.',
  all: 'Все',
  level: 'Уровень',
  cards: (n: number) =>
    `${n} карточ${n % 10 === 1 && n % 100 !== 11 ? 'ка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'ки' : 'ек'}`,
  code: 'Код',
  region: 'Регион',
  type: 'Тип',
  main: 'Главная цифра',
  rights: 'Права',
  price: 'Цена',
  rightsAsOf: (d: string) => `права по e-qazyna на ${d}`,
  rightsStale: (d: string) => `права не перепроверялись после ${d}`,
  empty: 'В этом разделе сейчас нет объектов.',
  goldAreas: 'Смотреть участки с золотом',
  otherMetals: 'Другие металлы',
  noSquare: 'место уточняется — на карте нет',
  sold: (n: number) => `уже продана: ${n}`,
  clear: 'Сбросить фильтр',
  inSquare: 'Карточки в выбранном квадрате',
  open: 'Открыть',
  buy: 'Купить',
  exclusive: 'Хочу эксклюзив',
  buyHint:
    'Заявка → счёт ТОО «Qaznedr Holding» → после оплаты открываем полную карточку в вашем кабинете (обычно в течение рабочего дня). Онлайн-оплаты нет.',
  exclusiveHint:
    'Эксклюзив: карточку продаём одному покупателю, после сделки снимаем с витрины. Цену называем отдельно.',
  phone: 'Телефон или WhatsApp',
  message: 'Комментарий (необязательно)',
  send: 'Отправить заявку',
  sent: 'Заявка принята. Мы свяжемся с вами и пришлём счёт.',
  failed: 'Не получилось отправить. Попробуйте ещё раз или напишите нам.',
  paidTitle: 'Полная карточка',
  paidLocked:
    'Полная карточка (название, лист, координата каталога, запасы, источники, кроп скана) открывается после оплаты.',
  back: '← Вся витрина',
  preliminary: 'предварительно',
};
type Dict = typeof RU;
const EN: Dict = {
  title: 'Gold — object showcase',
  lead: 'Soviet passports and reports on gold: region, type, headline figure, rights. Name, map sheet and point come after purchase.',
  mapTitle: 'Map in ~100 km squares: number of cards per square',
  mapNote:
    'A square is a 1° × 1.4° grid cell, not the object location. No point before purchase.',
  all: 'All',
  level: 'Level',
  cards: (n: number) => `${n} card${n === 1 ? '' : 's'}`,
  code: 'Code',
  region: 'Region',
  type: 'Type',
  main: 'Headline figure',
  rights: 'Rights',
  price: 'Price',
  rightsAsOf: (d: string) => `rights per e-qazyna as of ${d}`,
  rightsStale: (d: string) => `rights not rechecked since ${d}`,
  empty: 'There are no objects in this section at the moment.',
  goldAreas: 'View gold areas',
  otherMetals: 'Other metals',
  noSquare: 'location being clarified — not on the map',
  sold: (n: number) => `already sold: ${n}`,
  clear: 'Clear filter',
  inSquare: 'Cards in the selected square',
  open: 'Open',
  buy: 'Buy',
  exclusive: 'I want exclusivity',
  buyHint:
    'Request → invoice from Qaznedr Holding LLP → after payment we open the full card in your account (usually within a business day). No online payment.',
  exclusiveHint:
    'Exclusive: the card is sold to one buyer and taken off the showcase after the deal. Price is quoted separately.',
  phone: 'Phone or WhatsApp',
  message: 'Comment (optional)',
  send: 'Send request',
  sent: 'Request received. We will contact you and send the invoice.',
  failed: 'Could not send. Try again or write to us.',
  paidTitle: 'Full card',
  paidLocked:
    'The full card (name, map sheet, catalogue coordinate, reserves, sources, scan crop) opens after payment.',
  back: '← Whole showcase',
  preliminary: 'preliminary',
};
const ZH: Dict = {
  title: '黄金项目展示',
  lead: '苏联时期的金矿档案与报告：地区、类型、主要数据、矿业权状况。名称、图幅和点位在购买后提供。',
  mapTitle: '约 100 公里方格图：每格卡片数量',
  mapNote: '方格是 1° × 1.4° 的网格单元，并非项目所在位置。购买前不提供点位。',
  all: '全部',
  level: '等级',
  cards: (n: number) => `${n} 张卡片`,
  code: '编号',
  region: '地区',
  type: '类型',
  main: '主要数据',
  rights: '矿业权',
  price: '价格',
  rightsAsOf: (d: string) => `矿业权状况依据 e-qazyna，截至 ${d}`,
  rightsStale: (d: string) => `矿业权状况自 ${d} 起未再核查`,
  empty: '本栏目目前没有项目。',
  goldAreas: '查看金矿区',
  otherMetals: '其他矿种',
  noSquare: '位置核实中，未在图上标出',
  sold: (n: number) => `已售：${n}`,
  clear: '清除筛选',
  inSquare: '所选方格内的卡片',
  open: '打开',
  buy: '购买',
  exclusive: '申请独家购买',
  buyHint:
    '提交申请 → Qaznedr Holding LLP 开具账单 → 付款后，我们在您的账户中开放完整卡片（通常在一个工作日内）。不支持在线付款。',
  exclusiveHint: '独家：卡片只售给一位买家，成交后从展示中撤下。价格另议。',
  phone: '电话或 WhatsApp',
  message: '留言（选填）',
  send: '提交申请',
  sent: '申请已收到。我们会与您联系并发送账单。',
  failed: '发送失败。请重试或直接联系我们。',
  paidTitle: '完整卡片',
  paidLocked:
    '完整卡片（名称、图幅、目录坐标、储量、资料来源、扫描件截图）在付款后开放。',
  back: '← 返回全部展示',
  preliminary: '初步数据',
};

export type GoldUi = Dict;
export function goldUi(locale: string): GoldUi {
  return locale === 'zh' ? ZH : locale === 'en' ? EN : RU;
}

/** 2026-11-28 → 28.11.2026 */
export function dmy(iso: string): string {
  const [y, m, d] = (iso || '').split('-');
  return y && m && d ? `${d}.${m}.${y}` : iso;
}

/** $2 000 */
export function usd(n: number): string {
  return `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`;
}
