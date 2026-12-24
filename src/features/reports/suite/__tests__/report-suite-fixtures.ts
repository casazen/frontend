import type { ReportSuiteFrame } from '@/api/report-suite.api';
import type {
  ReportChannelsAnswer,
  ReportMeasures,
  ReportMoneyBucket,
  ReportNight,
  ReportOccupancyAnswer,
  ReportOverviewAnswer,
  ReportPropertyRow,
  ReportRevenueAnswer,
} from '@/api/report-suite-views.api';

const NAMES = ['Villa Ulivo', 'Limonaia', 'Casa Glicine', 'Darsena Due', 'Torretta', 'Baita Larice'];
const PROPERTIES = NAMES.map((name, index) => ({ id: `11111111-1111-4111-8111-00000000000${index}`, name, currency: 'EUR' }));
const LOFT = { id: '11111111-1111-4111-8111-000000000009', name: 'Loft Funivia', currency: 'CHF' };

export const frame: ReportSuiteFrame = {
  period: { from: '2026-01-01', to: '2026-12-31' },
  comparison: { from: '2025-01-01', to: '2025-12-31' },
  today: '2026-12-17',
  currency: 'EUR',
  currencies: ['EUR', 'CHF'],
  properties: PROPERTIES,
  otherCurrency: [LOFT],
  choices: [...PROPERTIES, LOFT],
};

const current: ReportMeasures = { revenue: 198072, soldNights: 1296, availableNights: 2190, occupancyRate: 0.592, adr: 152.83, revPar: 90.44, stays: 360, unpricedStays: 7 };
const previous: ReportMeasures = { revenue: 186860, soldNights: 1250, availableNights: 2190, occupancyRate: 0.571, adr: 149.49, revPar: 85.32, stays: 352, unpricedStays: 0 };

const pad = (value: number) => String(value).padStart(2, '0');
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const monthDays = (year: number, month: number) => ({ from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${lastDay(year, month)}` });

const REVENUE = [5800, 5900, 8700, 13400, 16800, 22900, 32000, 36100, 22100, 13600, 7500, 13272];
const REVENUE_BEFORE = [5400, 5300, 8500, 11800, 15900, 21300, 29400, 34700, 20000, 14100, 8060, 12400];
const ADR = [102, 105, 111, 130, 139, 163, 193, 208, 160, 133, 110, 144];
const ADR_BEFORE = [106, 99, 103, 134, 131, 155, 186, 204, 153, 137, 101, 138];

const buckets: ReportMoneyBucket[] = REVENUE.map((revenue, index) => ({
  ...monthDays(2026, index + 1),
  daysLeft: index === 11 ? 14 : 0,
  revenue,
  previousRevenue: REVENUE_BEFORE[index],
  adr: ADR[index],
  previousAdr: ADR_BEFORE[index],
}));

const TOTALS = [[54142, 49671, 0.61, 243, 148, 62, 4.9], [38801, 34035, 0.63, 169, 106, 64, 4.8], [31615, 29825, 0.62, 139, 87, 63, 4.8], [27650, 27108, 0.58, 130, 76, 59, 4.6], [23414, 22299, 0.59, 108, 64, 60, 4.7], [22450, 25225, 0.52, 119, 62, 52, null]] as const;
const rows: ReportPropertyRow[] = TOTALS.map(([revenue, before, occupancyRate, adr, revPar, stays, rating], index) => ({
  id: PROPERTIES[index].id, name: NAMES[index], revenue, previousRevenue: before, occupancyRate, adr, revPar, stays, rating,
}));

const channels = [
  { channel: 'Airbnb' as const, revenue: 81209, share: 0.41, previousShare: 0.43 },
  { channel: 'BookingCom' as const, revenue: 65364, share: 0.33, previousShare: 0.36 },
  { channel: 'Direct' as const, revenue: 37634, share: 0.19, previousShare: 0.14 },
  { channel: 'Other' as const, revenue: 13865, share: 0.07, previousShare: 0.07 },
];

export const overviewAnswer: ReportOverviewAnswer = {
  frame,
  overview: {
    current,
    previous,
    agencyShare: { amount: 31263, estimated: false },
    previousAgencyShare: 28947,
    booked: { from: '2027-01-01', to: '2027-03-31', revenue: 19950, previous: 19180, estimated: false },
    byMonth: true,
    buckets,
    channels,
    directGrowth: { points: 0.05, commissionSaved: 1585 },
    properties: rows,
    watch: {
      below: { id: PROPERTIES[5].id, name: 'Baita Larice', changePercent: -11, occupancyRate: 0.52, propertiesBelow: 1 },
      isolated: { month: '2027-01-01', nights: 20, longestGap: 2 },
      overdue: { amount: 735, bookings: 2, days: 30 },
    },
  },
};

export const revenueAnswer: ReportRevenueAnswer = {
  frame,
  revenue: {
    current,
    previous,
    averages: { stayValue: 550.2, stayNights: 3.6, leadDays: 31, leadStays: 68 },
    previousAverages: { stayValue: 524, stayNights: 3.5, leadDays: 29, leadStays: 50 },
    lost: { revenue: 20599, stays: 38 },
    previousLost: { revenue: 22636, stays: 44 },
    byMonth: true,
    buckets,
    properties: rows,
    booked: [9400, 6300, 4100, 7700, 5000, 8450].map((revenue, index) => ({
      ...monthDays(2027, index + 1), revenue, previous: [8100, 6000, 5000, 6900, 5600, 7300][index], estimated: index === 0,
    })),
    weekend: { soldNights: 443, availableNights: 624, occupancyRate: 0.71, adr: 190, pointValue: 1185 },
    weekdays: { soldNights: 853, availableNights: 1566, occupancyRate: 0.54, adr: 134, pointValue: 2104 },
    pickup: {
      from: '2026-12-11',
      to: '2026-12-17',
      estimated: true,
      rows: [
        { id: PROPERTIES[0].id, name: 'Villa Ulivo', newNights: 9, newRevenue: 2610, lostNights: 0, lostRevenue: 0, balance: 2610 },
        { id: PROPERTIES[1].id, name: 'Limonaia', newNights: 6, newRevenue: 930, lostNights: 3, lostRevenue: 465, balance: 465 },
        { id: PROPERTIES[4].id, name: 'Torretta', newNights: 4, newRevenue: 412, lostNights: 0, lostRevenue: 0, balance: 412 },
      ],
    },
  },
};

const NIGHTS: Record<string, ReportNight> = { s: 'Sold', f: 'Free', i: 'Isolated', c: 'Closed', h: 'Held' };
const MONTH = [
  'sssssfffffsssiissssfffsssiissss',
  'sssissssscccssssissssssfffsssff',
  'ssssssissssssfffssssssfffssssss'.padEnd(31, 's'),
  'sssiisssssiisssssfffssssccchsii',
  'sssssscccssssssiisssssscccsssii',
  'ssssssfffssssssisssiisssffffsss',
];

export const occupancyAnswer: ReportOccupancyAnswer = {
  frame,
  occupancy: {
    current: { soldNights: 1296, availableNights: 2190, occupancyRate: 0.592 },
    previous: { soldNights: 1250, availableNights: 2190, occupancyRate: 0.571 },
    nextMonth: {
      month: '2027-01-01', nights: 186, free: 51, isolated: 20, closed: 12, longestGap: 2,
      rows: MONTH.map((days, index) => ({ id: PROPERTIES[index].id, name: NAMES[index], nights: [...days.slice(0, 31)].map((day) => NIGHTS[day]) })),
    },
    fullest: { id: PROPERTIES[1].id, name: 'Limonaia', occupancyRate: 0.63 },
    emptiest: { id: PROPERTIES[5].id, name: 'Baita Larice', occupancyRate: 0.52 },
    byMonth: true,
    buckets: [0.31, 0.33, 0.42, 0.57, 0.65, 0.78, 0.88, 0.93, 0.76, 0.55, 0.38, 0.52].map((occupancyRate, index) => ({
      ...monthDays(2026, index + 1), daysLeft: index === 11 ? 14 : 0, occupancyRate,
      previousOccupancyRate: [0.24, 0.28, 0.46, 0.51, 0.62, 0.83, 0.87, 0.87, 0.82, 0.5, 0.3, 0.54][index],
    })),
    lengths: [{ from: 1, to: 2, stays: 97 }, { from: 3, to: 4, stays: 158 }, { from: 5, to: 7, stays: 79 }, { from: 8, to: null, stays: 26 }],
  },
};

export const channelsAnswer: ReportChannelsAnswer = {
  frame,
  channels: {
    current: { revenue: 198072, commission: 24808, net: 173264, directShare: 0.19, cancellationRate: 0.095, estimatedStays: 14, unknownStays: 2 },
    previous: { revenue: 186860, commission: 24085, net: 162775, directShare: 0.14, cancellationRate: 0.12, estimatedStays: 0, unknownStays: 0 },
    rows: [
      { channel: 'Airbnb', revenue: 81209, share: 0.41, commission: 12587, net: 68622, netPerNight: 129, cancellationRate: 0.06, stays: 148, estimatedStays: 0, unknownStays: 0 },
      { channel: 'BookingCom', revenue: 65364, share: 0.33, commission: 11112, net: 54252, netPerNight: 122, cancellationRate: 0.17, stays: 119, estimatedStays: 14, unknownStays: 0 },
      { channel: 'Direct', revenue: 37634, share: 0.19, commission: 0, net: 37634, netPerNight: 160, cancellationRate: 0.04, stays: 68, estimatedStays: 0, unknownStays: 0 },
      { channel: 'Other', revenue: 13865, share: 0.07, commission: 1109, net: 12756, netPerNight: 138, cancellationRate: 0.09, stays: 25, estimatedStays: 0, unknownStays: 2 },
    ],
    shares: channels,
    states: [
      { name: 'Booking.com', link: 'Calendar', status: 'Late', updatedAt: '2026-12-17T07:00:00Z', properties: 6, toCheck: 2 },
      { name: 'Airbnb', link: 'Calendar', status: 'Active', updatedAt: '2026-12-17T08:50:00Z', properties: 6, toCheck: 0 },
      { name: '', link: 'Site', status: 'Active', updatedAt: null, properties: 6, toCheck: 0 },
    ],
  },
};

const costRow = (source: string, kind: string, stayCount: number, gross: number, commission: number, costRate: number) => ({
  source, kind, stayCount, gross, grossCents: gross * 100, commission, commissionCents: commission * 100, net: gross - commission, netCents: (gross - commission) * 100,
  costRate, commissionMode: 'DeductedFromPayout', staysWithoutCommission: 0, mostExpensive: source === 'Booking.com',
});

export const channelCostsAnswer = {
  title: 'Costi dei canali',
  basis: 'stay',
  period: { from: '2026-01-01', to: '2026-12-31' },
  rows: [costRow('Airbnb', 'ChannelCommission', 148, 81209, 12587, 0.155)],
  total: costRow('Total', 'ChannelCommission', 148, 81209, 12587, 0.155),
  currency: 'EUR',
  currencies: ['EUR'],
};
