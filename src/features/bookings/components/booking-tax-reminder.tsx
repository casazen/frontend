import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TaxCollection } from '@/features/checkin/wizard/steps/tax-collection';
import { useRecordTouristTaxPaidAtProperty, useSetTouristTaxCollector, useStayTouristTax } from '@/queries/use-checkin-wizard';
import { getProblemMessage } from '@/lib/api-errors';

export function BookingTaxReminder({ bookingId, canWrite, portal }: { bookingId: string; canWrite: boolean; portal: boolean }) {
  const { t } = useTranslation();
  const query = useStayTouristTax(bookingId);
  const paid = useRecordTouristTaxPaidAtProperty(bookingId);
  const collector = useSetTouristTaxCollector(bookingId);
  const tax = query.data;
  const payment = tax?.collection;
  const busy = query.isFetching || paid.isPending || collector.isPending;
  const error = paid.error ?? collector.error;
  const title = t('checkin.wizard.steps.tax.label');

  if (query.isError) {
    return (
      <Alert variant="warning" title={title}>
        {t('checkin.wizard.tax.loadFailed')}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>{t('checkin.wizard.retry')}</Button>
      </Alert>
    );
  }
  if (!tax || payment?.reason === 'StayNotActive') return null;

  // A booking source or a quote is not evidence that the guest owes money.
  const refund = !!payment && payment.refundDue > 0;
  const unknown = tax.collectorNeeded || payment?.reason === 'CollectorUnknown';
  const verifyPortal = portal && tax.collectorSource === 'Default' && payment?.status === 'ToCollect'
    && payment.toCollect > 0 && !payment.collectedAmount && !payment.includedInBooking;
  const outstanding = payment?.status === 'ToCollect' && payment.toCollect > 0
    && tax.status === 'Calculated' && !tax.missingRate && !tax.stale && tax.collector === 'Host';
  if (!refund && !unknown && !outstanding) return null;

  return (
    <Alert variant="warning" title={title} data-testid="booking-tax-reminder">
      {verifyPortal && !unknown && !refund && <p className="mb-2">{t('booking.taxReminder.verify')}</p>}
      {unknown && !refund ? (
        <fieldset disabled={busy} className="space-y-2">
          <legend>{t('booking.taxReminder.verify')}</legend>
          {canWrite && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => collector.mutate('Channel')}>{t('checkin.wizard.tax.collectorChannel')}</Button>
              <Button variant="outline" onClick={() => collector.mutate('Host')}>{t('checkin.wizard.tax.collectorHost')}</Button>
            </div>
          )}
        </fieldset>
      ) : payment && (
        <TaxCollection collection={payment} busy={busy} recording={paid.isPending} swiss={!!tax.switzerland}
          onRecordPaidAtProperty={() => paid.mutate()} />
      )}
      {error && <p role="alert">{getProblemMessage(error, t) ?? t(paid.error ? 'checkin.wizard.tax.collection.markPaidFailed' : 'checkin.wizard.tax.collectorFailed')}</p>}
    </Alert>
  );
}
