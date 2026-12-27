/**
 * Normalizes a tag according to workspace rules:
 * 1. Strips leading `#` characters and collapses extra whitespace.
 * 2. If the tag has multiple words, converts to sentence case (Turkish locale):
 *    first character uppercase, all remaining characters lowercase.
 */
export function normalizeTagName(raw: string): string {
  const cleaned = raw.trim().replace(/^#+/, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (/\s/.test(cleaned)) {
    const lower = cleaned.toLocaleLowerCase("tr");
    return lower.charAt(0).toLocaleUpperCase("tr") + lower.slice(1);
  }
  return cleaned;
}

export function normalizeTagList(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const normalized = normalizeTagName(raw);
    if (!normalized) continue;
    const key = normalized.toLocaleLowerCase("tr");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}
