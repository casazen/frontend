import { describe, expect, it } from 'vitest';
import type { ComplianceArchiveEntry, CoverageRow } from '@/types';
import type { ComplianceSummaryItem } from '@/types/compliance.types';
import { sectionCountsOf } from '../../lib/section-counts';
import { hasDailySend, monthRowsOf, pendingMonthsOf, readMonth } from '../istat-month-model';

const MONTH = '2026-11';
const properties = [
  { id: 'p1', name: 'Casa Como', country: 'IT', comuneIstatCode: '013075' },
  { id: 'p2', name: 'Casa Roma', country: 'IT', comuneIstatCode: '058091' },
  { id: 'p3', name: 'Casa Lugano', country: 'CH', comuneIstatCode: null },
];

const coverage = (change: Partial<CoverageRow>): CoverageRow => ({
  kind: 'Istat', propertyId: 'p1', propertyName: 'Casa Como', bookingId: null, bookingCode: null, day: null, period: MONTH,
  evidenceClass: 'Missing', evidenceSource: null, proofAt: null, deadlineAt: null, action: null, reason: 'evidence_missing', handoffTopic: null, ...change,
});

const proof = { id: 'f1', kind: 'IstatProof', propertyId: 'p2', propertyName: 'Casa Roma', day: '2026-11-01', period: MONTH } as ComplianceArchiveEntry;

const item = (change: Partial<ComplianceSummaryItem>): ComplianceSummaryItem => ({
  id: 'p1', label: 'Casa Como', action: 'UploadIstatProof', propertyId: 'p1', bookingId: null, period: MONTH, light: 'Red', ...change,
});

describe('the ISTAT month of the properties', () => {
  it('monthRowsOf_WithoutAReport_NeverSaysThatAProofIsMissing', () => {
    expect(monthRowsOf(properties, null, [proof], MONTH).map((row) => [row.propertyId, row.state])).toEqual([['p1', 'noProof'], ['p2', 'proven']]);
  });

  it.each([
    ['Missing', 'evidence_missing', 'missing'],
    ['Missing', 'period_open', 'open'],
    ['ExternalVerificationRequired', 'external_verification_required', 'toVerify'],
    ['OfficialProof', 'receipt_archived', 'proven'],
    ['NotApplicable', 'no_show', 'notApplicable'],
  ] as const)('monthRowsOf_%s_%s_Is_%s', (evidenceClass, reason, state) => {
    expect(monthRowsOf([properties[0]], [coverage({ evidenceClass, reason })], [], MONTH)[0].state).toBe(state);
  });

  it('monthRowsOf_ReportThatRefusesTheFile_WinsOverTheFile', () => {
    expect(monthRowsOf([properties[1]], [coverage({ propertyId: 'p2' })], [proof], MONTH)[0]).toMatchObject({ state: 'missing', proof });
  });

  it('pendingMonthsOf_CountsTheOpenMonthsOnly', () => {
    const items = [item({}), item({ propertyId: 'p2' }), item({ period: '2026-10', light: 'Yellow' }), item({ light: 'Green' }), item({ automatic: true }), item({ action: 'DeclareTouristTax' })];
    expect(pendingMonthsOf(items)).toEqual([{ month: '2026-10', count: 1 }, { month: MONTH, count: 2 }]);
    const none = { count: 0, items: [] };
    expect(sectionCountsOf({
      propertiesPending: none, guestCheckInsIncomplete: none, checkoutsDue: none, turnoversPending: none,
      alloggiatiFailures: { count: 1, items: [] }, alloggiatiManualRequired: { count: 2, items: [] }, manualSendsRequired: { count: 1, items: [] },
      periodItems: { count: items.length, items },
    })).toEqual({ alloggiatiToSend: 3, alloggiatiRejected: 1, istatToProve: 3, touristTaxToDeclare: 1 });
  });

  it('readMonth_RefusesWhatIsNotAMonth', () => {
    expect(readMonth('2026-11')).toBe('2026-11');
    expect(readMonth('2026-13')).toBeNull();
    expect(readMonth(null)).toBeNull();
  });

  it('hasDailySend_OnlyInTheProvinceOfComo', () => {
    expect(properties.filter(hasDailySend).map((property) => property.id)).toEqual(['p1']);
  });
});
