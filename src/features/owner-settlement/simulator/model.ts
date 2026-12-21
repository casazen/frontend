import { isStayDate, nightsBetween } from '@/lib/stay-dates';
import { SETTLEMENT_CHANNELS, type SettlementChannel, type SettlementDateReference } from '@/types/owner-settlement.types';

export type Currency = 'EUR' | 'CHF';
export type Cleaning = 'net' | 'owner' | 'supplier';
export type ChargeBasis = 'gross' | 'residual' | 'sequential';
export type DocumentParty = 'owner' | 'manager' | 'omitted';
export interface DocumentOptions {
  cleaning: DocumentParty;
  extras: DocumentParty;
  touristTax: DocumentParty;
  commissions: DocumentParty;
  split: boolean;
  cedolare: boolean;
}
export interface BookingItem {
  id: string;
  name: string;
  amount: number;
  vat: number;
  perNight: boolean;
  perGuest: boolean;
  owner: boolean;
  inFee: boolean;
  inWithholding: boolean;
}
export interface Rule {
  id: string;
  channels: SettlementChannel[];
  start: string;
  end: string;
  reference: SettlementDateReference;
  pm: number;
  pmVat: number;
  ota: number;
  otaVat: number;
  otaGross: number | null;
  withCleaning: boolean;
  excludeItem: boolean;
  deduct: boolean;
  cleaning: Cleaning;
  monthly: boolean;
  basis: ChargeBasis;
  stayVat: number;
  documents: DocumentOptions;
  portalBearer: 'owner' | 'manager';
  withholdAfterFee: boolean;
  items: BookingItem[];
}
export interface SampleStay {
  id: string;
  channel: SettlementChannel;
  booked: string;
  arrival: string;
  departure: string;
  stay: number;
  cleaning: number;
  extras: number;
  touristTax: number;
  supplierInvoice: string;
  guests: number;
}
export interface Scenario {
  id: string;
  name: string;
  country: 'IT' | 'CH';
  currency: Currency;
  month: string;
  rules: Rule[];
  stays: SampleStay[];
  fixed: number;
  fixedVat: number;
  fixedName: string;
  fixedStart: string;
  fixedEnd: string;
  extrasOwner: boolean;
  withholding: number;
  note?: string;
}
export const channels = SETTLEMENT_CHANNELS;
const centFormat = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: 'halfEven',
} as Intl.NumberFormatOptions);
const round = (n: number) => Number(centFormat.format(Number(n.toPrecision(14))));
const validNumber = (n: number, max: number) => Number.isFinite(n) && n >= 0 && n <= max;
const amountsValid = (ns: number[]) => ns.every((n) => validNumber(n, 1000000));
const ratesValid = (ns: number[]) => ns.every((n) => validNumber(n, 100));
const inRange = (day: string, from: string, to: string) => day >= from && (!to || day <= to);

export function emptyRule(id: string): Rule {
  return {
    id,
    channels: [...channels],
    start: '2026-01-01',
    end: '',
    reference: 'Departure',
    pm: 20,
    pmVat: 22,
    ota: 15,
    otaVat: 22,
    otaGross: null,
    excludeItem: true,
    withCleaning: true,
    deduct: true,
    cleaning: 'net',
    monthly: false,
    basis: 'residual',
    stayVat: 0,
    portalBearer: 'manager',
    withholdAfterFee: false,
    items: [],
    documents: { cleaning: 'manager', extras: 'manager', touristTax: 'manager', commissions: 'manager', split: true, cedolare: false },
  };
}
export function sampleStay(id: string, month: string): SampleStay {
  return {
    id,
    channel: 'BookingCom',
    booked: month + '-01',
    arrival: month + '-04',
    departure: month + '-08',
    stay: 500,
    cleaning: 80,
    extras: 0,
    touristTax: 0,
    supplierInvoice: '',
    guests: 1,
  };
}
export function demoScenario(country: 'IT' | 'CH', name: string, fixedName: string): Scenario {
  const ch = country === 'CH';
  const base = emptyRule('R01');
  const standard: Rule = ch ? { ...base, monthly: true, pm: 20, pmVat: 8.1, ota: 16, otaVat: 8.1, withCleaning: false } : base;
  return {
    id: country,
    name,
    country,
    currency: ch ? 'CHF' : 'EUR',
    month: '2026-10',
    fixed: 0,
    fixedVat: 0,
    fixedName,
    fixedStart: '2026-01-01',
    fixedEnd: '',
    extrasOwner: true,
    withholding: 0,
    rules: [standard],
    stays: [sampleStay('S01', '2026-10')],
  };
}
export function demoTemplates(label: (key: string) => string): Scenario[] {
  const it = demoScenario('IT', label('italianHome'), label('fixedService'));
  const ch = demoScenario('CH', label('swissHome'), label('fixedService'));
  const direct: SettlementChannel[] = ['Pms', 'BookingEngine'];
  const portals = channels.filter((ch) => !direct.includes(ch));
  const split = (scenario: Scenario, directRate: number): Scenario => {
    const rule = scenario.rules[0];
    return {
      ...scenario,
      rules: [
        { ...rule, channels: portals },
        { ...rule, id: 'R02', channels: direct, ota: directRate, otaVat: 0, withCleaning: false },
      ],
    };
  };
  const italian = split(it, 0);
  const swiss = split(ch, 8);
  const owner: Scenario = {
    ...italian,
    id: 'IT-O',
    name: label('ownerHome'),
    rules: italian.rules.map((rule) => ({ ...rule, cleaning: 'owner', documents: { ...rule.documents, cleaning: 'owner' } })),
  };
  const supplier: Scenario = {
    ...italian,
    id: 'IT-F',
    name: label('supplierHome'),
    rules: italian.rules.map((rule) => ({ ...rule, cleaning: 'supplier', withCleaning: false, documents: { ...rule.documents, cleaning: 'owner' } })),
    stays: [{ ...it.stays[0], supplierInvoice: 'DEMO-01' }],
  };
  const medium: Scenario = {
    ...italian,
    id: 'IT-M',
    name: label('mediumHome'),
    rules: [
      { ...it.rules[0], end: '2026-09-30' },
      { ...it.rules[0], id: 'R02', channels: ['Pms'], start: '2026-10-01', end: '2026-12-31', pm: 0, ota: 0 },
      { ...it.rules[0], id: 'R03', start: '2027-01-01' },
    ],
    stays: [{ ...it.stays[0], channel: 'Pms', arrival: '2026-09-04', booked: '2026-09-01', cleaning: 0 }],
  };
  const directHome: Scenario = {
    ...swiss,
    id: 'CH-D',
    name: label('directHome'),
    rules: [
      swiss.rules[0],
      { ...swiss.rules[1], ota: swiss.rules[0].ota, otaVat: swiss.rules[0].otaVat, end: '2026-09-30' },
      { ...swiss.rules[1], id: 'R03', start: '2026-10-01' },
    ],
    stays: [{ ...ch.stays[0], channel: 'BookingEngine' }],
  };
  return [italian, owner, supplier, medium, swiss, directHome];
}
export interface BookingLine {
  stay: SampleStay;
  rule: Rule;
  gross: number;
  ota: number;
  retainedCleaning: number;
  retainedExtras: number;
  base: number;
  fee: number;
  feeTaxable: number;
  taxBase: number;
  items: { item: BookingItem; total: number; taxable: number }[];
}
export interface ChargeLine {
  rule: Rule;
  base: number;
  ota: number;
  otaTaxable: number;
  pm: number;
  pmTaxable: number;
}
export interface Result {
  errors: string[];
  lines: BookingLine[];
  charges: ChargeLine[];
  gross: number;
  ota: number;
  pm: number;
  cleaning: number;
  extras: number;
  fixed: number;
  tax: number;
  withheld: number;
  net: number;
}
function active(rule: Rule, stay: SampleStay) {
  const day = { Booking: stay.booked, Arrival: stay.arrival, Departure: stay.departure }[rule.reference];
  return rule.channels.includes(stay.channel) && inRange(day, rule.start, rule.end);
}
function portalRate(rule: Rule) {
  return (rule.otaGross ?? rule.ota * (1 + rule.otaVat / 100)) / 100;
}
export function simulate(s: Scenario): Result {
  const errors = new Set<string>();
  const r: Result = { errors: [], lines: [], charges: [], gross: 0, ota: 0, pm: 0, cleaning: 0, extras: 0, fixed: 0, tax: 0, withheld: 0, net: 0 };
  if (
    !isStayDate(s.month + '-01') ||
    !ratesValid([s.fixedVat, s.withholding]) ||
    !amountsValid([s.fixed]) ||
    !isStayDate(s.fixedStart) ||
    (s.fixedEnd && (!isStayDate(s.fixedEnd) || s.fixedEnd < s.fixedStart))
  )
    errors.add('invalid');
  for (const rule of s.rules) {
    if (
      !ratesValid([rule.pm, rule.pmVat, rule.ota, rule.otaVat, rule.stayVat, rule.otaGross ?? 0]) ||
      rule.items.some((item) => !item.name.trim() || !amountsValid([item.amount]) || !ratesValid([item.vat])) ||
      !rule.channels.length ||
      !isStayDate(rule.start) ||
      (rule.end && (!isStayDate(rule.end) || rule.end < rule.start))
    )
      errors.add('invalid');
  }
  const pools = new Map<string, { rule: Rule; base: number; portalBase: number }>();
  let taxBase = 0;
  for (const stay of s.stays) {
    if (
      ![stay.booked, stay.arrival, stay.departure].every(isStayDate) ||
      stay.booked > stay.arrival ||
      nightsBetween(stay.arrival, stay.departure) < 1 ||
      !Number.isInteger(stay.guests) ||
      stay.guests < 1 ||
      stay.guests > 1000 ||
      !amountsValid([stay.stay, stay.cleaning, stay.extras, stay.touristTax])
    ) {
      errors.add('invalid');
      continue;
    }
    if (!stay.departure.startsWith(s.month + '-')) continue;
    const matches = s.rules.filter((rule) => active(rule, stay));
    if (matches.length !== 1) {
      errors.add(matches.length ? 'overlap' : 'uncovered');
      continue;
    }
    const rule = matches[0];
    const factor = portalRate(rule);
    if (rule.cleaning === 'supplier' && stay.cleaning > 0 && !stay.supplierInvoice.trim()) errors.add('invoice');
    const otaBase = rule.monthly ? stay.stay : stay.stay + stay.cleaning;
    const ota = round(otaBase * factor);
    const cleanNet = round(stay.cleaning - (rule.monthly ? 0 : stay.cleaning * factor));
    const retainedCleaning = rule.cleaning === 'owner' ? 0 : cleanNet;
    const items = rule.items.map((item) => {
      const nights = item.perNight ? nightsBetween(stay.arrival, stay.departure) : 1;
      const total = round(item.amount * nights * (item.perGuest ? stay.guests : 1));
      return { item, total, taxable: round(total / (1 + item.vat / 100)) };
    });
    const sumItems = (include: (item: BookingItem) => boolean) => items.reduce((sum, v) => sum + (include(v.item) ? v.total : 0), 0);
    const retainedExtras = (s.extrasOwner ? 0 : stay.extras) + sumItems((item) => !item.owner);
    const ownerOta = !rule.monthly && (rule.deduct || rule.portalBearer === 'owner') ? ota : 0;
    const gross = round(stay.stay + stay.cleaning + stay.extras + sumItems(() => true));
    let base = stay.stay + (rule.withCleaning ? stay.cleaning : 0);
    let fee = 0,
      feeTaxable = 0;
    if (rule.monthly) {
      if (rule.basis === 'residual') base -= otaBase * factor;
      if (rule.basis === 'sequential') base -= (otaBase * factor) / (1 + rule.otaVat / 100);
      base = Math.max(0, (base + sumItems((item) => item.inFee)) / (1 + rule.stayVat / 100));
      const pool = pools.get(rule.id) ?? { rule, base: 0, portalBase: 0 };
      pool.base += base;
      pool.portalBase += otaBase;
      pools.set(rule.id, pool);
    } else {
      if (rule.deduct) base *= 1 - factor;
      // The separately allocated cleaning item is outside the management fee base.
      if (rule.withCleaning && rule.excludeItem) base -= rule.deduct ? cleanNet : stay.cleaning;
      base = round(Math.max(0, (base + sumItems((item) => item.inFee)) / (1 + rule.stayVat / 100)));
      fee = round(((base * rule.pm) / 100) * (1 + rule.pmVat / 100));
      feeTaxable = round(fee / (1 + rule.pmVat / 100));
    }
    const lineTaxBase = Math.max(
      0,
      round(
        stay.stay +
          (rule.cleaning === 'owner' ? stay.cleaning : 0) +
          (s.extrasOwner ? stay.extras : 0) +
          sumItems((item) => item.owner && item.inWithholding) -
          (rule.withholdAfterFee && !rule.monthly ? fee + ownerOta : 0),
      ),
    );
    taxBase += lineTaxBase;
    r.lines.push({ stay, rule, gross, ota: ownerOta, items, retainedCleaning, retainedExtras, base, fee, feeTaxable, taxBase: lineTaxBase });
    r.gross += gross;
    r.tax += stay.touristTax;
    r.pm += fee;
    r.ota += ownerOta;
    r.cleaning += retainedCleaning;
    r.extras += retainedExtras;
  }
  for (const { rule, base, portalBase } of pools.values()) {
    const ota = round(portalBase * portalRate(rule));
    const pmTaxable = round((base * rule.pm) / 100);
    const pm = round(pmTaxable + round((pmTaxable * rule.pmVat) / 100));
    r.charges.push({ rule, base: round(base), ota, otaTaxable: round(ota / (1 + rule.otaVat / 100)), pm, pmTaxable });
    r.ota += ota;
    r.pm += pm;
  }
  if (s.fixedStart.slice(0, 7) <= s.month && (!s.fixedEnd || s.fixedEnd.slice(0, 7) >= s.month)) r.fixed = round(s.fixed * (1 + s.fixedVat / 100));
  if (!r.lines.length && !r.fixed) errors.add('empty');
  r.withheld = round((taxBase * s.withholding) / 100);
  r.net = round(r.gross - r.ota - r.cleaning - r.extras - r.pm - r.fixed - r.withheld);
  r.errors = [...errors];
  return r;
}
