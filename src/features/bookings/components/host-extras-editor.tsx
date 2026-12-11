import { ServiceCatalog } from '@/components/shared/service-catalog/service-catalog';
import { HostExtraDialog } from './host-extra-dialog';
import { emptyHostExtra, type Extra } from './host-extra-model';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { formatExtraPrice, hostExtraStatus, type HostExtraOrder, type HostExtraStatus } from '@/features/guest-portal/guest-host-extra-model';

export function HostExtrasEditor({ propertyId, bookingId, suggestions }: {
  propertyId: string;
  bookingId?: string;
  suggestions?: ReadonlyArray<{ name: string; price: number }>;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith('it') ? 'it' : 'en';
  const catalogPath = `/properties/${propertyId}/guest-host-extras`;
  const orderPath = `/bookings/${bookingId}/guest-host-extras`;
  const catalog = useQuery({ queryKey: ['host-extras', propertyId], enabled: !bookingId, queryFn: () => ApiClient.get<Extra[]>(catalogPath) });
  const orders = useQuery({
    queryKey: ['booking-extras', bookingId],
    queryFn: () => ApiClient.get<HostExtraOrder[]>(orderPath),
    enabled: Boolean(bookingId),
  });
  const [draft, setDraft] = useState<Extra>();
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: HostExtraStatus }) => ApiClient.put(`${orderPath}/${id}`, { status }),
    onSuccess: () => orders.refetch(),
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
          <h3>{t('portalSetupDialog.stayOrders')}</h3>
          {orders.isPending && <p role="status">{t('portalSetupDialog.loading')}</p>}
          {(orders.isError || update.isError) && <p role="alert">{t('portalSetupDialog.error')}</p>}
          {orders.data?.map((order) => (
            <div className="grid gap-2 rounded-md border p-3" key={order.id}>
              <p>{order.name} · {order.quantity} · {formatExtraPrice(language, order.amount, order.currency)} · {hostExtraStatus(language, order.status)}</p>
              {(order.status === 'Requested' || order.status === 'Paid') && (
                <div className="flex gap-2">
                  <Button type="button" disabled={update.isPending} onClick={() => update.mutate({ id: order.id, status: order.status === 'Requested' ? 'CapturePending' : 'Fulfilled' })}>
                    {order.status === 'Requested' ? t('portalSetupDialog.approve') : t('portalSetupDialog.fulfill')}
                  </Button>
                  {order.status === 'Requested' && <Button variant="outline" type="button" disabled={update.isPending}
                    onClick={() => update.mutate({ id: order.id, status: 'Declined' })}>{t('portalSetupDialog.decline')}</Button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
