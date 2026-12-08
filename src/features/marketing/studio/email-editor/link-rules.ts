// The server keeps only https and mailto links in an e-mail: anything else would vanish at the send.
export function isAllowedLink(value: string): boolean {
  const trimmed = value.trim();
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(trimmed)) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' && url.hostname.length > 0;
  } catch {
    return false;
  }
}
