export function parseDomains(input: string): string[] | null {
  const entries = [...new Set(input.toLowerCase().split(/[\s,]+/).filter(Boolean))];
  const host = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  return entries.length <= 10 && entries.every(value =>
    value.length <= 253 && host.test(value) && !/\.(?:localhost|local)$/.test(value)
  ) ? entries : null;
}
