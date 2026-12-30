// Search matching with common abbreviations, so "gta vice city" finds
// "Grand Theft Auto: Vice City" and "cod" finds Call of Duty titles.

const ALIASES: Record<string, string[]> = {
  gta: ["grand", "theft", "auto"],
  cod: ["call", "of", "duty"],
  rdr: ["red", "dead", "redemption"],
  nfs: ["need", "for", "speed"],
  cs: ["counter", "strike"],
  csgo: ["counter", "strike"],
  cs2: ["counter", "strike"],
  pubg: ["playerunknown", "battlegrounds"],
  witcher3: ["witcher", "wild", "hunt"],
  skyrim: ["elder", "scrolls", "skyrim"],
  ff: ["final", "fantasy"],
  re: ["resident", "evil"],
  ac: ["assassin", "creed"],
  bf: ["battlefield"],
  gow: ["god", "of", "war"],
  tlou: ["last", "of", "us"],
  botw: ["breath", "of", "the", "wild"],
  totk: ["tears", "of", "the", "kingdom"],
};

export function expandSearchQuery(query: string): string[] {
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const expanded: string[] = [];
  for (const token of tokens) {
    const alias = ALIASES[token];
    if (alias) expanded.push(...alias);
    else expanded.push(token);
  }
  return expanded;
}

/** Extra index text for a title so abbreviations also match directly. */
export function searchAliasesForTitle(title: string): string {
  const lower = title.toLowerCase();
  const extra: string[] = [];
  for (const [abbr, words] of Object.entries(ALIASES)) {
    if (words.every((word) => lower.includes(word))) extra.push(abbr);
  }
  return extra.join(" ");
}

/**
 * Token-AND match: every query token (after alias expansion) must appear
 * in the index text. "gta vice city" -> grand+theft+auto+vice+city.
 */
export function matchesSearch(indexText: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = indexText.toLowerCase();
  if (haystack.includes(q)) return true;
  return expandSearchQuery(q).every((token) => haystack.includes(token));
}
