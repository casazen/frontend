import type { PlatformDraftLine } from '@/api/platform-issuance.api';

export type LineValues = Record<keyof PlatformDraftLine, string>;

function inputValue(value: number) {
  return value.toLocaleString('en', { useGrouping: false, maximumFractionDigits: 8 });
}

export function fieldsFor(line: PlatformDraftLine): LineValues {
  return {
    ...line, quantity: inputValue(line.quantity), unitPrice: inputValue(line.unitPrice), vatRate: inputValue(line.vatRate),
  };
}

function amount(value: string) {
  const raw = value.trim().replace(',', '.');
  return /^\d{1,12}(?:\.\d{1,8})?$/.test(raw) ? Number(raw) : NaN;
}

export function draftValues(lines: LineValues[]) {
  const parsed = lines.map((row) => ({
    ...row, quantity: amount(row.quantity), unitPrice: amount(row.unitPrice), vatRate: amount(row.vatRate),
  }));
  const problems = parsed.map((line, i) => ({
    quantity: line.quantity > 0 ? undefined : 'admin.draft.invalidPositive',
    unitPrice: line.unitPrice > 0 ? undefined : 'admin.draft.invalidPositive',
    vatRate: line.vatRate <= 100 && /^\d+(?:[,.]\d{1,2})?$/.test(lines[i].vatRate.trim()) ? undefined : 'admin.draft.invalidRate',
  }));
  return {
    parsed, problems,
    invalid: problems.some((p) => p.quantity || p.unitPrice || p.vatRate),
    unreadable: parsed.some((row) => [row.quantity, row.unitPrice, row.vatRate].some(Number.isNaN)),
  };
}
