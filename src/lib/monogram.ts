const TONES = [
  'bg-primary-soft text-primary-text',
  'bg-info-soft text-info-foreground',
  'bg-success-soft text-success-foreground',
  'bg-warning-soft text-warning-foreground',
  'bg-muted text-foreground/80',
] as const;

export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '');
  return letters.join('').toLocaleUpperCase() || '?';
}

/** The same name has the same colour on every page and at every visit, so a company is recognised before its name is read. */
export function monogramTone(name: string): (typeof TONES)[number] {
  let hash = 0;
  for (const char of name.trim().toLocaleLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return TONES[hash % TONES.length];
}
