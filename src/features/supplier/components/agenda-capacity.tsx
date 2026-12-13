import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import type { PublicSlotsResponse } from '@/api/public-supplier.api';
import { useSupplierServices } from '@/queries/use-supplier-services';

/** The supplier sees the same availability as a customer, including unexpired holds and service duration. */
export function AgendaCapacity({ date }: { date: string }) {
  const { t } = useTranslation();
  const catalog = useSupplierServices();
  const [picked, setPicked] = useState('');
  const services = catalog.data?.items.filter((item) => item.durationMinutes) ?? [];
  const service = services.find((item) => item.id === picked)?.id ?? services[0]?.id;
  const preview = useQuery({
    queryKey: ['supplier', 'agenda', 'preview', service, date],
    enabled: !!service,
    queryFn: () => ApiClient.get<PublicSlotsResponse>('/supplier/preview/slots', { service, from: date, days: 1 }),
    refetchInterval: 30_000,
  });
  const slots = preview.data?.days.find((day) => day.date === date)?.slots ?? [];

  if (catalog.isError) return <p role="alert">{t('supplier.availabilityLoadError')}</p>;
  if (catalog.isLoading) return <p role="status">{t('supplier.availabilityLoading')}</p>;
  if (!service) return <p>{t('supplier.agenda.hours.missingDuration')}</p>;
  return (
    <div className="space-y-3 py-3">
      <select
        className="max-w-full rounded-md border bg-background p-2 text-sm"
        aria-label={t('supplier.agenda.hours.check')}
        value={service}
        onChange={(event) => setPicked(event.target.value)}
      >
        {services.map((item) => <option key={item.id} value={item.id}>{item.name} · {t('supplier.services.duration.minutes', { minutes: item.durationMinutes })}</option>)}
      </select>
      {preview.isError ? <p role="alert">{t('supplier.availabilityLoadError')}</p>
        : preview.isLoading ? <p role="status">{t('supplier.availabilityLoading')}</p>
        : slots.length === 0 ? <p>{t('supplier.agenda.hours.soldOut')}</p>
        : (
          <ul className="flex flex-wrap gap-2 text-sm tabular-nums">
            {slots.map((slot) => (
              <li key={slot.startUtc} className="rounded-md border p-2">
                <strong>{slot.startLocal.slice(11, 16)}–{slot.endLocal.slice(11, 16)}</strong>
                <span className="block">{t('supplier.agenda.hours.remaining', { count: slot.remainingCapacity ?? 1 })}</span>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
