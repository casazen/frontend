import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Download } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { DayList } from '@/components/shared/calm';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { EmptyState } from '@/components/shared/empty-state';
import { FilterPill, FilterRow, FiltersItem, FiltersMenu } from '@/components/shared/filter-row';
import { ErrorState } from '@/components/shared/error-state';
import { downloadCsv } from '@/components/shared/list-view/list-csv';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useLongRentDeadlines } from '@/queries/use-long-rent-agenda';
import type { LongRentDeadline } from '@/types';
import {
  DEADLINE_FILTER_OPTIONS,
  FIRST_WINDOW_DAYS,
  agendaWindow,
  deadlineFilterOf,
  deadlineRow,
  deadlinesCsv,
  deadlinesCsvName,
  filterDeadlines,
  groupByMonth,
  longerWindowDays,
  type DeadlineContext,
  type DeadlineFilterId,
} from './deadlines-model';
import { DeadlineTable } from './deadline-table';

const LEASE_CREATE_PATH = '/app/long-rent/leases/new';
const FILTER_PARAM = 'chip';

function DeadlineGroup({ title, late, items, context }: { title: string; late?: boolean; items: readonly LongRentDeadline[]; context: DeadlineContext }) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  return (
    <section
      className={cn('min-w-0 space-y-2 rounded-xl border bg-card p-4 sm:p-5', late && 'border-s-4 border-s-destructive')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="text-sm text-foreground/70">{t('longRentDeadlines.monthCount', { count: items.length })}</span>
      </div>
      {phone ? <DayList items={items.map((item) => deadlineRow(item, context))} /> : <DeadlineTable caption={title} items={items} context={context} />}
    </section>
  );
}

/**
 * Scadenze (LR-05): the dates the landlord must not miss, from the server's agenda, month by month. The ones past and still open come
 * first («Da fare subito»), then the months; the quick filters narrow them by kind, and the next ninety days can grow to a year.
 * Every row leads to the page that deals with the date (the lease, or the rent register); nothing here is ticked off by hand, a
 * date goes when the thing is done. The file holds the dates on the screen.
 */
export function LongRentDeadlinesPage() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const filter = deadlineFilterOf(params.get(FILTER_PARAM));
  const [menuOpen, setMenuOpen] = useState(false);
  const [days, setDays] = useState<number>(FIRST_WINDOW_DAYS);

  const today = todayInRome();
  const context = useMemo<DeadlineContext>(() => ({ t, today }), [t, today]);
  const agenda = useLongRentDeadlines(agendaWindow(today, days));
  const data = agenda.data;
  const canCreate = hasPermission('long-rent', 'lease.create');

  const shown = useMemo(() => filterDeadlines(data?.items ?? [], filter), [data, filter]);
  const late = useMemo(() => shown.filter((item) => item.isOverdue), [shown]);
  const months = useMemo(() => groupByMonth(shown.filter((item) => !item.isOverdue), i18n.language), [shown, i18n.language]);
  const longer = longerWindowDays(days);

  const chooseFilter = (next: DeadlineFilterId) =>
    setParams(
      (previous) => {
        const copy = new URLSearchParams(previous);
        if (next === 'all') copy.delete(FILTER_PARAM);
        else copy.set(FILTER_PARAM, next);
        return copy;
      },
      { replace: true, preventScrollReset: true },
    );

  const exportCsv = () => {
    if (data && shown.length > 0) downloadCsv(deadlinesCsvName(data.from, data.to), deadlinesCsv(shown, context));
  };

  const showMore = longer ? (
    <Button type="button" variant="outline" onClick={() => setDays(longer)} data-testid="long-rent-deadlines-more">
      {t('longRentDeadlines.more')}
    </Button>
  ) : null;

  return (
    <div className="min-w-0 space-y-6" data-testid="long-rent-deadlines">
      <PageHeader
        title={t('longRentDeadlines.title')}
        description={t('longRentDeadlines.description')}
        crumbs="auto"
      />

      {data ? (
        data.items.length === 0 ? (
          <div className="space-y-4" data-testid="long-rent-deadlines-empty">
            <EmptyState
              icon={CalendarCheck}
              title={t('longRentDeadlines.empty.title', { days })}
              description={t('longRentDeadlines.empty.description')}
              action={canCreate ? { label: t('longRentDeadlines.empty.action'), href: LEASE_CREATE_PATH } : undefined}
            />
            {showMore ? <div className="flex justify-center">{showMore}</div> : null}
          </div>
        ) : (
          <div className="space-y-4" aria-busy={agenda.isPlaceholderData}>
            <FilterRow
              label={t('listView.filters.title')}
              pillsLabel={t('longRentDeadlines.filters.label')}
              pillsTestId="long-rent-deadlines-filters"
              pills={DEADLINE_FILTER_OPTIONS.map((option) => (
                <FilterPill key={option.id} aria-pressed={filter === option.id} count={filterDeadlines(data.items, option.id).length} onClick={() => chooseFilter(option.id)} data-testid={`long-rent-deadlines-filter-${option.id}`}>
                  {t(option.labelKey)}
                </FilterPill>
              ))}
              end={
                <FiltersMenu open={menuOpen} onOpenChange={setMenuOpen} triggerTestId="long-rent-deadlines-filters-button" panelTestId="long-rent-deadlines-filters-panel">
                  <FiltersItem
                    icon={Download}
                    className="w-full disabled:opacity-50"
                    disabled={shown.length === 0}
                    onClick={() => {
                      exportCsv();
                      setMenuOpen(false);
                    }}
                    data-testid="long-rent-deadlines-csv"
                  >
                    {t('longRentDeadlines.csv.button')}
                  </FiltersItem>
                </FiltersMenu>
              }
            />

            <div className={cn('grid min-w-0 grid-cols-1 items-start gap-4 transition-opacity', agenda.isPlaceholderData && 'opacity-60')}>
              {late.length > 0 ? (
                <DeadlineGroup title={t('longRentDeadlines.overdueTitle')} late items={late} context={context} />
              ) : null}
              {months.map((group) => (
                <DeadlineGroup key={group.month} title={group.title} items={group.items} context={context} />
              ))}
              {shown.length === 0 ? <p className="text-sm text-foreground/70">{t('longRentDeadlines.noneOfType')}</p> : null}
            </div>

            {data.truncated && (filter === 'all' || filter === 'rents') ? (
              <Alert variant="info" data-testid="long-rent-deadlines-truncated">
                {t('longRentDeadlines.truncated')}
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 text-sm text-foreground/70">
                {t('longRentDeadlines.until', { date: formatStayDate(data.to, i18n.language) })}
              </p>
              {showMore}
            </div>
          </div>
        )
      ) : agenda.isError ? (
        <ErrorState
          title={t('longRentDeadlines.loadError')}
          error={agenda.error}
          onRetry={() => void agenda.refetch()}
          testId="long-rent-deadlines-error"
        />
      ) : (
        <SkeletonCard lines={4} label={t('longRentDeadlines.loading')} />
      )}
    </div>
  );
}
