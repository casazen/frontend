import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useStayTouristTax } from '@/queries/use-checkin-wizard';
import type { Booking } from '@/types';
import { bookingSourceName } from '../lib/ota-stay';
import { taxRecord } from '../lib/booking-tax';

export function BookingTaxDetails({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const query = useStayTouristTax(booking.id);
  const record = query.data && taxRecord(query.data, t, i18n.language, bookingSourceName(booking, t));
  return (
    <section className="space-y-1 rounded-lg border bg-card px-4 py-4 text-sm sm:px-5" data-testid="booking-tax-details">
      <h3 className="text-base font-semibold">{t('checkin.wizard.steps.tax.label')}</h3>
      {query.isError ? (
        <p role="alert">{t('checkin.wizard.tax.loadFailed')} <Button variant="outline" size="sm" onClick={() => void query.refetch()}>{t('checkin.wizard.retry')}</Button></p>
      ) : record ? (
        <>
          <p className="font-medium">{record.status}</p>
          {record.details && <p>{record.details}</p>}
          {record.event && <p className="text-muted-foreground">{record.at
            ? t('booking.taxLedger.date', { date: formatRomeDateTime(record.at, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) })
            : t('booking.taxLedger.undated')}</p>}
        </>
      ) : <p role="status">{t('checkin.wizard.loading')}</p>}
    </section>
  );
}
