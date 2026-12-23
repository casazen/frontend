import { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useSeoPages, useSeoStatusCounts } from '@/queries/use-admin-seo';
import type { SeoPageAdmin } from '@/types/seo.types';
import { SearchVisibility } from './components/search-visibility';
import { SeoAiBudgetCard, SeoAiSettingsCard, SeoAiTiles } from './components/seo-ai-cards';
import { SeoGenerateButton } from './components/seo-generate-button';
import { SeoGrowth } from './components/seo-growth';
import { SeoReviewDialog } from './components/seo-review-dialog';
import { SEO_PAGE_TYPE_KEY } from './components/seo-review-helpers';
import { SeoLatestRevisionStatus, SeoPublicationBadge } from './components/seo-status';
import { SeoTopComuniWidget } from './components/seo-top-comuni-widget';
import { SeoWithdrawDialog } from './components/seo-withdraw-dialog';

const PAGE_SIZE = 20;
const STATUSES = ['Draft', 'Reviewed'] as const;

export function SeoDashboardPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const navigate = useNavigate();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const counts = useSeoStatusCounts(flags.staffConsole);
  const [generating, setGenerating] = useState(false);
  const [reviewPageId, setReviewPageId] = useState<string | null>(null);
  const [withdrawPage, setWithdrawPage] = useState<SeoPageAdmin | null>(null);

  const list = useMemo(() => {
    const day = (value: string | null | undefined) => value ? formatRomeDateTime(value, i18n.language, { dateStyle: 'medium' }) : '—';
    const short = (value: string) => formatRomeDateTime(value, i18n.language, { day: '2-digit', month: '2-digit' });
    return defineList<SeoPageAdmin>({
      key: 'seo-pages',
      title: t('admin.seo.title'),
      rowKey: (page) => page.id,
      rowLabel: (page) => page.title,
      singleRow: true,
      wideDefaultColumns: true,
      cardsUntil: 'lg',
      csv: false,
      chips: [
        { id: 'all', label: t('admin.seo.filter.all') },
        { id: 'Draft', label: t('admin.seo.filter.draft') },
        { id: 'Reviewed', label: t('admin.seo.filter.reviewed') },
      ],
      columns: [
        {
          id: 'comune', label: t('admin.seo.table.comune'), always: true, rowHeader: true,
          render: (page) => <>
            <button type="button" className="rounded-sm text-start font-semibold hover:text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setReviewPageId(page.id)}>{page.comuneName}</button>
            <span className="block text-xs font-normal text-muted-foreground" title={page.slug}>{page.regionCode} · {page.comuneCode}</span>
          </>,
        },
        { id: 'type', label: t('admin.seo.table.type'), always: true, render: (page) => t(SEO_PAGE_TYPE_KEY[page.pageType]) },
        { id: 'status', label: t('admin.seo.table.status'), always: true, cardStatus: true, render: (page) => <SeoPublicationBadge page={page} testId={`seo-publication-${page.id}`} /> },
        { id: 'reviewed', label: t('admin.seo.table.content'), always: true, render: (page) => day(page.lastReviewEvent?.occurredAt) },
        { id: 'generated', label: t('admin.seo.table.lastRefresh'), always: true, className: 'max-w-56', render: (page) => <>{day(page.lastRefreshedAt)}<SeoLatestRevisionStatus page={page} /></> },
        {
          id: 'actions', label: t('admin.seo.table.actions'), always: true, align: 'end',
          render: (page) => (
            <span className="inline-flex items-center justify-end gap-1">
              <Button size="sm" variant="outline" onClick={() => setReviewPageId(page.id)} data-testid={`seo-review-${page.id}`}>{t('admin.seo.table.review')}</Button>
              {page.isPublished && page.publicPath ? (
                <Button size="icon" variant="ghost" className="size-9 pointer-coarse:size-11" asChild>
                  <a href={page.publicUrl ?? page.publicPath} target="_blank" rel="noopener noreferrer" aria-label={`${t('admin.seo.table.openPublic')} ${t('listView.row.newTab')}`} data-testid={`seo-open-public-${page.id}`}>
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                </Button>
              ) : null}
              {page.isPublished ? <Button size="sm" variant="ghost" onClick={() => setWithdrawPage(page)} data-testid={`seo-withdraw-${page.id}`}>{t('admin.seo.table.withdraw')}</Button> : null}
            </span>
          ),
        },
      ],
      card: (page) => ({
        title: (
          <button type="button" className="text-start font-semibold text-primary-text [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setReviewPageId(page.id)}>
            {page.comuneName} · {t(SEO_PAGE_TYPE_KEY[page.pageType])}
          </button>
        ),
        sub: <>
          {page.isPublished && page.lastReviewEvent ? t('admin.seo.table.reviewedOn', { date: short(page.lastReviewEvent.occurredAt) })
            : page.lastRefreshedAt ? t('admin.seo.table.generatedOn', { date: short(page.lastRefreshedAt) }) : null}
          <SeoLatestRevisionStatus page={page} />
        </>,
        status: <SeoPublicationBadge page={page} />,
      }),
      countLabel: (count) => t('admin.seo.count', { count }),
      empty: {
        icon: Search, title: t('admin.seo.table.empty'), description: t('admin.seo.table.emptyDescription'),
        secondaryAction: { label: t('admin.seo.generateAll'), onClick: () => setGenerating(true) },
      },
    });
  }, [t, i18n.language]);
  const { state } = useListState(list);
  const status = STATUSES.find((value) => value === state.chip);
  const query = useSeoPages({ page: state.page, pageSize: PAGE_SIZE, ...(status ? { legalReviewStatus: status } : {}) });

  const rows = query.data?.items ?? [];
  const at = reviewPageId ? rows.findIndex((page) => page.id === reviewPageId) : -1;
  const generate = <SeoGenerateButton className="max-md:min-h-12 max-md:w-full" open={generating} onOpenChange={setGenerating} />;

  return (
    <div className="space-y-6 max-md:space-y-3" data-testid="seo-dashboard-page">
      <PageHeader title={t('admin.seo.title')} description={t('admin.seo.description')} action={isPhone ? undefined : generate} />

      {isPhone ? <>{generate}<SeoAiTiles /></> : (
        <div className="grid gap-4 lg:grid-cols-3">
          <SeoAiBudgetCard />
          <SeoAiSettingsCard />
          <SeoTopComuniWidget scroll />
        </div>
      )}

      <div id="seo-editor" tabIndex={-1} className="scroll-mt-24">
        <ListView
          list={list}
          mode="server"
          rows={rows}
          totalCount={query.data?.totalCount}
          pageSize={PAGE_SIZE}
          chipCounts={{ all: counts.all, Draft: counts.Draft, Reviewed: counts.Reviewed }}
          isLoading={query.isLoading}
          isRefreshing={query.isPlaceholderData}
          isError={query.isError}
          error={query.error}
          errorTitle={t('admin.seo.loadError')}
          onRetry={() => void query.refetch()}
          viewsScope={null}
          testId="seo-pages"
        />
      </div>

      {isPhone ? <SeoTopComuniWidget /> : null}
      <SearchVisibility />
      <SeoGrowth onReview={setReviewPageId} />

      <SeoReviewDialog
        pageId={reviewPageId}
        onClose={() => setReviewPageId(null)}
        asPanel={flags.staffConsole}
        onPrevious={at > 0 ? () => setReviewPageId(rows[at - 1].id) : undefined}
        onNext={at >= 0 && at < rows.length - 1 ? () => setReviewPageId(rows[at + 1].id) : undefined}
        onConfigureAi={() => {
          setReviewPageId(null);
          navigate('/app/admin/ai');
        }}
        onWithdraw={(page) => {
          setReviewPageId(null);
          setWithdrawPage(page);
        }}
      />
      <SeoWithdrawDialog key={withdrawPage?.id ?? 'none'} page={withdrawPage} onClose={() => setWithdrawPage(null)} />
    </div>
  );
}
