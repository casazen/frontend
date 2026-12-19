import { useMemo } from 'react';
import { Banknote, CalendarDays, Eye, Undo2, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import type { ListMenuEntry, ListOption } from '@/components/shared/list-view/list-types';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { statusLabel } from '@/components/shared/status/status-view';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import type { PaymentListItem } from '@/types';
import {
  dayInRange,
  isCanceled,
  isCollected,
  isGivenBack,
  isIncoming,
  isWaiting,
  isWaitingForTheHost,
  monthRange,
  PAYMENTS_PATH,
  paymentPath,
  previousMonthRange,
  settledDay,
  settledTime,
} from './lib/payment-list';
import { PaymentMethodName } from './components/payment-method-name';
import { PAYMENT_DRAWER_KIND } from './lib/payment-panels';

interface PaymentsListOptions {
  canCreateBooking: boolean;
  canRecordPayment?: boolean;
  /** The photos of each property by its id, for the cover next to its name. */
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
  panels?: PaymentPanelActions;
}

export interface PaymentPanelActions {
  openDetail: (payment: PaymentListItem) => void;
  record: (bookingId: string) => void;
}

/**
 * The list of the payments (SR-04c): the unified list in `client` mode, in the words of the host. The API gives all the payments
 * at once (`GET /api/payments`, SR-03: the guest, the property and the code of the booking, the amounts, the status and the method
 * by name) and the list does the searching, the quick filters, the filters and the order itself.
 *
 * It opens on «In arrivo»: the payments of the stays that are coming or on, not the history (`isIncoming`); «Tutti» is next to it,
 * then the ones to collect, collected, refunded and cancelled. «Azzera i filtri» goes to «Tutti».
 *
 * Five columns: who and for what (the guest, the booking, the property), when, the method, the state and the amount. The property,
 * the code of the booking and what was given back are there for who asks for them (and for the CSV). The day is the one the
 * payment counts on: when the money came in, else when it was recorded (`ProcessedAt ?? CreatedAt`, in Rome).
 *
 * What the list does not have, it does not make up: the payments to the suppliers, the balances still to be collected and the
 * refunds as lines of their own need data the API does not give yet.
 */
export function usePaymentsList({ canCreateBooking, canRecordPayment = false, propertyPhotos, panels }: PaymentsListOptions) {
  const { t, i18n } = useTranslation();

  return useMemo(() => {
    const language = i18n.language;
    const today = todayInRome();
    const thisYear = today.slice(0, 4);
    const collator = new Intl.Collator(language, { sensitivity: 'base' });

    const day = (value: string) =>
      formatStayDate(value, language, value.startsWith(thisYear) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
    const guest = (payment: PaymentListItem) => payment.guestName || t('compliance.checkout.guestFallback');
    const what = (payment: PaymentListItem) =>
      [payment.bookingCode ? t('payment.list.forBooking', { code: payment.bookingCode }) : '', payment.propertyName].filter(Boolean).join(' · ');
    const methodName = (method: string) => (i18n.exists(`payment.method.${method}`) ? t(`payment.method.${method}`) : method);
    const method = (payment: PaymentListItem) => methodName(payment.method);
    const methodCell = (payment: PaymentListItem) => <PaymentMethodName method={payment.method} name={method(payment)} />;
    const face = (payment: PaymentListItem) => <Monogram name={guest(payment)} className="size-9 rounded-full text-xs" />;
    const state = (payment: PaymentListItem) => statusLabel('payment', payment.status, 'host', t, i18n);
    const money = (value: number, payment: PaymentListItem) => formatCurrency(value, payment.currency);
    const given = (payment: PaymentListItem) => t('payment.list.refundedAmount', { amount: money(payment.refundedAmount, payment) });

    const propertyOptions = (rows: readonly PaymentListItem[]): ListOption[] => {
      const names = new Map<string, string>();
      for (const row of rows) if (row.propertyId && !names.has(row.propertyId)) names.set(row.propertyId, row.propertyName || row.propertyId);
      return [...names].map(([value, label]) => ({ value, label })).sort((a, b) => collator.compare(a.label, b.label));
    };
    const methodOptions = (rows: readonly PaymentListItem[]): ListOption[] =>
      [...new Set(rows.map((row) => row.method))].map((value) => ({ value, label: methodName(value) })).sort((a, b) => collator.compare(a.label, b.label));

    const amountCell = (payment: PaymentListItem) => (
      <div className="min-w-0">
        <span className={cn('whitespace-nowrap font-medium tabular-nums', isWaiting(payment) && 'text-foreground/70')}>{money(payment.amount, payment)}</span>
        {payment.refundedAmount > 0 ? <span className="block whitespace-nowrap text-sm tabular-nums text-foreground/70">{given(payment)}</span> : null}
      </div>
    );

    return defineList<PaymentListItem>({
      key: 'payments',
      title: t('payment.list.title'),
      rowKey: (payment) => payment.id,
      rowLabel: guest,
      columns: [
        {
          id: 'who',
          label: t('payment.list.columns.who'),
          default: true,
          always: true,
          rowHeader: true,
          sort: guest,
          render: (payment, cell) => (
            <div className="flex min-w-0 items-start gap-3">
              {face(payment)}
              <div className="min-w-0">
                {cell.open(<span>{guest(payment)}</span>)}
                <span className="mt-0.5 block break-words text-sm text-foreground/70">{what(payment)}</span>
              </div>
            </div>
          ),
          csv: (payment) => [guest(payment), what(payment)].filter(Boolean).join(' · '),
        },
        {
          id: 'when',
          label: t('payment.list.columns.when'),
          default: true,
          sort: settledTime,
          render: (payment) => <span className="whitespace-nowrap">{day(settledDay(payment))}</span>,
          csv: settledDay,
        },
        { id: 'method', label: t('payment.list.columns.method'), default: true, sort: method, render: methodCell, csv: method },
        {
          id: 'status',
          label: t('payment.list.columns.status'),
          default: true,
          sort: state,
          render: (payment) => <StatusBadge kind="payment" status={payment.status} />,
          csv: state,
        },
        {
          id: 'amount',
          label: t('payment.list.columns.amount'),
          default: true,
          align: 'end',
          sort: (payment) => payment.amountCents,
          render: amountCell,
          csv: (payment) => payment.amount,
        },
        {
          id: 'property',
          label: t('payment.list.columns.property'),
          sort: (payment) => payment.propertyName,
          render: (payment) =>
            payment.propertyName ? <PropertyNameWithThumb name={payment.propertyName} photoUrls={propertyPhotos?.get(payment.propertyId)} /> : '—',
          csv: (payment) => payment.propertyName || '—',
        },
        { id: 'code', label: t('payment.list.columns.code'), render: (payment) => <code className="text-sm">{payment.bookingCode}</code>, csv: (payment) => payment.bookingCode },
        {
          id: 'refunded',
          label: t('payment.list.columns.refunded'),
          align: 'end',
          sort: (payment) => payment.refundedAmountCents,
          render: (payment) => (payment.refundedAmount > 0 ? money(payment.refundedAmount, payment) : '—'),
          csv: (payment) => payment.refundedAmount,
        },
      ],
      defaultSort: 'when:desc',

      search: {
        label: t('payment.list.searchLabel'),
        placeholder: t('payment.list.searchPlaceholder'),
        text: (payment) => [guest(payment), payment.bookingCode, payment.propertyName, method(payment), state(payment), payment.description].filter(Boolean).join(' '),
      },
      chips: [
        { id: 'incoming', label: t('payment.list.chips.incoming'), hint: t('payment.list.chips.incomingHint'), test: (payment) => isIncoming(payment, today) },
        { id: 'all', label: t('payment.list.chips.all') },
        { id: 'toCollect', label: t('payment.list.chips.toCollect'), hint: t('payment.list.chips.toCollectHint'), test: isWaiting },
        { id: 'collected', label: t('payment.list.chips.collected'), hint: t('payment.list.chips.collectedHint'), test: isCollected },
        { id: 'refunded', label: t('payment.list.chips.refunded'), hint: t('payment.list.chips.refundedHint'), test: isGivenBack },
        { id: 'canceled', label: t('payment.list.chips.canceled'), hint: t('payment.list.chips.canceledHint'), test: isCanceled },
      ],
      defaultChip: 'incoming',
      allChip: 'all',
      filters: [
        {
          id: 'property',
          type: 'select',
          label: t('payment.list.filters.property'),
          allLabel: t('payment.list.filters.allProperties'),
          options: propertyOptions,
          test: (payment, value) => payment.propertyId === value,
        },
        {
          id: 'method',
          type: 'select',
          label: t('payment.list.filters.method'),
          allLabel: t('payment.list.filters.allMethods'),
          options: methodOptions,
          test: (payment, value) => payment.method === value,
        },
        { id: 'date', type: 'date', label: t('payment.list.filters.date'), test: (payment, range) => dayInRange(settledDay(payment), range) },
      ],
      views: [
        { id: 'thisMonth', label: t('payment.list.views.thisMonth'), state: { chip: 'all', filters: { date: monthRange(today) } } },
        { id: 'lastMonth', label: t('payment.list.views.lastMonth'), state: { chip: 'all', filters: { date: previousMonthRange(today) } } },
      ],

      menu: (payment) => {
        const entries: ListMenuEntry[] = [
          panels
            ? { id: 'details', label: t('payment.list.actions.details'), icon: Eye, onSelect: () => panels.openDetail(payment) }
            : { id: 'details', label: t('payment.list.actions.details'), icon: Eye, href: paymentPath(payment) },
        ];
        if (payment.bookingId) entries.push({ id: 'booking', label: t('payment.list.actions.booking'), icon: CalendarDays, href: `${BOOKINGS_PATH}/${payment.bookingId}` });
        if (canRecordPayment && payment.bookingId && isWaitingForTheHost(payment)) {
          const bookingId = payment.bookingId;
          entries.push(
            panels
              ? { id: 'record', label: t('payment.list.actions.record'), icon: Banknote, onSelect: () => panels.record(bookingId) }
              : { id: 'record', label: t('payment.list.actions.record'), icon: Banknote, href: `${PAYMENTS_PATH}/create?bookingId=${bookingId}` },
          );
        }
        return entries;
      },

      card: (payment) => ({
        lead: face(payment),
        title: guest(payment),
        sub: (
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
            {payment.bookingCode ? <span>{t('payment.list.forBooking', { code: payment.bookingCode })}</span> : null}
            {payment.propertyName ? <PropertyNameWithThumb name={payment.propertyName} photoUrls={propertyPhotos?.get(payment.propertyId)} className="max-w-full" /> : null}
          </span>
        ),
        status: (
          <div className="flex flex-col items-end gap-1 text-right">
            <span className={cn('whitespace-nowrap text-base font-semibold tabular-nums', isWaiting(payment) && 'text-foreground/70')}>{money(payment.amount, payment)}</span>
            <StatusBadge kind="payment" status={payment.status} />
          </div>
        ),
        meta: [
          { icon: CalendarDays, text: day(settledDay(payment)), label: t('payment.list.columns.when') },
          { text: methodCell(payment), label: t('payment.list.columns.method') },
          ...(payment.refundedAmount > 0 ? [{ icon: Undo2, text: given(payment), label: t('payment.list.columns.refunded') }] : []),
        ],
      }),

      rowHref: paymentPath,
      ...(panels ? { detail: { drawerKind: PAYMENT_DRAWER_KIND } } : {}),
      rowTone: (payment) => (payment.status === 'Refunded' || payment.status === 'Canceled' ? 'done' : undefined),
      cardsUntil: 'xl',
      csv: { fileName: 'pagamenti' },

      empty: {
        icon: Wallet,
        title: t('payment.list.emptyTitle'),
        description: t('payment.list.emptyDescription'),
        action: canCreateBooking ? { label: t('booking.list.newBooking'), href: `${BOOKINGS_PATH}/create` } : undefined,
      },
      noResults: {
        title: t('payment.list.noResultsTitle'),
        description: t('payment.list.noResultsDescription'),
        byChip: {
          incoming: {
            title: t('payment.list.noIncomingTitle'),
            description: t('payment.list.noIncomingDescription'),
            actionLabel: t('payment.list.noIncomingAction'),
          },
        },
      },
      countLabel: (count) => t('payment.list.count', { count }),
    });
  }, [t, i18n, canCreateBooking, canRecordPayment, propertyPhotos, panels]);
}
