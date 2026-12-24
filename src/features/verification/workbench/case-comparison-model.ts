import type { VerificationCase } from '@/types/verification.types';
import { isExpired, showShortDate } from './workbench-model';

export type ComparisonRead = 'same' | 'different' | 'notRead' | 'notExpired' | 'expired';
export type ComparisonOutcome = 'same' | 'different' | 'valid' | 'expired' | 'toCheck';

export interface ComparisonRow {
  key: 'name' | 'birth' | 'document' | 'expiry' | 'nationality' | 'issued';
  read: ComparisonRead;
  /** The value read on the document, when it is still kept. */
  readValue?: string;
  entered: string;
  outcome: ComparisonOutcome;
}

export function comparisonRows({ prefill, comparison }: Pick<VerificationCase, 'prefill' | 'comparison'>, today: string, language: string): ComparisonRow[] {
  const join = (...values: (string | null | undefined)[]) => values.map((value) => value?.trim()).filter(Boolean).join(' ');
  const compared = (key: ComparisonRow['key'], entered: string, equal: boolean | null | undefined): ComparisonRow => {
    if (!comparison?.read || equal === null || equal === undefined) return { key, read: 'notRead', entered, outcome: 'toCheck' };
    return { key, read: equal ? 'same' : 'different', entered, outcome: equal ? 'same' : 'different' };
  };

  const values = comparison?.values;
  const readValues: Partial<Record<ComparisonRow['key'], string>> = values
    ? {
        name: join(values.firstName, values.lastName),
        birth: showShortDate(values.birthDate, language),
        document: join(values.documentNumber),
        expiry: showShortDate(values.expiryDate, language),
        nationality: join(values.nationality),
      }
    : {};
  const rows = [
    compared('name', join(prefill.firstName, prefill.lastName), comparison?.names),
    compared('birth', showShortDate(prefill.birthDate, language), comparison?.birthDate),
    compared('document', join(prefill.documentType, prefill.documentNumber), comparison?.documentNumber),
    expiryRow(prefill.expiryDate, comparison?.read ? comparison.expired : null, today, language),
    compared('nationality', join(prefill.nationality), comparison?.nationality),
    compared('issued', [prefill.issuePlace, prefill.issuingCountry].filter(Boolean).join(', '), null),
  ];
  return rows
    .map((row) => (readValues[row.key] ? { ...row, readValue: readValues[row.key] } : row))
    .filter((row) => row.entered !== '' || row.read !== 'notRead' || row.readValue);
}

function expiryRow(expiryDate: string | null | undefined, expired: boolean | null | undefined, today: string, language: string): ComparisonRow {
  const entered = showShortDate(expiryDate, language);
  const read: ComparisonRead = expired === true ? 'expired' : expired === false ? 'notExpired' : 'notRead';
  if (expired === true || isExpired({ expiryDate }, today)) return { key: 'expiry', read, entered, outcome: 'expired' };
  return { key: 'expiry', read, entered, outcome: expired === false || entered ? 'valid' : 'toCheck' };
}

export function readsAsEntered({ comparison }: Pick<VerificationCase, 'comparison'>): boolean {
  if (!comparison?.read) return false;
  const compared = [comparison.names, comparison.birthDate, comparison.documentNumber, comparison.nationality].filter((equal) => typeof equal === 'boolean');
  return compared.length > 0 && compared.every(Boolean);
}
