import { Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { ComplianceConfigureLink } from '@/features/compliance/components/compliance-configure-link';
import { formatStayDate } from '@/lib/stay-dates';
import { useComplianceEvidence, useDownloadProof } from '@/queries/compliance-archive';

const SHOWN_RECEIPTS = 5;
const ARCHIVE_PATH = '/app/short-rent/alloggiati/reports?kind=AlloggiatiReceipt&tab=proofs';
const NUMERIC_DATE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

export function AlloggiatiSideColumn() {
  const { t } = useTranslation();
  return (
    <aside className="grid min-w-0 gap-4" aria-label={t('alloggiatiPage.side')}>
      <DailyReceipts />
      <InfoCard title={t('alloggiatiPage.portal.title')} data-testid="alloggiati-portal">
        <p className="text-sm text-foreground/80">{t('alloggiatiPage.portal.description')}</p>
        <div>
          <ComplianceConfigureLink page="portals" subject={t('alloggiatiPage.portal.title')} testId="alloggiati-configure" />
        </div>
      </InfoCard>
    </aside>
  );
}

function DailyReceipts() {
  const { t, i18n } = useTranslation();
  const receipts = useComplianceEvidence({ kind: 'AlloggiatiReceipt', page: 1, pageSize: SHOWN_RECEIPTS });
  const download = useDownloadProof();
  const items = receipts.data?.items ?? [];

  return (
    <InfoCard title={t('alloggiatiPage.receipts.title')} data-testid="alloggiati-receipts">
      {receipts.isLoading ? (
        <SkeletonLine lines={3} label={t('complianceArchive.proofs.loading')} />
      ) : receipts.isError ? (
        <div role="alert" className="text-sm">
          <p>{t('complianceArchive.proofs.loadError')}</p>
          <Button type="button" variant="link" size="sm" className="px-0" onClick={() => void receipts.refetch()}>{t('complianceArchive.booking.retry')}</Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-foreground/80">{t('alloggiatiPage.receipts.empty')}</p>
      ) : (
        <ul role="list" className="divide-y">
          {items.map((entry) => {
            const date = formatStayDate(entry.day, i18n.language, NUMERIC_DATE);
            return (
              <li key={entry.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{t('alloggiatiPage.receipts.of', { date })}</span>
                  <span className="block text-muted-foreground">{entry.propertyName}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0"
                  disabled={download.isPending}
                  aria-label={t('alloggiatiPage.receipts.download', { date, property: entry.propertyName })}
                  onClick={() => download.mutate(entry)}
                >
                  <Download aria-hidden="true" className="size-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <Link to={ARCHIVE_PATH} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text underline" data-testid="alloggiati-archive-link">
        {t('nav.complianceProofs')}
      </Link>
    </InfoCard>
  );
}
