import type { TFunction } from 'i18next';
import type { PropertySettlementSettings } from '@/types';
import type { Sheet } from './simulator/documents';

const fieldGroups: Record<string, string> = {
  channels: 'channels',
  channel: 'channels',
  dateReference: 'dateReference',
  percentBase: 'percentBase',
  commissionsBorneBy: 'party',
  includeIn: 'party',
  withholdingOnCommissions: 'taxTreatment',
  withholdingTreatment: 'taxTreatment',
  cleaningIn: 'target',
  extrasIn: 'target',
  touristTaxIn: 'target',
  commissionsIn: 'target',
  frequency: 'frequency',
  guestBasis: 'guestBasis',
  basis: 'advanced',
};

const sections = ['rules', 'revenueItems', 'percentCharges', 'channelCommissions'] as const;
const advanced = new Set(['priority', 'minNights', 'maxNights', 'minimumFee', 'maximumFee', 'basis', 'applyDocumentRouting']);

// Use a field allowlist so identifiers and future internal fields never enter the exported agreement.
const fields = [
  'name',
  'description',
  'validFrom',
  'validTo',
  'channel',
  'channels',
  'dateReference',
  'priority',
  'minNights',
  'maxNights',
  'managerPercent',
  'minimumFee',
  'maximumFee',
  'percentBase',
  'deductChannelCommission',
  'deductVat',
  'stayVatPercent',
  'channelCommissionVatPercent',
  'commissionsBorneBy',
  'withholdingOnCommissions',
  'applyDocumentRouting',
  'cleaningIn',
  'extrasIn',
  'touristTaxIn',
  'commissionsIn',
  'cedolareSecca',
  'splitFeesInReceipt',
  'amount',
  'frequency',
  'guestBasis',
  'includeIn',
  'withholdingTreatment',
  'includeInManagerPercent',
  'basis',
  'percent',
  'onStay',
  'onCommissions',
  'onCleaning',
  'vatPercent',
  'percentIncludesVat',
  'amountPerBooking',
  'account',
];

export function policySheet(settings: PropertySettlementSettings, property: string, t: TFunction, locale: string): Sheet {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 4, useGrouping: false });
  function valueOf(key: string, v: unknown): string {
    if (Array.isArray(v)) return v.map((item) => valueOf(key, item)).join(', ');
    if (typeof v === 'boolean') return t(v ? 'settlementStudio.yes' : 'settlementStudio.no');
    if (typeof v === 'number') return format.format(v);
    return fieldGroups[key] ? t(`ownerSettlement.${fieldGroups[key]}.${String(v)}`) : String(v);
  }
  const rows: Sheet['rows'] = [];
  for (const section of sections) {
    settings[section].forEach((row, i) => {
      rows.push([t(`ownerSettlement.${section}.title`), String(i + 1)]);
      for (const key of fields) {
        const value: unknown = Reflect.get(row, key);
        if (value == null || value === '') continue;
        const field = key === 'applyDocumentRouting' ? 'routing' : key;
        rows.push([t(`ownerSettlement.${advanced.has(key) ? 'advanced' : 'fields'}.${field}`), valueOf(key, value)]);
      }
    });
  }
  return {
    title: t('ownerSettlement.preview.rules'),
    context: [property, t('ownerSettlement.preview.watermark'), t('ownerSettlement.rules.referenceNote')].join(' · '),
    rows,
  };
}
