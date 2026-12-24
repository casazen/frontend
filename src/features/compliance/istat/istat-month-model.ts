import { isStayDate } from '@/lib/stay-dates';
import type { StatusTone } from '@/lib/status-dictionary';
import type { ComplianceArchiveEntry, CoverageRow } from '@/types';
import type { ComplianceSummaryItem } from '@/types/compliance.types';

/** The Ross1000 of the province of Como: the only regional system CasaZen prepares day by day. */
const DAILY_PROVINCE_ISTAT = '013';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export type IstatMonthState = 'proven' | 'toVerify' | 'missing' | 'open' | 'notApplicable' | 'noProof';

export interface IstatMonthRow {
  propertyId: string;
  propertyName: string;
  state: IstatMonthState;
  coverage: CoverageRow | null;
  proof: ComplianceArchiveEntry | null;
}

export const STATE_TONES: Record<IstatMonthState, StatusTone> = {
  proven: 'success',
  toVerify: 'warning',
  missing: 'danger',
  open: 'neutral',
  notApplicable: 'neutral',
  noProof: 'neutral',
};

export function readMonth(value: string | null): string | null {
  return value !== null && MONTH.test(value) && isStayDate(`${value}-01`) ? value : null;
}

interface IstatProperty {
  id: string;
  name: string;
  country?: string;
  comuneIstatCode?: string | null;
}

export const owesIstat = (property: IstatProperty) => property.country !== 'CH';

export const hasDailySend = (property: IstatProperty) => owesIstat(property) && Boolean(property.comuneIstatCode?.startsWith(DAILY_PROVINCE_ISTAT));

function stateOf(coverage: CoverageRow | null, proof: ComplianceArchiveEntry | null): IstatMonthState {
  if (!coverage) return proof ? 'proven' : 'noProof';
  switch (coverage.evidenceClass) {
    case 'OfficialProof':
      return 'proven';
    case 'NotApplicable':
      return 'notApplicable';
    case 'Missing':
      return coverage.reason === 'period_open' ? 'open' : 'missing';
    default:
      return coverage.reason === 'period_open' ? 'open' : 'toVerify';
  }
}

const covers = (entry: ComplianceArchiveEntry, propertyId: string) =>
  entry.propertyId === propertyId || Boolean(entry.coveredProperties?.some((property) => property.id === propertyId));

/** Without a report (the traffic light is off) only an archived file says something: its absence is never told as a missing send. */
export function monthRowsOf(
  properties: readonly IstatProperty[],
  coverage: readonly CoverageRow[] | null,
  proofs: readonly ComplianceArchiveEntry[],
  month: string,
): IstatMonthRow[] {
  return properties.filter(owesIstat).map((property) => {
    const row = coverage?.find((candidate) => candidate.kind === 'Istat' && candidate.propertyId === property.id && candidate.period === month) ?? null;
    const proof = proofs.find((entry) => entry.kind === 'IstatProof' && covers(entry, property.id)) ?? null;
    return { propertyId: property.id, propertyName: property.name, state: stateOf(row, proof), coverage: row, proof };
  });
}

export function pendingMonthsOf(items: readonly ComplianceSummaryItem[] | undefined): { month: string; count: number }[] {
  const months = new Map<string, number>();
  for (const item of items ?? []) {
    if (item.action !== 'UploadIstatProof' || item.light === 'Green' || item.automatic || !item.period || !readMonth(item.period)) continue;
    months.set(item.period, (months.get(item.period) ?? 0) + 1);
  }
  return [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }));
}
