import { describe, expect, it } from 'vitest';
import type { DocumentComparison, VerificationCase } from '@/types/verification.types';
import { comparisonRows, readsAsEntered } from '../case-comparison-model';

const prefill = {
  firstName: 'Greta', lastName: 'Test', birthDate: '1988-03-04', documentType: 'Passaporto', documentNumber: 'TEST4821', expiryDate: '2030-01-01', nationality: 'SE',
} as VerificationCase['prefill'];
const read: DocumentComparison = { read: true, names: true, birthDate: false, documentNumber: null, nationality: true, expired: false };
const outcomes = (comparison: DocumentComparison | null, over: Partial<VerificationCase['prefill']> = {}) =>
  Object.fromEntries(comparisonRows({ prefill: { ...prefill, ...over }, comparison }, '2026-12-23', 'it').map((row) => [row.key, row.outcome]));

describe('comparisonRows', () => {
  it('says what matches, what differs and what was not read', () => {
    expect(outcomes(read)).toMatchObject({ name: 'same', birth: 'different', document: 'toCheck', nationality: 'same', expiry: 'valid' });
  });

  it('never calls equal what was not compared', () => {
    expect(Object.values(outcomes(null))).not.toContain('same');
    expect(outcomes({ ...read, read: false })).toMatchObject({ name: 'toCheck', nationality: 'toCheck' });
  });

  it('shows the values read on the document while they are kept', () => {
    const values = { firstName: 'Greta', lastName: 'Test', birthDate: '1988-04-03', documentNumber: 'TEST4821', nationality: null, expiryDate: '2030-01-01' };
    const rows = comparisonRows({ prefill, comparison: { ...read, values } }, '2026-12-23', 'it');
    const shown = Object.fromEntries(rows.map((row) => [row.key, row.readValue]));
    expect(shown).toMatchObject({ name: 'Greta Test', document: 'TEST4821' });
    expect(shown.birth).toContain('1988');
    expect(shown.nationality).toBeUndefined();
  });

  it('marks an expired document', () => {
    expect(outcomes({ ...read, expired: true }, { expiryDate: '2020-01-01' }).expiry).toBe('expired');
  });
});

describe('readsAsEntered', () => {
  it('needs a document that was read and no difference', () => {
    expect(readsAsEntered({ comparison: { ...read, birthDate: true } })).toBe(true);
    expect(readsAsEntered({ comparison: read })).toBe(false);
    expect(readsAsEntered({ comparison: { ...read, names: null, birthDate: null, nationality: null } })).toBe(false);
    expect(readsAsEntered({ comparison: null })).toBe(false);
  });
});
