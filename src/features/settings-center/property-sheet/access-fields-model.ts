/** The same rule the API uses for `public_looks_like_code`: 4 to 8 digits, or letters and digits with no space. */
export function findCodeCandidate(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/\b(?=[A-Za-z]*\d)[A-Za-z0-9]{4,8}\b/);
  return match ? match[0] : null;
}

export function keyFromLabel(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}
