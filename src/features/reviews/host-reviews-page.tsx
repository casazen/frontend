import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Loader2, Reply, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useProperties } from '@/queries/use-properties';
import { useHostReviews } from '@/queries/use-reviews';
import type { HostReview } from '@/types';
import { RatingStars } from './components/rating-stars';
import { ReplyReviewDialog } from './components/reply-review-dialog';
import { ReportReviewDialog } from './components/report-review-dialog';
import { formatStayMonth } from './lib/review-format';

const DAY = { day: 'numeric', month: 'long', year: 'numeric' } as const;

interface HostReviewCardProps {
  review: HostReview;
  propertyPhotos: ReadonlyMap<string, readonly string[]>;
  canWrite: boolean;
  onReply: (review: HostReview) => void;
  onReport: (review: HostReview) => void;
}

function HostReviewCard({ review, propertyPhotos, canWrite, onReply, onReport }: HostReviewCardProps) {
  const { t, i18n } = useTranslation();
  const month = formatStayMonth(review.stayMonth, i18n.language);
  const removed = review.status === 'Removed';
  const canReply = canWrite && !removed && !review.hostReply;
  const canReport = canWrite && !removed && !review.reportedAt;

  return (
    <li className="flex h-full min-w-0 flex-col gap-2 border-b bg-card px-3 py-3 sm:px-5" data-testid="host-review" data-status={review.status}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 pb-1">
        <div className="flex min-w-0 items-start gap-3">
          <Monogram name={review.authorName} className="size-9 rounded-full text-xs" />
          <div className="min-w-0">
            <p className="break-words font-semibold">{review.authorName}</p>
            <p className="flex min-w-0 flex-wrap items-center gap-x-1 text-sm text-foreground/70">
              <Link to={`/app/short-rent/properties/${review.propertyId}`} className="inline-flex min-w-0 max-w-full underline-offset-4 hover:underline">
                <PropertyNameWithThumb name={review.propertyName} photoUrls={propertyPhotos.get(review.propertyId)} />
              </Link>
              {month ? <span>· {month}</span> : null}
            </p>
          </div>
        </div>
        <p className="flex items-center gap-2">
          <RatingStars value={review.rating} />
          <span className="text-sm font-semibold">{t('siteReviews.ratingOf', { rating: review.rating })}</span>
        </p>
      </div>

      {review.status === 'Reported' ? (
        <Badge variant="warning" data-testid="host-review-reported">
          {t('hostReviews.status.reported')}
        </Badge>
      ) : null}
      {removed ? (
        <Badge variant="destructive" data-testid="host-review-removed">
          {t('hostReviews.status.removed')}
        </Badge>
      ) : null}

      {review.text ? <p className="whitespace-pre-line break-words text-sm leading-relaxed">{review.text}</p> : <p className="text-sm text-foreground/70">{t('hostReviews.noText')}</p>}

      {review.hostReply ? (
        <div className="space-y-1 rounded-lg border-s-4 border-primary bg-primary-soft p-3 text-primary-text" data-testid="host-review-reply">
          <p className="text-sm font-semibold">
            {t('hostReviews.yourReply')}
            {review.hostRepliedAt ? <span className="font-normal text-foreground/70"> · {formatRomeDateTime(review.hostRepliedAt, i18n.language, DAY)}</span> : null}
          </p>
          <p className="whitespace-pre-line break-words text-sm leading-relaxed">{review.hostReply}</p>
        </div>
      ) : null}

      {canReply || canReport ? (
        <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
          {canReply ? (
            <Button type="button" size="sm" className="min-h-11 md:min-h-0" onClick={() => onReply(review)} data-testid="host-review-reply-open">
              <Reply aria-hidden="true" className="size-4" />{t('hostReviews.actions.reply')}
            </Button>
          ) : null}
          {canReport ? (
            <Button type="button" size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={() => onReport(review)} data-testid="host-review-report-open">
              <Flag aria-hidden="true" className="size-4" />{t('hostReviews.actions.report')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function HostReviewsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const reviews = useHostReviews();
  const properties = useProperties({ mode: 'short' });
  const propertyPhotos = useMemo(
    () => new Map(Array.isArray(properties.data) ? properties.data.map((property) => [property.id, property.photoUrls] as const) : []),
    [properties.data],
  );
  const [replying, setReplying] = useState<HostReview | null>(null);
  const [reporting, setReporting] = useState<HostReview | null>(null);
  const items = reviews.data?.pages.flatMap((page) => page.items) ?? [];

  const groups = [
    { label: 'stayUx.awaitingReply', rows: items.filter(item => item.status !== 'Removed' && !item.hostReply) },
    { label: 'stayUx.answered', rows: items.filter(item => item.status !== 'Removed' && item.hostReply) },
    { label: 'stayUx.removed', rows: items.filter(item => item.status === 'Removed') },
  ];

  return (
    <AppShell>
      <div className="space-y-3" data-testid="host-reviews-page">
        <PageHeader title={t('hostReviews.title')} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <details className="min-w-0">
            <summary className="cursor-pointer py-3">{t('stayUx.siteReviews')}</summary>
            <p className="max-w-prose text-muted-foreground">{t('hostReviews.description')}</p>
          </details>
          <Link className="py-3 font-medium text-primary-text hover:underline" to="/app/short-rent/messages?view=reviews">{t('stayUx.allReviews')}</Link>
        </div>

        {reviews.isLoading ? (
          <div role="status" aria-busy="true" className="space-y-3" data-testid="host-reviews-loading">
            <span className="sr-only">{t('hostReviews.loading')}</span>
            <Skeleton className="h-32 w-full rounded-lg motion-reduce:animate-none" aria-hidden="true" />
            <Skeleton className="h-32 w-full rounded-lg motion-reduce:animate-none" aria-hidden="true" />
          </div>
        ) : reviews.isError && items.length === 0 ? (
          <ErrorState testId="host-reviews-error" title={t('hostReviews.loadError')} error={reviews.error} onRetry={() => void reviews.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon={Star} title={t('hostReviews.empty.title')} description={t('hostReviews.empty.description')} />
        ) : (
          <>
            {groups.map(({ label, rows }) => rows.length > 0 && (
              <section key={label} aria-label={t(label)}>
                <h2 className="pb-2 font-semibold">{t(label)} · {rows.length}</h2>
                <ul className="divide-y" aria-label={t('hostReviews.listLabel')}>
                  {rows.map(review => (
                    <HostReviewCard key={review.id} review={review} propertyPhotos={propertyPhotos} canWrite={canWrite} onReply={setReplying} onReport={setReporting} />
                  ))}
                </ul>
              </section>
            ))}
            {reviews.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {t('hostReviews.loadError')}
              </p>
            ) : null}
            {reviews.hasNextPage ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={reviews.isFetchingNextPage}
                onClick={() => void reviews.fetchNextPage()}
                data-testid="host-reviews-more"
              >
                {reviews.isFetchingNextPage ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" /> : null}
                {reviews.isFetchingNextPage ? t('siteReviews.loadingMore') : t('siteReviews.loadMore')}
              </Button>
            ) : null}
          </>
        )}
      </div>

      <ReplyReviewDialog review={replying} open={replying !== null} onOpenChange={(open) => !open && setReplying(null)} />
      <ReportReviewDialog review={reporting} open={reporting !== null} onOpenChange={(open) => !open && setReporting(null)} />
    </AppShell>
  );
}
