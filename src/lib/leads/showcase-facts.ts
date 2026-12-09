// С2 (09.12): the card facts as a «what is known» table. Rendering only
// splits a line at its first colon; it never reorders, merges or rewrites —
// the package keeps caveats next to their numbers by line order.

export interface FactRow {
  /** Category words before the first colon, without the colon; null = whole line. */
  label: string | null;
  value: string;
}

const LABEL_MAX = 80;

/**
 * "Вмещающие породы: граниты" → label + value. A colon after a sentence
 * («Запасов нет. Прогнозные…:», «Рядом — пункт…:») or a very long lead-in
 * keeps the line whole, so a category column never carries a sentence.
 */
export function splitFact(line: string): FactRow {
  const match = /^(.+?)[:：]\s*(\S[\s\S]*)$/.exec(line);
  if (!match) return { label: null, value: line };
  const label = match[1].trim();
  if (
    label.length > LABEL_MAX ||
    /[.。;；!?]\s|\s[—–]\s/.test(label) ||
    /[.。]$/.test(label)
  ) {
    return { label: null, value: line };
  }
  return { label, value: match[2] };
}

export function factRows(lines: string[]): FactRow[] {
  return lines.map(splitFact);
}
