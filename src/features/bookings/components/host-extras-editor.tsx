import type { Booking } from '@/types';
import { ServiceCatalog } from '@/components/shared/service-catalog/service-catalog';
import { HostExtraDialog } from './host-extra-dialog';
import { emptyHostExtra, type Extra } from './host-extra-model';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { getHttpStatus, getProblemCode } from '@/lib/api-errors';
import { ApiClient } from '@/api/client';
import { BOOKINGS_KEY } from '@/queries/use-bookings';
import { BOOKING_EXTRAS_KEY, GUEST_EXTRA_REQUESTS_KEY } from '@/queries/use-guest-extra-requests';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { formatDeadline, formatExtraPrice, hostExtraStatus, type HostExtraOrder, type HostExtraStatus } from '@/features/guest-portal/guest-host-extra-model';

export function HostExtrasEditor({ propertyId, bookingId, bookingStatus, suggestions }: {
  propertyId: string;
  bookingId?: string;
  bookingStatus?: Booking['status'];
  suggestions?: ReadonlyArray<{ name: string; price: number }>;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith('it') ? 'it' : 'en';
  const catalogPath = `/properties/${propertyId}/guest-host-extras`;
  const orderPath = `/bookings/${bookingId}/guest-host-extras`;
  const catalog = useQuery({ queryKey: ['host-extras', propertyId], enabled: !bookingId, queryFn: () => ApiClient.get<Extra[]>(catalogPath) });
  const orders = useQuery({
    queryKey: [BOOKING_EXTRAS_KEY, bookingId],
    queryFn: () => ApiClient.get<HostExtraOrder[]>(orderPath),
    enabled: Boolean(bookingId),
  });
  const [draft, setDraft] = useState<Extra>();
  const queryClient = useQueryClient();
  const [times, setTimes] = useState<Record<string, string>>({});
  const update = useMutation({
    mutationFn: ({ id, ...payload }: { id: string; status: HostExtraStatus; agreedTime?: string }) =>
      ApiClient.put(`${orderPath}/${id}`, payload),
    onError: (error) => {
      if (getHttpStatus(error) === 409) void orders.refetch();
    },
    onSuccess: () => Promise.all([
      orders.refetch(),
      queryClient.invalidateQueries({ queryKey: [BOOKINGS_KEY, bookingId] }),
      queryClient.invalidateQueries({ queryKey: [GUEST_EXTRA_REQUESTS_KEY] }),
    ]),
  });

  return (
    <section className="grid gap-4 rounded-lg border bg-card p-4">
      {!bookingId && <>
      <h2 className="font-medium">{t('portalSetupDialog.extraDescription')}</h2>
      {catalog.isPending && <p role="status">{t('portalSetupDialog.loading')}</p>}
      {catalog.isError && <p role="alert">{t('portalSetupDialog.error')}</p>}
      {!!catalog.data?.length && <ServiceCatalog items={catalog.data.map(extra => ({
        id: extra.id, name: extra.name, summary: extra.description, category: t('portalSetupDialog.extraDescription'),
        price: extra.price, priceLabel: extra.price.toLocaleString(language), status: extra.published ? t('portalSetupDialog.published') : t('portalSetupDialog.draft'), active: extra.published,
      }))} renderAction={id => <Button variant="ghost" onClick={() => setDraft(catalog.data.find(extra => extra.id === id))}>{t('serviceCatalog.manage')}</Button>} />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => setDraft(emptyHostExtra)}>{t('portalSetupDialog.newExtra')}</Button>
        {suggestions?.map((item) => (
          <Button variant="outline" type="button" key={item.name}
            onClick={() => setDraft({ ...emptyHostExtra, name: item.name, price: item.price })}>
            {t('portalSetupDialog.newExtra')} · {item.name}
          </Button>
        ))}
      </div>
      {draft && <HostExtraDialog item={catalog.data?.find(extra => extra.id === draft.id) ?? draft}
        catalogPath={catalogPath} onClose={() => setDraft(undefined)} refresh={catalog.refetch} />}
      </>}
      {bookingId && (
        <div className="grid gap-2">
          <h2 className="text-base font-semibold">{t('portalSetupDialog.stayOrders')}</h2>
          {orders.isPending && <p role="status">{t('portalSetupDialog.loading')}</p>}
          {orders.isError && <p role="alert">{t('portalSetupDialog.error')}</p>}
          {orders.data?.map((order) => {
            const requested = order.status === 'Requested';
            // The server exposes the calendar only when a time may be agreed, or an existing agreement must stay visible.
            const scheduled = order.agreedCalendar === 'EarlyCheckIn' || order.agreedCalendar === 'LateCheckOut';
            const paid = order.status === 'Paid';
            const canSchedule = bookingStatus === 'Confirmed' ||
              (bookingStatus === 'CheckedIn' && order.agreedCalendar === 'LateCheckOut');
            const needsTime = scheduled && canSchedule && (requested || (paid && !order.agreedTime));
            const time = times[order.id] ?? order.agreedTime ?? '';
            return (
              <div className="grid gap-2 rounded-md border p-3" key={order.id}>
                <p>{order.name} · {order.quantity} · {formatExtraPrice(language, order.amount, order.currency)} · {hostExtraStatus(language, order.status)}</p>
                {order.status === 'ReadyToPay' && order.paymentDueAt && (
                  <p className="text-sm text-muted-foreground">{t('portalSetupDialog.paymentDueBy', { date: formatDeadline(language, order.paymentDueAt) })}</p>
                )}
                {scheduled && (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span>{t(order.agreedCalendar === 'EarlyCheckIn' ? 'portalSetupDialog.earlyTime' : 'portalSetupDialog.lateTime')}</span>
                    {needsTime ? (
                      <label className="flex flex-wrap items-center gap-2">
                        {t('portalSetupDialog.agreedTime')}
                        <Input type="time" className="w-auto" required value={time} disabled={update.isPending}
                          onChange={(event) => setTimes({ ...times, [order.id]: event.target.value })} />
                      </label>
                    ) : order.agreedTime && <time dateTime={order.agreedTime}>{order.agreedTime}</time>}
                  </div>
                )}
                {update.isError && update.variables.id === order.id && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(isAxiosError(update.error) && getProblemCode(update.error.response?.data) === 'guest_host_extra_time_required'
                      ? 'portalSetupDialog.timeRequired' : 'portalSetupDialog.error')}
                  </p>
                )}
                {(requested || paid) && (
                  <div className="flex flex-wrap gap-2">
                    {(needsTime || (requested && !scheduled)) && (
                      <Button type="button" disabled={update.isPending || (needsTime && !time)}
                        onClick={() => update.mutate({ id: order.id, status: requested ? 'CapturePending' : 'Paid', ...(needsTime && { agreedTime: time }) })}>
                        {t(requested ? 'portalSetupDialog.approve' : 'common.save')}
                      </Button>
                    )}
                    {paid && (
                      <Button type="button" variant={needsTime ? 'outline' : 'default'} disabled={update.isPending}
                        onClick={() => update.mutate({ id: order.id, status: 'Fulfilled' })}>
                        {t('portalSetupDialog.fulfill')}
                      </Button>
                    )}
                    {requested && <Button variant="outline" type="button" disabled={update.isPending}
                      onClick={() => update.mutate({ id: order.id, status: 'Declined' })}>{t('portalSetupDialog.decline')}</Button>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
