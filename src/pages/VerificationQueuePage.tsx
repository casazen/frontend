import { useTranslation } from 'react-i18next';
import { usePendingVerifications } from '@/queries/verification';
import { PageHeader } from '@/components/layout/page-header';
import { VerificationItem } from '@/components/verification/VerificationItem';
import { VerificationMetricsCard } from '@/components/verification/VerificationMetricsCard';
import { arrivalTiming, QUEUE_REASONS, queueReasonOf } from '@/components/verification/verification-model';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { FilterPill, FilterRow, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useSearchParams } from 'react-router-dom';
import { useState, useMemo } from 'react';
import { Select } from '@/components/ui/select';
import { todayInRome } from '@/lib/stay-dates';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { isFeatureEnabled } from '@/config/feature-flags';
import { VerificationWorkbenchPage } from '@/features/verification/workbench/verification-workbench-page';

export function VerificationQueuePage() {
  const { flags } = useFeatureFlags();
  return isFeatureEnabled(flags, 'identityOperatorWorkbench') ? <VerificationWorkbenchPage /> : <VerificationQueueList />;
}

function VerificationQueueList() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { data: verifications, isLoading, error, refetch, isFetching } = usePendingVerifications();

  const [params, setParams] = useSearchParams();
  const bookingId = params.get('booking');
  const [reasonFilter, setReasonFilter] = useState<string>('all');
  const [deadlineFilter, setDeadlineFilter] = useState<string>('all');

  const filteredVerifications = useMemo(() => {
    if (!verifications) return [];

    if (bookingId) return verifications.filter(item => item.bookingId === bookingId);
    const today = todayInRome();
    return verifications.filter((verification) => {
      if (reasonFilter !== 'all' && queueReasonOf(verification) !== reasonFilter) return false;
      if (deadlineFilter !== 'all') {
        const timing = arrivalTiming(verification.checkInDate, today);
        if (timing !== 'unknown' && timing !== deadlineFilter) return false;
      }
      return true;
    });
  }, [verifications, bookingId, reasonFilter, deadlineFilter]);

  if (isLoading) {
    return <LoadingScreen message={t('verification.queue.loading')} />;
  }

  if (error) {
    return (
      <div className="workspace-page">
        <Alert
          variant="danger"
          title={t('shared.error')}
          icon={AlertCircle}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
              {t('verification.queue.retry')}
            </Button>
          }
        >
          {t('verification.queue.loadError')}
        </Alert>
      </div>
    );
  }

  return (
    <div className="workspace-page space-y-6">
      <PageHeader title={t(flags.checkinQueue ? 'nav.verificationLog' : 'verification.queue.title')} description={t('verification.queue.description')} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          {bookingId ? (
            <Button variant="outline" size="sm" onClick={() => {
              setReasonFilter('all');
              setDeadlineFilter('all');
              setParams(previous => {
                const next = new URLSearchParams(previous);
                next.delete('booking');
                return next;
              });
            }}>
              {t('verification.queue.showAll')}
            </Button>
          ) : (
            <FilterRow
              testId="verification-filter-row"
              label={t('listView.filters.title')}
              pillsLabel={t('verification.filter.deadline')}
              pillsTestId="deadline-filter"
              pills={(['all', 'past', 'today', 'upcoming'] as const).map((value) => (
                <FilterPill key={value} aria-pressed={deadlineFilter === value} onClick={() => setDeadlineFilter(value)} data-testid={`deadline-filter-${value}`}>
                  {t(value === 'all' ? 'verification.filter.allDeadlines' : `verification.filter.${value}`)}
                </FilterPill>
              ))}
              end={
                <FiltersMenu
                  count={reasonFilter === 'all' ? 0 : 1}
                  onClear={reasonFilter !== 'all' || deadlineFilter !== 'all' ? () => { setReasonFilter('all'); setDeadlineFilter('all'); } : undefined}
                  clearLabel={t('revenue.resetFilters')}
                  triggerTestId="verification-filters-button"
                  panelTestId="verification-filters-panel"
                >
                  <Field label={t('verification.filter.reason')}>
                    <Select id="reason-filter" value={reasonFilter} onChange={(event) => setReasonFilter(event.target.value)}>
                      <option value="all">{t('verification.filter.allReasons')}</option>
                      {QUEUE_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {t(`verification.filter.reasons.${reason}`)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </FiltersMenu>
              }
            />
          )}

          {bookingId && filteredVerifications.length === 0 ? (
            <Alert variant="info" icon={AlertCircle} title={t('verification.queue.noPendingForBooking')} />
          ) : filteredVerifications.length === 0 ? (
            <Alert
              variant={verifications?.length ? 'info' : 'success'}
              title={t(verifications?.length ? 'verification.queue.emptyTitle' : 'verification.queue.emptyQueue')}
              icon={verifications?.length ? AlertCircle : ShieldCheck}
            >
              {verifications?.length ? t('verification.queue.emptyFiltered') : t('verification.queue.emptyExplanation')}
            </Alert>
          ) : (
            <div className="space-y-4" data-testid="verification-list">
              {filteredVerifications.map((verification) => (
                <VerificationItem key={verification.bookingId} verification={verification} />
              ))}
            </div>
          )}
        </div>
        <aside><VerificationMetricsCard /></aside>
      </div>
    </div>
  );
}
