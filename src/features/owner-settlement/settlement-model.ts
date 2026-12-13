import {
  SETTLEMENT_CHANNELS,
  type ChannelCommission,
  type InvoiceSeriesPlacement,
  type ManagerPercentBase,
  type PercentCharge,
  type PropertySettlementSettings,
  type RevenueItem,
  type RevenueItemFrequency,
  type RevenueItemGuestBasis,
  type SettlementChannel,
  type SettlementDateReference,
  type SettlementDocumentTarget,
  type SettlementParty,
  type SettlementRule,
  type SettlementTaxTreatment,
} from '@/types';

export const OWNER_SETTLEMENT_PATH = '/app/account/owner-settlement';
export const SETTLEMENT_COMPANIES_PATH = '/app/account/settlement-companies';

export const NAME_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 200;
export const ACCOUNT_MAX_LENGTH = 100;
export const MAX_NUMBER_DIGITS = 9;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PERCENT = /^\d{1,3}([.,]\d{1,4})?$/;
const AMOUNT = /^\d{1,6}([.,]\d{1,2})?$/;

export type SettlementSection = 'rules' | 'revenueItems' | 'percentCharges' | 'channelCommissions';

interface DraftRow {
  key: string;
  id: string | null;
  validFrom: string;
  validTo: string;
}

export interface RuleDraft extends DraftRow {
  channels: SettlementChannel[];
  dateReference: SettlementDateReference;
  managerPercent: string;
  priority: string;
  minNights: string;
  maxNights: string;
  minimumFee: string;
  maximumFee: string;
  applyDocumentRouting: boolean;
  percentBase: ManagerPercentBase;
  deductChannelCommission: boolean;
  deductVat: boolean;
  stayVatPercent: string;
  commissionsBorneBy: SettlementParty;
  withholdingOnCommissions: SettlementTaxTreatment;
  cedolareSecca: boolean;
  splitFeesInReceipt: boolean;
  cleaningIn: SettlementDocumentTarget;
  extrasIn: SettlementDocumentTarget;
  touristTaxIn: SettlementDocumentTarget;
  commissionsIn: SettlementDocumentTarget;
  channelCommissionVatPercent: string;
}

export interface RevenueItemDraft extends DraftRow {
  name: string;
  amount: string;
  vatPercent: string;
  frequency: RevenueItemFrequency;
  guestBasis: RevenueItemGuestBasis;
  includeIn: SettlementParty;
  withholdingTreatment: SettlementTaxTreatment;
  includeInManagerPercent: boolean;
  channels: SettlementChannel[];
  dateReference: SettlementDateReference;
}

export interface PercentChargeDraft extends DraftRow {
  basis: NonNullable<PercentCharge['basis']>;
  description: string;
  percent: string;
  onStay: boolean;
  onCommissions: boolean;
  onCleaning: boolean;
  vatPercent: string;
  percentIncludesVat: boolean;
  amountPerBooking: string;
  account: string;
  channels: SettlementChannel[];
  dateReference: SettlementDateReference;
}

export interface ChannelCommissionDraft extends DraftRow {
  channel: SettlementChannel;
  percent: string;
}

export interface SettlementDraft {
  rules: RuleDraft[];
  revenueItems: RevenueItemDraft[];
  percentCharges: PercentChargeDraft[];
  channelCommissions: ChannelCommissionDraft[];
}

/** Field name → i18n key of the problem, for one row. */
export type RowErrors = Partial<Record<string, string>>;

export type DraftErrors = Record<SettlementSection, Record<string, RowErrors>>;

let lastKey = 0;
const nextKey = (): string => `row-${++lastKey}`;

const numberText = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value));

const allChannels = (): SettlementChannel[] => [...SETTLEMENT_CHANNELS];

export function draftOf(settings: PropertySettlementSettings): SettlementDraft {
  return {
    rules: settings.rules.map((rule) => ({
      ...rule,
      key: nextKey(),
      channels: [...rule.channels],
      validTo: rule.validTo ?? '',
      managerPercent: numberText(rule.managerPercent),
      priority: numberText(rule.priority ?? 0),
      minNights: numberText(rule.minNights),
      maxNights: numberText(rule.maxNights),
      minimumFee: numberText(rule.minimumFee),
      maximumFee: numberText(rule.maximumFee),
      applyDocumentRouting: rule.applyDocumentRouting ?? false,
      stayVatPercent: numberText(rule.stayVatPercent),
      channelCommissionVatPercent: numberText(rule.channelCommissionVatPercent),
    })),
    revenueItems: settings.revenueItems.map((item) => ({
      ...item,
      key: nextKey(),
      channels: [...item.channels],
      validTo: item.validTo ?? '',
      amount: numberText(item.amount),
      vatPercent: numberText(item.vatPercent),
    })),
    percentCharges: settings.percentCharges.map((charge) => ({
      ...charge,
      key: nextKey(),
      channels: [...charge.channels],
      validTo: charge.validTo ?? '',
      basis: charge.basis ?? 'PreviousTaxable',
      percent: numberText(charge.percent),
      vatPercent: numberText(charge.vatPercent),
      amountPerBooking: numberText(charge.amountPerBooking),
      account: charge.account ?? '',
    })),
    channelCommissions: settings.channelCommissions.map((commission) => ({
      ...commission,
      key: nextKey(),
      validTo: commission.validTo ?? '',
      percent: numberText(commission.percent),
    })),
  };
}

export function newRule(validFrom: string): RuleDraft {
  return {
    key: nextKey(),
    id: null,
    channels: allChannels(),
    validFrom,
    validTo: '',
    dateReference: 'Departure',
    managerPercent: '',
    priority: '0',
    minNights: '',
    maxNights: '',
    minimumFee: '',
    maximumFee: '',
    applyDocumentRouting: false,
    percentBase: 'StayOnly',
    deductChannelCommission: true,
    deductVat: false,
    stayVatPercent: '',
    commissionsBorneBy: 'PropertyManager',
    withholdingOnCommissions: 'Include',
    cedolareSecca: false,
    splitFeesInReceipt: true,
    cleaningIn: 'PropertyManager',
    extrasIn: 'PropertyManager',
    touristTaxIn: 'PropertyManager',
    commissionsIn: 'PropertyManager',
    channelCommissionVatPercent: '0',
  };
}

export function newRevenueItem(validFrom: string): RevenueItemDraft {
  return {
    key: nextKey(),
    id: null,
    name: '',
    amount: '',
    vatPercent: '0',
    frequency: 'PerStay',
    guestBasis: 'PerUnit',
    includeIn: 'PropertyManager',
    withholdingTreatment: 'Include',
    includeInManagerPercent: false,
    channels: allChannels(),
    dateReference: 'Departure',
    validFrom,
    validTo: '',
  };
}

export function newPercentCharge(validFrom: string): PercentChargeDraft {
  return {
    key: nextKey(),
    id: null,
    description: '',
    percent: '',
    basis: 'PreviousTaxable',
    onStay: true,
    onCommissions: true,
    onCleaning: false,
    vatPercent: '0',
    percentIncludesVat: false,
    amountPerBooking: '',
    account: '',
    channels: allChannels(),
    dateReference: 'Departure',
    validFrom,
    validTo: '',
  };
}

export function newChannelCommission(validFrom: string): ChannelCommissionDraft {
  return { key: nextKey(), id: null, channel: 'BookingCom', percent: '', validFrom, validTo: '' };
}

export function parsePercent(text: string): number | null {
  const trimmed = text.trim();
  if (!PERCENT.test(trimmed)) return null;
  const value = Number(trimmed.replace(',', '.'));
  return value <= 100 ? value : null;
}

export function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  return AMOUNT.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
}

/** A row whose period ended before today: the toggle «Nascondi configurazioni per periodi passati» hides it (it is still saved). */
export function isPast(row: { validTo: string }, today: string): boolean {
  return row.validTo !== '' && row.validTo < today;
}

function periodErrors(row: DraftRow, errors: RowErrors) {
  if (!DAY.test(row.validFrom)) errors.validFrom = 'ownerSettlement.errors.validFrom';
  else if (row.validTo !== '' && (!DAY.test(row.validTo) || row.validTo < row.validFrom)) errors.validTo = 'ownerSettlement.errors.validTo';
}

function channelErrors(channels: readonly SettlementChannel[], errors: RowErrors) {
  if (channels.length === 0) errors.channels = 'ownerSettlement.errors.channels';
}

function percentError(text: string, errors: RowErrors, field: string, optional = false) {
  if (optional && text.trim() === '') return;
  if (parsePercent(text) === null) errors[field] = 'ownerSettlement.errors.percent';
}

function ruleErrors(rule: RuleDraft): RowErrors {
  const errors: RowErrors = {};
  periodErrors(rule, errors);
  channelErrors(rule.channels, errors);
  if (!/^\d{1,3}$/.test(rule.priority.trim())) errors.priority = 'ownerSettlement.advanced.priorityError';
  for (const field of ['minNights', 'maxNights'] as const) {
    const value = rule[field].trim();
    if (value && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 36500)) errors[field] = 'ownerSettlement.advanced.nightsError';
  }
  if (rule.maxNights.trim() && Number(rule.minNights) > Number(rule.maxNights)) errors.maxNights = 'ownerSettlement.advanced.rangeError';
  for (const field of ['minimumFee', 'maximumFee'] as const) {
    if (rule[field].trim() && parseAmount(rule[field]) === null) errors[field] = 'ownerSettlement.errors.amount';
  }
  const minimum = parseAmount(rule.minimumFee);
  const maximum = parseAmount(rule.maximumFee);
  if (minimum !== null && maximum !== null && minimum > maximum) errors.maximumFee = 'ownerSettlement.advanced.rangeError';
  percentError(rule.managerPercent, errors, 'managerPercent');
  percentError(rule.channelCommissionVatPercent, errors, 'channelCommissionVatPercent');
  if (rule.deductVat && rule.stayVatPercent.trim() === '') errors.stayVatPercent = 'ownerSettlement.errors.stayVatRequired';
  else percentError(rule.stayVatPercent, errors, 'stayVatPercent', true);
  return errors;
}

function revenueItemErrors(item: RevenueItemDraft): RowErrors {
  const errors: RowErrors = {};
  periodErrors(item, errors);
  channelErrors(item.channels, errors);
  const name = item.name.trim();
  if (name === '') errors.name = 'ownerSettlement.errors.nameRequired';
  else if (name.length > NAME_MAX_LENGTH) errors.name = 'ownerSettlement.errors.nameTooLong';
  if (parseAmount(item.amount) === null) errors.amount = 'ownerSettlement.errors.amount';
  percentError(item.vatPercent, errors, 'vatPercent');
  return errors;
}

function percentChargeErrors(charge: PercentChargeDraft): RowErrors {
  const errors: RowErrors = {};
  periodErrors(charge, errors);
  channelErrors(charge.channels, errors);
  const description = charge.description.trim();
  if (description === '') errors.description = 'ownerSettlement.errors.descriptionRequired';
  else if (description.length > DESCRIPTION_MAX_LENGTH) errors.description = 'ownerSettlement.errors.descriptionTooLong';
  percentError(charge.percent, errors, 'percent');
  percentError(charge.vatPercent, errors, 'vatPercent');
  if (/[.,]\d{2}\d*[1-9]/.test(charge.vatPercent)) errors.vatPercent = 'ownerSettlement.advanced.vatError';
  const perBooking = charge.amountPerBooking.trim() === '' ? null : parseAmount(charge.amountPerBooking);
  if (charge.amountPerBooking.trim() !== '' && perBooking === null) errors.amountPerBooking = 'ownerSettlement.errors.amount';
  if (!charge.onStay && !charge.onCommissions && !charge.onCleaning && !(perBooking !== null && perBooking > 0)) errors.base = 'ownerSettlement.errors.chargeBase';
  if (charge.account.trim().length > ACCOUNT_MAX_LENGTH) errors.account = 'ownerSettlement.errors.accountTooLong';
  return errors;
}

function channelCommissionErrors(commission: ChannelCommissionDraft, duplicate: boolean): RowErrors {
  const errors: RowErrors = {};
  periodErrors(commission, errors);
  percentError(commission.percent, errors, 'percent');
  if (duplicate) errors.channel = 'ownerSettlement.errors.commissionDuplicate';
  return errors;
}

function keyed<T extends { key: string }>(rows: readonly T[], errorsOf: (row: T) => RowErrors): Record<string, RowErrors> {
  const out: Record<string, RowErrors> = {};
  for (const row of rows) {
    const errors = errorsOf(row);
    if (Object.keys(errors).length > 0) out[row.key] = errors;
  }
  return out;
}

export function validateDraft(draft: SettlementDraft): DraftErrors {
  const seen = new Map<string, number>();
  for (const commission of draft.channelCommissions) {
    const id = `${commission.channel}|${commission.validFrom}`;
    seen.set(id, (seen.get(id) ?? 0) + 1);
  }
  return {
    rules: keyed(draft.rules, ruleErrors),
    revenueItems: keyed(draft.revenueItems, revenueItemErrors),
    percentCharges: keyed(draft.percentCharges, percentChargeErrors),
    channelCommissions: keyed(draft.channelCommissions, (row) => channelCommissionErrors(row, (seen.get(`${row.channel}|${row.validFrom}`) ?? 0) > 1)),
  };
}

export function hasErrors(errors: DraftErrors): boolean {
  return Object.values(errors).some((section) => Object.keys(section).length > 0);
}

const orNull = (text: string): string | null => (text.trim() === '' ? null : text);

function withoutKey<T extends { key: string }>(row: T): Omit<T, 'key'> {
  const copy: Partial<T> = { ...row };
  delete copy.key;
  return copy as Omit<T, 'key'>;
}

/** The whole object the server saves: rows with an id are updated, rows without one created, the rows left out deleted. Call it only on a draft without errors. */
export function settingsOf(draft: SettlementDraft): PropertySettlementSettings {
  const percent = (text: string): number => parsePercent(text) ?? 0;
  const rules: SettlementRule[] = draft.rules.map((row) => withoutKey(row)).map((rule) => ({
    ...rule,
    validTo: orNull(rule.validTo),
    priority: Number(rule.priority),
    minNights: rule.minNights.trim() ? Number(rule.minNights) : null,
    maxNights: rule.maxNights.trim() ? Number(rule.maxNights) : null,
    minimumFee: parseAmount(rule.minimumFee),
    maximumFee: parseAmount(rule.maximumFee),
    managerPercent: percent(rule.managerPercent),
    stayVatPercent: rule.stayVatPercent.trim() === '' ? null : percent(rule.stayVatPercent),
    channelCommissionVatPercent: percent(rule.channelCommissionVatPercent),
  }));
  const revenueItems: RevenueItem[] = draft.revenueItems.map((row) => withoutKey(row)).map((item) => ({
    ...item,
    name: item.name.trim(),
    validTo: orNull(item.validTo),
    amount: parseAmount(item.amount) ?? 0,
    vatPercent: percent(item.vatPercent),
  }));
  const percentCharges: PercentCharge[] = draft.percentCharges.map((row) => withoutKey(row)).map((charge) => ({
    ...charge,
    description: charge.description.trim(),
    validTo: orNull(charge.validTo),
    percent: percent(charge.percent),
    vatPercent: percent(charge.vatPercent),
    amountPerBooking: charge.amountPerBooking.trim() === '' ? null : parseAmount(charge.amountPerBooking),
    account: orNull(charge.account.trim()),
  }));
  const channelCommissions: ChannelCommission[] = draft.channelCommissions.map((row) => withoutKey(row)).map((commission) => ({
    ...commission,
    validTo: orNull(commission.validTo),
    percent: percent(commission.percent),
  }));
  return { rules, revenueItems, percentCharges, channelCommissions };
}

export function moveRow<T>(rows: readonly T[], index: number, offset: -1 | 1): T[] {
  const target = index + offset;
  if (target < 0 || target >= rows.length) return [...rows];
  const next = [...rows];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

const YEAR = '{year}';

/** The number of an owner invoice as the company prints it, as the server formats it: `000007508`, `000000407/QI`, `PM2026/000007508`. */
export function invoiceNumberExample(series: string | null, digits: number, placement: InvoiceSeriesPlacement, number: number, year: number): string {
  const padded = String(number).padStart(Math.min(Math.max(digits, 0), MAX_NUMBER_DIGITS), '0');
  const shownSeries = (series && series.trim() !== '' ? series.trim() : YEAR).split(YEAR).join(String(year));
  if (placement === 'Hidden') return padded;
  return placement === 'Suffix' ? `${padded}/${shownSeries}` : `${shownSeries}/${padded}`;
}
