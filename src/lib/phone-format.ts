const TWO_DIGIT_CODES = new Set([
  '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '53', '54', '55', '56', '57', '58',
  '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98',
]);

const GROUPS: Record<number, number[]> = { 10: [3, 3, 4], 9: [2, 3, 2, 2] };

/** An international number (`+46700000000`) in readable groups (`+46 70 000 00 00`). Anything else stays as it was written. */
export function formatPhone(phone: string): string {
  const compact = phone.replace(/[\s().-]/g, '');
  if (!/^\+\d{8,15}$/.test(compact)) return phone;
  const digits = compact.slice(1);
  const code = /^[17]/.test(digits) ? digits.slice(0, 1) : digits.slice(0, TWO_DIGIT_CODES.has(digits.slice(0, 2)) ? 2 : 3);
  const national = digits.slice(code.length);
  const groups = GROUPS[national.length];
  if (!groups) return `+${code} ${national.replace(/(\d{3})(?=\d{2})/g, '$1 ')}`;
  let at = 0;
  return [`+${code}`, ...groups.map((size) => national.slice(at, (at += size)))].join(' ');
}
