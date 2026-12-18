import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Clock, ListChecks, ScrollText, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Segmented } from '@/components/ui/segmented';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { usePendingVerifications } from '@/queries/verification';
import { queueReasonOf } from '@/components/verification/verification-model';
import type { PendingVerification } from '@/types/verification.types';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { awaitsGuest } from '@/features/verification/lib/verification-stage';
import { CasePanel } from './case-panel';
import { IdentityRegisterView } from './identity-register-view';
import { showDate } from './workbench-model';

type View = 'to_review' | 'awaiting_guest' | 'register';
const VIEWS: readonly View[] = ['to_review', 'awaiting_guest', 'register'];

function QueueEntry({ item, selected, onSelect }: { item: PendingVerification; selected: boolean; onSelect: () => void }) {
  const { t, i18n } = useTranslation();
  return (
    <li>
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={onSelect}
        data-testid="workbench-queue-entry"
        className={cn(
          'w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          selected ? 'border-primary bg-primary/5' : 'border-border/70 hover:bg-muted/50',
        )}
      >
        <span className="block font-medium">{item.guestName}</span>
        <span className="block truncate text-sm text-muted-foreground">{item.propertyName}</span>
        <span className="mt-1 block text-xs text-muted-foreground">
          {t('verification.workbench.arrival', { date: showDate(item.checkInDate, i18n.language) })}
        </span>
        {awaitsGuest(item) ? (
          <span className="mt-1 flex items-center gap-1 text-xs text-amber-800 dark:text-amber-300">
            <Clock aria-hidden="true" className="size-3.5" />
            {item.photoRequestedAt
              ? t('verification.workbench.awaitingSince', { date: formatRomeDateTime(item.photoRequestedAt, i18n.language) })
              : t('verification.workbench.status.awaitingGuest')}
          </span>
        ) : (
          <span className="mt-1 block text-xs">{t(`verification.filter.reasons.${queueReasonOf(item)}`)}</span>
        )}
      </button>
    </li>
  );
}

export function VerificationWorkbenchPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const [params, setParams] = useSearchParams();
  const requested = params.get('view');
  const bookingId = params.get('booking') ?? '';
  const pending = usePendingVerifications();

  const lists = useMemo(() => {
    const items = pending.data ?? [];
    return { to_review: items.filter((item) => !awaitsGuest(item)), awaiting_guest: items.filter(awaitsGuest) };
  }, [pending.data]);

  const queued = pending.data?.find((item) => item.bookingId === bookingId);
  const view: View = VIEWS.includes(requested as View)
    ? (requested as View)
    : queued && awaitsGuest(queued)
      ? 'awaiting_guest'
      : 'to_review';

  const change = (next: Record<string, string | null>) =>
    setParams((previous) => {
      const updated = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(next)) {
        if (value) updated.set(key, value);
        else updated.delete(key);
      }
      return updated;
    });

  if (pending.isLoading) return <LoadingScreen message={t('verification.queue.loading')} />;

  const list = view === 'register' ? [] : lists[view];

  return (
    <div className="workspace-page space-y-6">
      <PageHeader title={t(flags.checkinQueue ? 'nav.verificationLog' : 'verification.queue.title')} description={t('verification.workbench.description')} />

      <Segmented<View>
        label={t('verification.workbench.views')}
        value={view}
        onValueChange={(next) => change({ view: next, booking: next === 'register' ? bookingId || null : null })}
        testId="workbench-views"
        options={[
          { value: 'to_review', icon: ListChecks, label: t('verification.workbench.view.toReview', { count: lists.to_review.length }), testId: 'workbench-view-to_review' },
          { value: 'awaiting_guest', icon: Clock, label: t('verification.workbench.view.awaitingGuest', { count: lists.awaiting_guest.length }), testId: 'workbench-view-awaiting_guest' },
          { value: 'register', icon: ScrollText, label: t('verification.workbench.view.register'), testId: 'workbench-view-register' },
        ]}
      />

      {pending.isError ? (
        <Alert
          variant="danger"
          icon={AlertCircle}
          title={t('verification.queue.loadError')}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void pending.refetch()} disabled={pending.isFetching}>
              {t('verification.queue.retry')}
            </Button>
          }
        />
      ) : null}

      {view === 'register' ? (
        <IdentityRegisterView bookingId={bookingId || undefined} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className={cn('min-w-0 space-y-3', bookingId ? 'max-lg:hidden' : '')}>
            {list.length === 0 ? (
              <Alert
                variant={view === 'to_review' ? 'success' : 'info'}
                icon={view === 'to_review' ? ShieldCheck : Clock}
                title={t(view === 'to_review' ? 'verification.queue.emptyQueue' : 'verification.workbench.awaitingEmpty')}
              >
                {t(view === 'to_review' ? 'verification.queue.emptyExplanation' : 'verification.workbench.awaitingEmptyHint')}
              </Alert>
            ) : (
              <ul className="space-y-2" data-testid="workbench-queue">
                {list.map((item) => (
                  <QueueEntry key={item.bookingId} item={item} selected={item.bookingId === bookingId} onSelect={() => change({ booking: item.bookingId })} />
                ))}
              </ul>
            )}
          </div>

          <div className={cn('min-w-0 rounded-xl border border-border/70 bg-card p-4 sm:p-6', bookingId ? '' : 'max-lg:hidden')}>
            {bookingId ? (
              <>
                <Button type="button" variant="ghost" size="sm" className="mb-3 lg:hidden" onClick={() => change({ booking: null })}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  {t('verification.workbench.backToList')}
                </Button>
                {!queued && !pending.isError ? (
                  <Alert variant="info" icon={AlertCircle} title={t('verification.workbench.notQueued')} className="mb-4" />
                ) : null}
                <CasePanel key={bookingId} bookingId={bookingId} queued={queued} />
              </>
            ) : (
              <p className="p-6 text-center text-sm text-muted-foreground">{t('verification.workbench.pick')}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
