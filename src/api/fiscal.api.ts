import axios from '@/lib/axios';
import { withJsonErrorBody } from '@/lib/file-download';
import { ApiClient } from './client';

export type StrFiscalRegime =
  | 'CedolareSecca21'
  | 'CedolareSecca26'
  | 'RegimeOrdinario'
  | 'RegimeForfettario'
  | 'IrpefOrdinaria';

export const STR_FISCAL_REGIMES: readonly StrFiscalRegime[] = [
  'CedolareSecca21',
  'CedolareSecca26',
  'IrpefOrdinaria',
  'RegimeOrdinario',
  'RegimeForfettario',
];

export type FiscalTaxNote =
  | 'irpef_ordinaria_not_computed'
  | 'short_stay_threshold_exceeded'
  | 'regime_not_assigned'
  | 'impresa_not_computed';

export interface FiscalPropertyRow {
  propertyId: string;
  name: string;
  recommendedRegime: StrFiscalRegime | null;
  assignedRegime: StrFiscalRegime | null;
  regimeConfirmed: boolean;
  isPrimaryForCedolare: boolean;
  shortStayInTaxYear: boolean;
  taxpayerIndex: number;
  cedolareRate: number | null;
  taxNote: FiscalTaxNote | null;
  /** Regimes the host can assign now (threshold and partita IVA rules of the backend). */
  availableRegimes: StrFiscalRegime[];
}

export interface FiscalTaxpayerSummary {
  index: number;
  fiscalCodeMasked: string | null;
  isOrgTaxProfile: boolean;
  shortStayApartmentCount: number;
  thresholdExceeded: boolean;
  reducedRatePropertyId: string | null;
}

export interface FiscalRegimeSnapshot {
  taxYear: number;
  strPropertyCount: number;
  requiresPartitaIva: boolean;
  hasPartitaIva: boolean;
  disclaimer: string;
  properties: FiscalPropertyRow[];
  maxShortStayApartmentsPerTaxpayer: number;
  thresholdSource: string;
  taxpayers: FiscalTaxpayerSummary[];
}

export interface FiscalTaxProfile {
  hasPartitaIva: boolean;
  partitaIvaNumber: string | null;
  fiscalCode: string | null;
  fiscalDataRetentionUntil: string | null;
}

export interface FiscalTaxProfileUpdate {
  hasPartitaIva?: boolean;
  partitaIvaNumber?: string;
  fiscalCode?: string;
}

export interface FiscalReportPeriod {
  from: string;
  to: string;
}

export interface FiscalReportRules {
  cedolareRate: number;
  cedolareReducedRate: number;
  cedolareSource: string;
  otaWithholdingRate: number;
  otaWithholdingSource: string;
  maxApartmentsPerTaxpayer: number;
  thresholdSource: string;
}

export type AnnualTaxNote = FiscalTaxNote | 'property_outside_italy';

export interface AnnualIncomeLine {
  propertyId: string;
  name: string;
  currency: string;
  regime: StrFiscalRegime | null;
  grossIncome: number;
  withholding: number;
  net: number;
  touristTax: number;
  rentalIncome: number;
  commissions: number | null;
  /** Cedolare secca only; null when the tax is not estimated (`taxNote` says why). */
  taxableIncome: number | null;
  taxRate: number | null;
  estimatedTax: number | null;
  taxNote: AnnualTaxNote | null;
  taxpayerIndex: number | null;
}

export interface AnnualIncomeTotals {
  currency: string;
  grossIncome: number;
  withholding: number;
  net: number;
  touristTax: number;
  rentalIncome: number;
  taxableIncome: number;
  estimatedTax: number;
  linesWithoutEstimate: number;
}

export interface AnnualTaxpayerTotals {
  index: number;
  fiscalCodeMasked: string | null;
  isOrgTaxProfile: boolean;
  thresholdExceeded: boolean;
  properties: number;
  rentalIncome: number;
  withholding: number;
  estimatedTax: number;
}

export interface AnnualIncomeReport {
  taxYear: number;
  packLabel: string;
  disclaimer: string;
  properties: AnnualIncomeLine[];
  // Francs are never added to euros: `totals` keeps the euro ones (the Italian return), `totalsByCurrency` has one per currency, euro first.
  totals: AnnualIncomeTotals;
  totalsByCurrency: AnnualIncomeTotals[];
  period: FiscalReportPeriod;
  orgName: string;
  generatedOn: string;
  taxpayers: AnnualTaxpayerTotals[];
  rules: FiscalReportRules;
}

export interface WithholdingReport {
  taxYear: number;
  packLabel: string;
  byOta: Array<{ source: string; gross: number; withholding: number; net: number; payoutCount: number }>;
  lines: Array<{
    paymentId: string;
    propertyId: string;
    source: string;
    paidAt: string;
    gross: number;
    withholding: number;
    net: number;
    propertyName: string;
    bookingCode: string;
    paidOn: string;
    withholdingSource: 'None' | 'AutoOta' | 'Manual';
  }>;
  period: FiscalReportPeriod;
  disclaimer: string;
  orgName: string;
  generatedOn: string;
  totals: { gross: number; withholding: number; net: number; payoutCount: number };
  rules: FiscalReportRules;
}

export interface TouristTaxReport {
  period: FiscalReportPeriod;
  disclaimer: string;
  orgName: string;
  generatedOn: string;
  rows: Array<{
    comune: string;
    year: number;
    month: number;
    stays: number;
    nights: number;
    guests: number;
    amount: number;
    staysWithoutAmount: number;
  }>;
  byComune: Array<{
    comune: string;
    stays: number;
    nights: number;
    guests: number;
    amount: number;
    staysWithoutAmount: number;
  }>;
  stays: Array<{
    bookingId: string;
    bookingCode: string;
    propertyId: string;
    propertyName: string;
    comune: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    guests: number;
    source: string;
    amount: number;
  }>;
  totals: { stays: number; nights: number; guests: number; amount: number; staysWithoutAmount: number };
}

export type FiscalReportKind = 'annual' | 'withholding' | 'touristTax';
export type FiscalExportFormat = 'csv' | 'pdf';

function reportPath(kind: FiscalReportKind, taxYear: number): string {
  switch (kind) {
    case 'annual':
      return `/fiscal/reports/annual/${taxYear}`;
    case 'withholding':
      return `/fiscal/reports/withholding/${taxYear}`;
    case 'touristTax':
      return '/fiscal/reports/tourist-tax';
  }
}

export const fiscalApi = {
  getRegime: (taxYear: number) =>
    ApiClient.get<FiscalRegimeSnapshot>('/fiscal/regime', { taxYear }),
  assignRegime: (propertyId: string, body: { taxYear: number; regime: StrFiscalRegime; isPrimaryForCedolare?: boolean }) =>
    ApiClient.put<FiscalPropertyRow>(`/fiscal/properties/${propertyId}/regime`, body),
  getTaxProfile: () => ApiClient.get<FiscalTaxProfile>('/fiscal/tax-profile'),
  putTaxProfile: (body: FiscalTaxProfileUpdate) => ApiClient.put<FiscalTaxProfile>('/fiscal/tax-profile', body),
  getAnnual: (taxYear: number, period: FiscalReportPeriod) =>
    ApiClient.get<AnnualIncomeReport>(reportPath('annual', taxYear), period),
  getWithholding: (taxYear: number, period: FiscalReportPeriod) =>
    ApiClient.get<WithholdingReport>(reportPath('withholding', taxYear), period),
  getTouristTax: (period: FiscalReportPeriod) =>
    ApiClient.get<TouristTaxReport>(reportPath('touristTax', 0), period),
  simulate: (taxYear: number, hypotheticalStrCount?: number) =>
    ApiClient.post<{ recommendedForCount: string; requiresPartitaIva: boolean; disclaimer: string }>(
      '/fiscal/simulate',
      { taxYear, hypotheticalStrCount },
    ),
  downloadReport: async (
    kind: FiscalReportKind,
    taxYear: number,
    period: FiscalReportPeriod,
    format: FiscalExportFormat,
  ): Promise<Blob> => {
    try {
      const res = await axios.get<Blob>(reportPath(kind, taxYear), {
        params: { ...period, format },
        responseType: 'blob',
      });
      return res.data;
    } catch (error) {
      throw await withJsonErrorBody(error);
    }
  },
};
