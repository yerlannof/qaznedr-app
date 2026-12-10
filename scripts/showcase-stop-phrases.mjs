// Buyer-facing showcase cards carry only facts from the reports (rail «ANON_BUYER п.0», word of 14.11).
// The import refuses a card whose text (any language) carries an author's verdict that repels the buyer,
// a "state balance / state register" status (a register entry means somebody's licence), or our own
// remark. Rights text is checked separately: it may say "our map check" until the rights block leaves
// public cards. JS \b and \w are ASCII-only, so Cyrillic boundaries and word tails are spelled out.
const NB = '(?:^|[^а-яёәіңғүұқөһ])';
const W = '[а-яёәіңғүұқөһ]*';

export const STOP_PHRASES = [
  // author's verdicts (RU / KZ / EN / ZH)
  [
    'author verdict',
    new RegExp(
      `оценил${W}\\s+(?:\\S+\\s+){0,3}отрицательн|отрицательн${W}\\s+оценк`,
      'i'
    ),
  ],
  ['author verdict', /неперспектив|бесперспектив|малоперспектив|маловероятн/i],
  [
    'author verdict',
    /самостоятельного\s+(?:промышленного\s+)?значения|промышленного\s+интереса\s+не\s+представля|интереса\s+не\s+представля/i,
  ],
  ['author verdict', /теріс\s+бағала/i],
  [
    'author verdict',
    /assessed\s+(?:\S+\s+){0,3}negatively|unpromising|no\s+prospects/i,
  ],
  ['author verdict', /否定评价|无远景|不具远景|无前景/],
  // state balance / register status
  [
    'state register',
    new RegExp(
      `${NB}на\\s+балансе|государственн${W}\\s+(?:баланс|учёт|учет)|${NB}в\\s+(?:государственном\\s+)?уч[её]те`,
      'i'
    ),
  ],
  ['state register', /мемлекеттік\s+(?:баланс|есепте)/i],
  ['state register', /state\s+balance|state\s+register/i],
  ['state register', /平衡表|列入国家统计/],
  // off-balance class of a reserve summary reads as "not worth mining" (ПОРЯДОЧЕК #7161, QN-205)
  ['state register', /забалансов|баланстан\s+тыс|off-balance|表外/i],
  // our remarks
  [
    'our remark',
    /утверждение\s+не\s+найдено|бекітілгені\s+табылмады|no\s+approval\s+record|未找到批准记录/i,
  ],
  [
    'our remark',
    /наша\s+проверка|біздің\s+тексер|our\s+(?:map\s+)?check|我们的核查|我方核查/i,
  ],
  // "not in our materials" says what WE lack, not what the report says (ПОРЯДОЧЕК P0 v2); «в нашем архиве» of the source line stays
  [
    'our remark',
    /в\s+наших\s+материал|біздің\s+материалдар|in\s+our\s+materials|our\s+materials\s+(?:contain|do|have)|我们的资料中/i,
  ],
];

/** Every string of a value, with its path. */
function* strings(v, path) {
  if (typeof v === 'string') yield [path, v];
  else if (Array.isArray(v))
    for (let i = 0; i < v.length; i++) yield* strings(v[i], `${path}[${i}]`);
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v))
      yield* strings(x, path ? `${path}.${k}` : k);
}

/** Stop-phrase hits in a built showcase card; the rights block is skipped (see header). */
export function stopPhraseHits(showcase) {
  const hits = [];
  for (const [path, s] of strings(showcase, '')) {
    if (path.startsWith('rights') || /^images\[\d+\]\.url$/.test(path))
      continue;
    for (const [kind, rx] of STOP_PHRASES)
      if (rx.test(s)) hits.push(`${kind} at ${path}: «${s.slice(0, 80)}»`);
  }
  return hits;
}
