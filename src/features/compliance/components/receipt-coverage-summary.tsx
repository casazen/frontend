import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { getProblemMessage } from '@/lib/api-errors';
import type { useReceiptCoverage } from '@/queries/compliance-archive';
import { receiptSummaryRefusal } from '../lib/receipt-coverage';

interface CoverageSummaryProps {
  coverage: ReturnType<typeof useReceiptCoverage>;
  purge: boolean;
  busy: boolean;
  goOn?: { confirmed: boolean; onConfirm: (confirmed: boolean) => void };
}

/**
 * «Diventano in regola: N soggiorni» (UX-05, riepilogo prima): what the receipt would prove for the days and flats chosen now, from the server (the count of the traffic light: a stay
 * whose communication failed or was only partly accepted is not in it). A read that fails is told as a failure, never as a count, and never with the number of an older choice or an
 * older read: the error comes before the data, and a flat the server does not find (404) is told as such whatever the cache still holds. With the deletion of the documents on, the summary
 * also says that the photos of the documents of those stays will be deleted, and that this cannot be undone; and a failure says why the save waits and how to go on (try again, or confirm).
 */
export function ReceiptCoverageSummary({ coverage, purge, busy, goOn }: CoverageSummaryProps) {
  const { t } = useTranslation();

  if (coverage.isError) {
    const refusal = receiptSummaryRefusal(coverage.error);
    const reason = getProblemMessage(coverage.error, t);
    const failed = purge ? t('complianceArchive.upload.coverage.failedPurge') : (reason ?? t('complianceArchive.upload.coverage.failed'));
    return (
      <div className="space-y-3" data-testid="proof-upload-coverage-failure">
        <Alert
          variant="warning"
          data-testid="proof-upload-coverage-error"
          action={
            refusal ? undefined : (
              <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void coverage.refetch()} data-testid="proof-upload-coverage-retry">
                {t('complianceArchive.upload.coverage.retry')}
              </Button>
            )
          }
        >
          {refusal === 'notFound' ? t('complianceArchive.upload.coverage.notFound') : refusal === 'coverageInvalid' ? reason : purge && reason ? `${reason} ${failed}` : failed}
        </Alert>
        {goOn ? (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <Checkbox
              checked={goOn.confirmed}
              disabled={busy}
              onCheckedChange={(checked) => goOn.onConfirm(checked === true)}
              className="mt-0.5"
              data-testid="proof-upload-coverage-go-on"
            />
            <span className="min-w-0 break-words">{t('complianceArchive.upload.coverage.goOn')}</span>
          </label>
        ) : null}
      </div>
    );
  }

  if (!coverage.data) {
    return (
      <p role="status" aria-busy="true" className="text-sm text-muted-foreground" data-testid="proof-upload-coverage-loading">
        {t('complianceArchive.upload.coverage.loading')}
      </p>
    );
  }

  const { stays, properties } = coverage.data;
  return (
    <div className="space-y-2 rounded-lg border border-border p-3 text-sm" data-testid="proof-upload-coverage">
      <p role="status" className="font-medium" data-testid="proof-upload-coverage-total">
        {stays > 0 ? t('complianceArchive.upload.coverage.summary', { count: stays }) : t('complianceArchive.upload.coverage.none')}
      </p>
      {stays === 0 ? <p className="text-muted-foreground">{t('complianceArchive.upload.coverage.noneHint')}</p> : null}
      {properties.length > 1 ? (
        <ul className="space-y-0.5 text-muted-foreground" aria-label={t('complianceArchive.upload.coverage.perFlat')} data-testid="proof-upload-coverage-flats">
          {properties.map((flat) => (
            <li key={flat.propertyId} className="break-words">
              {t('complianceArchive.upload.coverage.flatLine', { name: flat.propertyName, count: flat.stays })}
            </li>
          ))}
        </ul>
      ) : null}
      {purge && stays > 0 ? (
        <Alert variant="warning" data-testid="proof-upload-purge-warning">
          {t('complianceArchive.upload.coverage.purge')}
        </Alert>
      ) : null}
    </div>
  );
}
