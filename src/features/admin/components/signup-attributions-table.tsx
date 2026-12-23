import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SignupAttribution } from '@/api/admin.api';
import { ListRowBody } from '@/components/shared/list-view/list-card';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useSignupAttributions } from '@/queries/use-admin';

const DAYS = 30;
const PAGE_SIZE = 20;

const origin = (item: SignupAttribution) => [item.utmSource, item.utmMedium, item.utmCampaign].filter(Boolean).join(' · ');

export function SignupAttributionsTable() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, isPending, isError, refetch } = useSignupAttributions(DAYS, page, PAGE_SIZE);
  const day = (item: SignupAttribution) => formatRomeDateTime(item.recordedAt, i18n.language, { dateStyle: 'medium' });
  const columns = useMemo<DataColumn<SignupAttribution>[]>(() => {
    const text = (key: string, value: (item: SignupAttribution) => string | null) => ({
      key, header: t(`admin.marketing.attributions.table.${key}`), className: '[overflow-wrap:anywhere]', cell: (item: SignupAttribution) => value(item) || '—',
    });
    return [
      text('recordedAt', (item) => formatRomeDateTime(item.recordedAt, i18n.language, { dateStyle: 'medium' })),
      text('source', (item) => item.utmSource),
      text('medium', (item) => item.utmMedium),
      text('campaign', (item) => item.utmCampaign),
      text('referrer', (item) => item.referrerHost),
      text('comune', (item) => item.comuneName ?? item.comuneCode),
    ];
  }, [t, i18n.language]);

  return (
    <div className="space-y-3">
      {data?.items.length ? <p className="text-xs text-muted-foreground">{t('admin.marketing.attributions.period', { days: DAYS, count: data.totalCount })}</p> : null}
      <DataView
        label={t('admin.marketing.attributions.title')}
        testId="marketing-attributions-table"
        rows={data?.items ?? []}
        columns={columns}
        rowKey={(item) => `${item.orgId}-${item.recordedAt}`}
        isLoading={isPending}
        isError={isError}
        errorTitle={t('admin.marketing.attributions.loadError')}
        onRetry={() => void refetch()}
        empty={{ icon: TrendingUp, title: t('admin.marketing.attributions.empty', { days: DAYS }), description: '', className: 'py-6' }}
        cardClassName="p-0"
        renderCard={(item) => (
          <ListRowBody title={origin(item) || '—'} actions={null} content={{ title: '', sub: [day(item), item.referrerHost, item.comuneName ?? item.comuneCode].filter(Boolean).join(' · ') }} />
        )}
      />
      {data ? <ListPagination page={page} pageSize={PAGE_SIZE} totalCount={data.totalCount} onPageChange={setPage} /> : null}
    </div>
  );
}
