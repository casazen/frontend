import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrushCleaning, CalendarDays, ListChecks, LogIn, LogOut, Wrench, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { AskArrivalsButton } from '@/features/assistant/ask/ask-trigger';
import { formatDateRange } from '@/components/shared/list-view/list-state';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import type { DashboardToday } from '@/types/dashboard.types';
import { matchesTodayKind, type HomeRow, type TodayKind } from '../lib/home-model';
import { HomeRowItem } from './home-row';

const KIND_ICONS: Record<TodayKind, LucideIcon> = { arrivals: LogIn, departures: LogOut, cleaning: BrushCleaning, jobs: Wrench };
const KINDS: readonly TodayKind[] = ['arrivals', 'departures', 'cleaning', 'jobs'];

interface TodayCardProps {
  compact?: boolean;
  rows: HomeRow[];
  onFindIncomplete?: () => void;
  today: DashboardToday;
  propertyId: string;
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
}

function omitted({ arrivals, departures, services }: DashboardToday, kind: TodayKind | 'all') {
  const lists = kind === 'all' ? [arrivals, departures, services] : [kind === 'arrivals' ? arrivals : kind === 'departures' ? departures : services];
  return lists.some(list => list.count > list.items.length);
}

export function TodayCard({ compact, rows, onFindIncomplete, today, propertyId, propertyPhotos }: TodayCardProps) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const kind = KINDS.find(value => value === params.get('today')) ?? 'all';
  const shown = rows.filter(row => matchesTodayKind(row, kind));
  const partial = omitted(today, kind);

  const selectKind = (value: TodayKind | 'all') => {
    const next = new URLSearchParams(params);
    if (value === 'all') next.delete('today');
    else next.set('today', value);
    setParams(next);
  };

  const calendarParams = new URLSearchParams({ view: 'timeline', from: today.today });
  const bookingParams = new URLSearchParams({ chip: 'all', f_arrival: formatDateRange({ from: today.today, to: today.today }) });
  if (propertyId) {
    calendarParams.set('propertyId', propertyId);
    bookingParams.set('f_property', propertyId);
  }
  const calendarPath = `${BOOKINGS_PATH}/calendar?${calendarParams}`;
  const kinds: (TodayKind | 'all')[] = ['all', ...KINDS.filter(value => value === 'arrivals' || value === 'departures' || value === kind || rows.some(row => matchesTodayKind(row, value)))];

  return (
    <section aria-labelledby="home-today-title" data-testid="home-today" className="min-w-0 space-y-2">
      <header className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="home-today-title" className="text-lg font-semibold tracking-tight text-(--ink-800)">{t('dashboard.today.title')}</h2>
          <time dateTime={today.today} className={onFindIncomplete ? 'text-sm text-muted-foreground' : 'sr-only'}>
            {formatStayDate(today.today, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
          </time>
        </div>
        <Segmented<TodayKind | 'all'>
          label={t('dashboard.today.filterLabel')}
          value={kind}
          onValueChange={selectKind}
          className="flex-wrap overflow-visible bg-transparent p-0 *:min-h-11 *:px-0 *:aria-pressed:bg-transparent *:aria-pressed:shadow-none"
          options={kinds.map(value => {
            const count = rows.filter(row => matchesTodayKind(row, value)).length;
            return {
              value,
              label: (
                <span className={cn(
                  'inline-flex items-baseline gap-1.5 rounded-md px-2.5 py-1.5 sm:gap-2 sm:px-3',
                  kind === value ? 'bg-(--ink-700) text-white' : 'text-muted-foreground hover:text-foreground',
                )}>
                  {t(`dashboard.today.kinds.${value}`)}{' '}
                  {!omitted(today, value) && <span className="text-xs tabular-nums">{count}</span>}
                </span>
              ),
            };
          })}
        />
      </header>

      <div className="overflow-hidden rounded-md border bg-card">
        {shown.length > 0 ? (
          <ul role="list" className={cn("divide-y divide-border", compact && "max-h-60 overflow-y-auto")}>
            {shown.map(row => <HomeRowItem key={row.id} row={row} icon={row.kind ? KIND_ICONS[row.kind] : undefined} className="px-3 sm:px-5" propertyPhotos={propertyPhotos} />)}
          </ul>
        ) : !partial ? (
          <p role="status" className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
            {t(kind === 'all' ? 'dashboard.today.free.text' : `dashboard.today.empty.${kind}`)}
          </p>
        ) : null}

        {partial ? (
          <p role="status" className="border-t border-border px-4 py-3 text-sm text-foreground/75 sm:px-5">
            {t('dashboard.today.partial')}{' '}
            {kind === 'arrivals' && (
              <Link to={`${BOOKINGS_PATH}?${bookingParams}`} className="font-medium text-primary-text underline">
                {t('dashboard.today.moreLink')}
              </Link>
            )}
          </p>
        ) : null}

        <footer className="flex flex-wrap items-center justify-between gap-x-3 border-t px-4 py-1 sm:px-5 *:h-auto *:min-h-11 *:px-0 *:py-2 *:text-left *:whitespace-normal *:hover:bg-transparent *:hover:underline">
          <Button asChild variant="link" size="sm" className="text-foreground">
            <Link to={calendarPath}><CalendarDays aria-hidden="true" className="size-4" />{t('dashboard.today.free.cta')}</Link>
          </Button>
          {onFindIncomplete ? (
            <Button variant="ghost" size="sm" onClick={onFindIncomplete}>
              <ListChecks aria-hidden="true" size={16} />{t('checkInFollowUp.find')}
            </Button>
          ) : <AskArrivalsButton />}
        </footer>
      </div>
    </section>
  );
}
