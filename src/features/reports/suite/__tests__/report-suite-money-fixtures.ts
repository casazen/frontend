import type { ReportSuiteFrame } from '@/api/report-suite.api';
import type {
  CollectionsAnswer, FilesAnswer, GuestsAnswer, MarginAmounts, MarginsAnswer, OperationsAnswer, OwnersAnswer, ReportEmailSettings,
} from '@/types/report-suite-money.types';

const properties = ['Villa Ulivo', 'Limonaia', 'Darsena Due', 'Torretta', 'Baita Larice', 'Casa Glicine'].map((name, index) => ({ id: `p${index + 1}`, name, currency: 'EUR' }));

export const moneyFrame: ReportSuiteFrame = {
  period: { from: '2026-01-01', to: '2026-12-31' },
  comparison: { from: '2025-01-01', to: '2025-12-31' },
  today: '2026-12-17',
  currency: 'EUR',
  currencies: ['EUR'],
  properties,
  otherCurrency: [],
  choices: properties,
};

const amounts = (stayCount: number, revenue: number, channelCosts: number, serviceCosts: number, toOwners: number, toAgency: number): MarginAmounts =>
  ({ stayCount, revenue, channelCosts, serviceCosts, toOwners, toAgency, margin: toAgency / revenue });

export const marginsAnswer: MarginsAnswer = {
  frame: moneyFrame,
  view: {
    total: { amounts: amounts(340, 198072, 25340, 29580, 110841, 32311), agencyPerProperty: 5385, serviceCostPerStay: 87, cleaningRecovered: 0.92, extraordinaryCount: 19, extraordinaryAmount: 3960 },
    previous: { amounts: amounts(320, 186860, 24000, 28440, 102630, 28850), agencyPerProperty: 4808, serviceCostPerStay: 89, cleaningRecovered: 0.88, extraordinaryCount: 22, extraordinaryAmount: 4100 },
    rows: [
      { propertyId: 'p1', propertyName: 'Villa Ulivo', amounts: amounts(60, 54142, 6900, 7100, 31144, 8998) },
      { propertyId: 'p2', propertyName: 'Limonaia', amounts: amounts(58, 35400, 4600, 4800, 20100, 5900) },
      { propertyId: 'p5', propertyName: 'Baita Larice', amounts: amounts(40, 22450, 3100, 5200, 11111, 3039) },
    ],
    topCosts: [
      { id: 'c1', propertyId: 'p5', propertyName: 'Baita Larice', day: '2026-11-22', category: 'maintenance', name: 'Caldaia', supplier: 'Termo Lario Test', amount: 890 },
      { id: 'c2', propertyId: 'p1', propertyName: 'Villa Ulivo', day: '2026-05-04', category: 'maintenance', name: null, supplier: null, amount: 640 },
    ],
    months: { closed: 11, total: 12, open: ['2026-12-01'] },
    gaps: { staysWithoutChannelCost: 1, staysWithEstimatedChannelCost: 0, costsWithoutAmount: 2, costsInOtherCurrency: 0 },
    ownersHidden: false,
  },
};

export const collectionsAnswer: CollectionsAnswer = {
  frame: moneyFrame,
  view: {
    total: { collected: 189412, paymentCount: 412, refunded: 2140, refundCount: 9, averageDaysToCollect: 3.2 },
    previous: { collected: 178690, paymentCount: 390, refunded: 2600, refundCount: 12, averageDaysToCollect: 4.1 },
    paidWith: [
      { method: 'Channel', amount: 132588, paymentCount: 280, share: 0.7 },
      { method: 'Card', amount: 41671, paymentCount: 90, share: 0.22 },
      { method: 'BankTransfer', amount: 11365, paymentCount: 30, share: 0.06 },
      { method: 'Cash', amount: 3788, paymentCount: 12, share: 0.02 },
    ],
    asOf: '2026-12-17',
    balances: [
      { bookingId: 'b1', bookingCode: 'CZ-1001', guestName: 'Anna TEST', propertyId: 'p5', propertyName: 'Baita Larice', source: 'Direct', checkIn: '2026-10-08', checkOut: '2026-10-12', daysOverdue: 66, amount: 420, action: 'Remind', paymentLinkSentAt: null },
      { bookingId: 'b2', bookingCode: 'CZ-1002', guestName: null, propertyId: 'p1', propertyName: 'Villa Ulivo', source: 'Direct', checkIn: '2026-12-13', checkOut: '2026-12-17', daysOverdue: 0, amount: 310, action: 'RecordPayment', paymentLinkSentAt: null },
      { bookingId: 'b3', bookingCode: 'CZ-1003', guestName: 'Paul TEST', propertyId: 'p4', propertyName: 'Torretta', source: 'Direct', checkIn: '2026-12-19', checkOut: '2026-12-22', daysOverdue: 0, amount: 548, action: 'SendPaymentLink', paymentLinkSentAt: null },
      { bookingId: 'b4', bookingCode: 'CZ-1004', guestName: 'Lea TEST', propertyId: 'p4', propertyName: 'Torretta', source: 'Airbnb', checkIn: '2026-12-23', checkOut: '2026-12-27', daysOverdue: 0, amount: 600, action: 'None', paymentLinkSentAt: null },
    ],
    aging: [
      { age: 'NotYetDue', amount: 1458, stayCount: 3, onlyGuestName: null },
      { age: 'UpTo30Days', amount: 0, stayCount: 0, onlyGuestName: null },
      { age: 'From31To60Days', amount: 0, stayCount: 0, onlyGuestName: null },
      { age: 'Over60Days', amount: 420, stayCount: 1, onlyGuestName: 'Anna TEST' },
    ],
    toCollect: 1878,
    overdue: 420,
    overdueCount: 1,
    overdueOver30Count: 1,
    incoming: { amount: 2310, by: '2026-12-22', paymentCount: 4 },
  },
};

export const guestsAnswer: GuestsAnswer = {
  frame: moneyFrame,
  view: {
    ratingsPeriod: { from: '2025-12-18', to: '2026-12-17' },
    total: { averageRating: 4.7, reviewCount: 212, medianReplyMinutes: 18, replyCount: 640, onlineCheckInRate: 0.84, stayCount: 340, returningRate: 0.11, guestCount: 310, extrasSold: 1840 },
    previous: { averageRating: null, reviewCount: 0, medianReplyMinutes: 25, replyCount: 600, onlineCheckInRate: 0.75, stayCount: 320, returningRate: 0.09, guestCount: 300, extrasSold: 1508 },
    unanswered: { count: 3, oldestDays: 6 },
    ratings: [
      { propertyId: 'p1', propertyName: 'Villa Ulivo', rating: 4.9, reviewCount: 48 },
      { propertyId: 'p5', propertyName: 'Baita Larice', rating: 4.3, reviewCount: 1 },
    ],
    origins: [{ countryCode: 'DE', share: 0.46 }, { countryCode: 'IT', share: 0.36 }, { countryCode: null, share: 0.18 }],
    categories: [
      { category: 'cleanliness', rating: 4.8, previous: 4.7, ratingCount: 120, bestProperty: 'Villa Ulivo', worstProperty: 'Darsena Due' },
      { category: 'value', rating: 4.5, previous: null, ratingCount: 118, bestProperty: 'Torretta', worstProperty: null },
    ],
    amountsHidden: false,
  },
};

export const operationsAnswer: OperationsAnswer = {
  frame: moneyFrame,
  view: {
    total: { cleaningOnTimeRate: 0.96, cleaningCount: 310, filingsOnTimeRate: 0.993, filingCount: 421, medianSupplierAnswerMinutes: 42, disputeCount: 2, doneByCasaZen: 1284, doneByTeam: 173 },
    previous: { cleaningOnTimeRate: 0.93, cleaningCount: 300, filingsOnTimeRate: 0.98, filingCount: 400, medianSupplierAnswerMinutes: 53, disputeCount: 5, doneByCasaZen: 900, doneByTeam: 240 },
    openDisputes: 1,
    suppliers: [
      { supplierId: 's1', supplierName: 'Pulizie Lario Test', jobs: 214, onTimeRate: 0.98, medianAnswerMinutes: 25, averageCost: 62, disputes: 0 },
      { supplierId: 's2', supplierName: 'Pulizie Rapide Test', jobs: 96, onTimeRate: 0.93, medianAnswerMinutes: 70, averageCost: 58, disputes: 1 },
      { supplierId: 's3', supplierName: 'Riparazioni Test', jobs: 8, onTimeRate: null, medianAnswerMinutes: null, averageCost: null, disputes: 1 },
    ],
    alloggiati: { done: 420, onTime: 418, total: 421 },
    istatMonths: { done: 11, onTime: 11, total: 11 },
    touristTaxPeriods: { done: 0, onTime: 0, total: 0 },
    doneByMonth: Array.from({ length: 12 }, (_, index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}-01`, byCasaZen: 80 + index * 6, byTeam: 24 - index })),
    amountsHidden: false,
  },
};

export const ownersAnswer: OwnersAnswer = {
  frame: moneyFrame,
  view: {
    total: { revenue: 198072, due: 110841, dueShare: 0.56, ownerCount: 4, propertyCount: 6, ownNights: 38, ownNightsValue: 4910 },
    previous: { revenue: 186860, due: 102630, dueShare: 0.55, ownerCount: 4, propertyCount: 6, ownNights: 34, ownNightsValue: 4300 },
    toTransfer: 6120,
    toTransferCount: 3,
    statements: { sent: 11, expected: 12 },
    months: { closed: 11, total: 12, open: ['2026-12-01'] },
    expiring: [{ mandateId: 'm1', ownerId: 'o4', ownerName: 'Ivo Proprietario TEST', validTo: '2027-02-28' }],
    rows: [
      { ownerId: 'o1', ownerName: 'Renzo Proprietario TEST', anonymized: false, propertyCount: 2, revenue: 55029, due: 30673, duePerMonth: 2556, previousDue: 28937 },
      { ownerId: 'o4', ownerName: null, anonymized: true, propertyCount: 1, revenue: 22450, due: 11111, duePerMonth: 926, previousDue: null },
    ],
  },
};

export const filesAnswer: FilesAnswer = {
  frame: moneyFrame,
  view: { touristTaxOwed: 6312, taxableNights: 2104, touristTaxPaid: 5470, touristTaxToPay: 842, withheld: 3918, previousWithheld: 3700, touristTaxHidden: false },
};

export const emailSettings: ReportEmailSettings = {
  enabled: false,
  recipientUserId: 'auth0|marta',
  frequency: 'Monthly',
  overview: true,
  margins: true,
  collections: true,
  nextSendOn: null,
  recipients: [{ userId: 'auth0|marta', email: 'marta@example.com', isYou: true }, { userId: 'auth0|ivo', email: 'ivo@example.com', isYou: false }],
};
