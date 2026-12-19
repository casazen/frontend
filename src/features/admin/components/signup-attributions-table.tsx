import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useSignupAttributions } from '@/queries/use-admin';

const DAYS = 30;
const PAGE_SIZE = 20;

export function SignupAttributionsTable() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const attributions = useSignupAttributions(DAYS, page, PAGE_SIZE);

  if (attributions.isPending) return <div className="space-y-2">{[0, 1, 2].map(row => <Skeleton key={row} className="h-10 w-full" />)}</div>;
  if (attributions.isError) {
    return (
      <div className="space-y-3 py-4 text-center">
        <p role="alert" className="text-destructive">{t('admin.marketing.attributions.loadError')}</p>
        <Button variant="outline" size="sm" onClick={() => void attributions.refetch()}>{t('admin.marketing.attributions.retry')}</Button>
      </div>
    );
  }
  const { items, totalCount } = attributions.data;
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{t('admin.marketing.attributions.empty', { days: DAYS })}</p>;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const value = (text: string | null) => text || '—';

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t('admin.marketing.attributions.period', { days: DAYS, count: totalCount })}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-testid="marketing-attributions-table">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.marketing.attributions.table.recordedAt')}</th>
              <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.marketing.attributions.table.source')}</th>
              <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.marketing.attributions.table.medium')}</th>
              <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.marketing.attributions.table.campaign')}</th>
              <th scope="col" className="pb-2 pr-4 font-medium">{t('admin.marketing.attributions.table.referrer')}</th>
              <th scope="col" className="pb-2 font-medium">{t('admin.marketing.attributions.table.comune')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={`${item.orgId}-${item.recordedAt}`} className="border-b last:border-0">
                <td className="py-2 pr-4 tabular-nums">{formatRomeDateTime(item.recordedAt, i18n.language, { dateStyle: 'medium' })}</td>
                <td className="py-2 pr-4 break-words">{value(item.utmSource)}</td>
                <td className="py-2 pr-4 break-words">{value(item.utmMedium)}</td>
                <td className="py-2 pr-4 break-words">{value(item.utmCampaign)}</td>
                <td className="py-2 pr-4 break-words">{value(item.referrerHost)}</td>
                <td className="py-2 break-words">{value(item.comuneName ?? item.comuneCode)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{t('admin.marketing.attributions.pagination', { page, pageCount })}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('admin.cin.previous')}</Button>
            <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>{t('admin.cin.next')}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
