/**
 * С4: meta description at most `max` characters, cut at a word boundary with
 * an ellipsis. Search engines show ~160; the source text itself is untouched.
 */
export function clampDescription(text: string, max = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const atWord = cut.replace(/[\s,;:—–-]+\S*$/, '');
  return `${(atWord.length > max / 2 ? atWord : cut).replace(/[\s,;:.—–-]+$/, '')}…`;
}
