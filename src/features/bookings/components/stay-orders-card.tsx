import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Clock, Gift, Plus, type LucideIcon } from 'lucide-react';
import { ApiClient } from '@/api/client';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDeadline, hostExtraStatus, type HostExtraOrder, type HostExtraStatus } from '@/features/guest-portal/guest-host-extra-model';
import { getHttpStatus, getProblemCode } from '@/lib/api-errors';
import type { StatusTone } from '@/lib/status-dictionary';
import { formatStayDate, parseStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { BOOKINGS_KEY } from '@/queries/use-bookings';
import { BOOKING_EXTRAS_KEY, GUEST_EXTRA_REQUESTS_KEY } from '@/queries/use-guest-extra-requests';
import type { Booking } from '@/types';
import { BODY_ROW, DETAIL, HEAD_ROW, TD, TH } from '../workspace/payments/payment-panel';

const LOOK: Record<HostExtraStatus, { tone: StatusTone; icon?: LucideIcon }> = {
  Requested: { tone: 'warning' },
  ReadyToPay: { tone: 'warning', icon: Clock },
  AwaitingAuthorization: { tone: 'warning', icon: Clock },
  CapturePending: { tone: 'info', icon: Clock },
  PendingBookingPayment: { tone: 'info', icon: Clock },
  Paid: { tone: 'success', icon: Check },
  Fulfilled: { tone: 'success', icon: Check },
  Declined: { tone: 'neutral' },
  Cancelled: { tone: 'neutral' },
};

type StayOfOrders = Pick<Booking, 'id' | 'status' | 'checkInDate' | 'checkOutDate'>;

/** The extras of the stay. In Dettagli (`configureTo`) they are what the guest bought: the catalogue is kept in the settings. */
export function StayOrdersCard({ booking, onNewExtra, manageHref, configureTo }: { booking: StayOfOrders; onNewExtra?: () => void; manageHref?: string | null; configureTo?: string | null }) {
  const { t } = useTranslation();
  const orderPath = `/bookings/${booking.id}/guest-host-extras`;
  const orders = useQuery({ queryKey: [BOOKING_EXTRAS_KEY, booking.id], queryFn: () => ApiClient.get<HostExtraOrder[]>(orderPath) });
  const headers = [t('bookingWorkspace.portal.extra'), t('bookingWorkspace.portal.when'), t('portalSetupDialog.price'), t('bookingWorkspace.portal.state')];
  return (
    <InfoCard divided icon={configureTo === undefined ? undefined : Gift} title={t(configureTo === undefined ? 'portalSetupDialog.stayOrders' : 'bookingWorkspace.extras.title')} data-testid="booking-stay-orders" bodyClassName="gap-0 overflow-hidden p-0 sm:p-0"
      aside={configureTo ? (
        <Link to={configureTo} data-testid="booking-extras-configure" className="inline-flex items-center text-[0.8125rem] font-semibold text-primary-text underline underline-offset-2 hover:no-underline pointer-coarse:min-h-11">{t('bookingWorkspace.extras.configure')}</Link>
      ) : onNewExtra && (
        <Button type="button" size="sm" className="pointer-coarse:min-h-11 max-md:border max-md:border-[var(--stone-400)] max-md:bg-card max-md:text-foreground max-md:hover:bg-muted" onClick={onNewExtra}><Plus aria-hidden="true" className="size-4" />{t('portalSetupDialog.newExtra')}</Button>
      )}>
      {orders.isPending && (
        <div role="status" aria-busy="true" className="space-y-3 p-5"><span className="sr-only">{t('portalSetupDialog.loading')}</span><Skeleton className="h-4 w-1/2" aria-hidden="true" /><Skeleton className="h-4 w-1/3" aria-hidden="true" /></div>
      )}
      {orders.isError && <div className="p-4"><NoticeBar tone="danger">{t('portalSetupDialog.error')}</NoticeBar></div>}
      {orders.data?.length === 0 && <p className="p-5 text-sm text-muted-foreground">{t(configureTo === undefined ? 'bookingWorkspace.portal.noOrders' : 'bookingWorkspace.extras.empty')}</p>}
      {!!orders.data?.length && (
        <table className="block w-full text-sm @2xl:table">
          <thead className="hidden @2xl:table-header-group">
            <tr className={HEAD_ROW}>
              {headers.map((header, index) => <th key={header} scope="col" className={`${TH} ${index === 2 ? 'text-right' : ''}`}>{header}</th>)}
              <th scope="col" className={TH}><span className="sr-only">{t('bookingWorkspace.portal.actions')}</span></th>
            </tr>
          </thead>
          <tbody className="block @2xl:table-row-group">
            {orders.data.map((order) => <OrderRow key={order.id} order={order} booking={booking} orderPath={orderPath} onStale={() => void orders.refetch()} />)}
          </tbody>
        </table>
      )}
      {manageHref && (
        <Link to={manageHref} className="flex min-h-11 w-fit items-center gap-1.5 px-4 pb-1 text-sm font-semibold text-primary-text md:hidden">
          {t('bookingWorkspace.portal.extrasManage')}<ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </InfoCard>
  );
}

function OrderRow({ order, booking, orderPath, onStale }: { order: HostExtraOrder; booking: StayOfOrders; orderPath: string; onStale: () => void }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith('it') ? 'it' : 'en';
  const queryClient = useQueryClient();
  const [edited, setEdited] = useState<string>();
  const update = useMutation({
    mutationFn: (payload: { status: HostExtraStatus; agreedTime?: string }) => ApiClient.put(`${orderPath}/${order.id}`, payload),
    onError: (error) => {
      if (getHttpStatus(error) === 409) onStale();
    },
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: [BOOKING_EXTRAS_KEY, booking.id] }),
      queryClient.invalidateQueries({ queryKey: [BOOKINGS_KEY, booking.id] }),
      queryClient.invalidateQueries({ queryKey: [GUEST_EXTRA_REQUESTS_KEY] }),
    ]),
  });

  const requested = order.status === 'Requested';
  const paid = order.status === 'Paid';
  // The server exposes the calendar only when a time may be agreed, or an existing agreement must stay visible.
  const scheduled = order.agreedCalendar === 'EarlyCheckIn' || order.agreedCalendar === 'LateCheckOut';
  const canSchedule = booking.status === 'Confirmed' || (booking.status === 'CheckedIn' && order.agreedCalendar === 'LateCheckOut');
  const needsTime = scheduled && canSchedule && (requested || (paid && !order.agreedTime));
  const time = edited ?? order.agreedTime ?? '';
  const day = (value: string) => formatStayDate(parseStayDate(value), i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  const when = order.agreedCalendar === 'EarlyCheckIn' ? day(booking.checkInDate)
    : order.agreedCalendar === 'LateCheckOut' ? day(booking.checkOutDate) : t('bookingWorkspace.portal.wholeStay');
  const look = LOOK[order.status];
  const canApprove = needsTime || (requested && !scheduled);

  return (
    <tr className={`${BODY_ROW} grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 px-4 py-3 last:border-b-0 @2xl:table-row @2xl:p-0`}>
      <td className={`${TD} p-0 @2xl:px-3 @2xl:py-2.5`}>
        <span className="font-semibold">{order.quantity > 1 ? `${order.name} × ${order.quantity}` : order.name}</span>
        <span className={`${DETAIL} tabular-nums @2xl:hidden`}>{when} · {formatCurrency(order.amount, order.currency)}</span>
        {order.status === 'ReadyToPay' && order.paymentDueAt && <span className={DETAIL}>{t('portalSetupDialog.paymentDueBy', { date: formatDeadline(language, order.paymentDueAt) })}</span>}
        {scheduled && !needsTime && order.agreedTime && (
          <span className={DETAIL}>{t('portalSetupDialog.agreedTime')} <time dateTime={order.agreedTime}>{order.agreedTime}</time></span>
        )}
        {needsTime && (
          <label className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {t('portalSetupDialog.agreedTime')}
            <Input type="time" className="h-9 w-auto text-sm" required value={time} disabled={update.isPending} onChange={(event) => setEdited(event.target.value)} />
          </label>
        )}
        {update.isError && (
          <span role="alert" className="mt-1 block text-xs text-destructive">
            {t(isAxiosError(update.error) && getProblemCode(update.error.response?.data) === 'guest_host_extra_time_required'
              ? 'portalSetupDialog.timeRequired' : 'portalSetupDialog.error')}
          </span>
        )}
      </td>
      <td className={`${TD} hidden @2xl:table-cell @2xl:px-3 @2xl:py-2.5`}>{when}</td>
      <td className={`${TD} hidden text-right tabular-nums whitespace-nowrap @2xl:table-cell @2xl:px-3 @2xl:py-2.5`}>{formatCurrency(order.amount, order.currency)}</td>
      <td className={`${TD} p-0 @2xl:px-3 @2xl:py-2.5`}>
        <StatusPill tone={look.tone} icon={look.icon} className="whitespace-nowrap">{requested ? t('bookingWorkspace.portal.toDecide') : hostExtraStatus(language, order.status)}</StatusPill>
      </td>
      <td className={`${TD} col-span-2 p-0 @2xl:px-3 @2xl:py-2.5`}>
        {(requested || paid) && (
          <div className="flex flex-wrap justify-end gap-2 @2xl:gap-1.5 @max-2xl:[&>*]:flex-1">
            {requested && <Button size="sm" variant="outline" type="button" className="pointer-coarse:min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: 'Declined' })}>{t('portalSetupDialog.decline')}</Button>}
            {canApprove && (
              <Button size="sm" variant="ink" type="button" className="pointer-coarse:min-h-11" disabled={update.isPending || (needsTime && !time)}
                onClick={() => update.mutate({ status: requested ? 'CapturePending' : 'Paid', ...(needsTime && { agreedTime: time }) })}>
                {t(requested ? 'portalSetupDialog.approve' : 'common.save')}
              </Button>
            )}
            {paid && <Button size="sm" variant="outline" type="button" className="pointer-coarse:min-h-11" disabled={update.isPending} onClick={() => update.mutate({ status: 'Fulfilled' })}>{t('portalSetupDialog.fulfill')}</Button>}
          </div>
        )}
      </td>
    </tr>
  );
}
