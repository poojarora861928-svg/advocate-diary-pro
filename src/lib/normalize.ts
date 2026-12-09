// Case-insensitive, punctuation/spacing tolerant comparison helpers.
export function normalizeKey(value: string | null | undefined): string {
  if (!value) return "";
  return value.toLowerCase().replace(/[.,'"`()\-_/\\]+/g, " ").replace(/\s+/g, " ").trim();
}

function pickCanonical(variants: string[]): string {
  return variants.slice().sort((a, b) => {
    const ap = (a.match(/[.A-Z]/g) || []).length;
    const bp = (b.match(/[.A-Z]/g) || []).length;
    return bp !== ap ? bp - ap : a.localeCompare(b);
  })[0];
}

export function dedupeByNormalized(values: (string | null | undefined)[]): string[] {
  const groups = new Map<string, string[]>();
  for (const v of values) {
    const raw = (v || "").trim();
    const key = normalizeKey(raw);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) || []), raw]);
  }
  return Array.from(groups.values()).map(pickCanonical).sort((a, b) => a.localeCompare(b));
}

export function equalsNormalized(a: string | null | undefined, b: string | null | undefined): boolean {
  return normalizeKey(a) === normalizeKey(b);
}
