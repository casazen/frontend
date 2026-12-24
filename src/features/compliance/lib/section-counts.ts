import type { ComplianceSummaryItem, ComplianceSummaryResult, ComplianceSummarySection } from '@/types/compliance.types';

export interface ComplianceSectionCounts {
  alloggiatiToSend: number;
  alloggiatiRejected: number;
  istatToProve: number;
  touristTaxToDeclare: number;
}

const countOf = (section: ComplianceSummarySection | undefined) => (typeof section?.count === 'number' ? section.count : 0);

const isOpen = (item: ComplianceSummaryItem) => item.light !== 'Green' && !item.automatic;

export function sectionCountsOf(summary: ComplianceSummaryResult): ComplianceSectionCounts {
  const months = (summary.periodItems?.items ?? []).filter(isOpen);
  return {
    alloggiatiToSend: countOf(summary.alloggiatiManualRequired) + countOf(summary.manualSendsRequired),
    alloggiatiRejected: countOf(summary.alloggiatiFailures),
    istatToProve: months.filter((item) => item.action === 'UploadIstatProof').length,
    touristTaxToDeclare: months.filter((item) => item.action === 'DeclareTouristTax').length,
  };
}
