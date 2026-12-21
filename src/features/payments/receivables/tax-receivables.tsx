import { useState } from 'react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TaxReceivable } from '@/api/payment-receivables.api';
import { Button } from '@/components/ui/button';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { formatTaxMoney, moneyLocaleOf, canRecordPaidAtProperty } from '@/features/checkin/lib/tourist-tax-model';
import { formatStayDate } from '@/lib/stay-dates';
import { useTaxReceivables } from '@/queries/use-payment-receivables';
import { useRecordTouristTaxPaidAtProperty, useStayTouristTax } from '@/queries/use-checkin-wizard';

function RecordTax({ row, onClose }: { row: TaxReceivable; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const current = useStayTouristTax(row.bookingId);
  const paid = useRecordTouristTaxPaidAtProperty(row.bookingId);
  const tax = current.data;
  const c = tax?.collection;
  const matches = !paid.isSuccess && current.isSuccess && tax?.status === 'Calculated' && !tax.missingRate && !tax.stale && tax?.collector === 'Host' && !tax.collectorNeeded
    && c && !c.refundDue && c.currency === row.currency && c.toCollect === row.balance && canRecordPaidAtProperty(c);
  const amount = formatTaxMoney(row.balance, row.currency, moneyLocaleOf(i18n.language));
  return (
    <div className="space-y-2" role="group" aria-label={row.code}>
      <p role="status">{current.isFetching ? t('checkin.wizard.loading') : current.isError ? t('checkin.wizard.tax.loadFailed')
        : matches ? t('booking.taxLedger.confirm', { amount }) : t('booking.taxLedger.changed')}</p>
      {paid.isError && <p role="alert">{t('checkin.wizard.tax.collection.markPaidFailed')}</p>}
      <div className="flex flex-wrap gap-2">
        {matches && <Button disabled={current.isFetching || paid.isPending} loading={paid.isPending}
          onClick={() => paid.mutate(undefined, { onSuccess: () => { toast.success(t('booking.taxLedger.saved', { code: row.code })); onClose(); } })}>{t('checkin.wizard.tax.collection.markPaid')}</Button>}
        <Button variant="outline" disabled={paid.isPending} onClick={onClose}>{t('booking.taxLedger.cancel')}</Button>
      </div>
    </div>
  );
}

export function TaxReceivables({ canWrite }: { canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const query = useTaxReceivables();
  const [selected, setSelected] = useState<string>();
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section className="space-y-3 rounded-lg border p-4" data-testid="tax-receivables">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t('booking.taxLedger.outstanding')}</h2>
        <Button size="sm" variant="outline" disabled={query.isFetching} onClick={() => { setSelected(undefined); void query.refetch(); }}>
          {t('booking.taxLedger.refresh')}
        </Button>
      </div>
      {query.isError && <p role="alert">{t('checkin.wizard.tax.loadFailed')} <Button variant="outline" onClick={() => void query.refetch()}>{t('checkin.wizard.retry')}</Button></p>}
      {query.isSuccess && !items.length && !query.hasNextPage && <p role="status">{t('booking.taxLedger.empty')}</p>}
      {query.hasNextPage && !items.length && !query.isFetching && <p>{t('booking.taxLedger.partial')}</p>}
      <ul className="divide-y">
        {items.map((row) => (
          <li key={row.bookingId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 flex-1 basis-60 break-words">
              <Link className="font-semibold underline underline-offset-4" to={`${BOOKINGS_PATH}/${row.bookingId}?tab=payment`}>{row.code} · {row.guest || row.property}</Link>
              <p className="mt-1 text-muted-foreground">{row.property} · {formatStayDate(row.checkIn, i18n.language)} – {formatStayDate(row.checkOut, i18n.language)}</p>
              {row.verifyChannel && <p className="mt-1 font-medium">{t('booking.taxReminder.verify')}</p>}
            </div>
            <strong className="tabular-nums">{formatTaxMoney(row.balance, row.currency, moneyLocaleOf(i18n.language))}</strong>
            {canWrite && row.canRecord && (selected === row.bookingId
              ? <RecordTax row={row} onClose={() => setSelected(undefined)} />
              : <Button variant="outline" onClick={() => setSelected(row.bookingId)}>{t('booking.taxLedger.record')}</Button>)}
          </li>
        ))}
      </ul>
      {query.isFetching && <p role="status">{t('booking.taxLedger.checking')}</p>}
      {query.hasNextPage && <Button variant="outline" disabled={query.isFetching} onClick={() => void query.fetchNextPage()}>{t('booking.taxLedger.more')}</Button>}
    </section>
  );
}
