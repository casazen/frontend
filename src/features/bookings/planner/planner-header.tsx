import { Ban, CalendarDays, List, Plus, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { NavSectionTabs } from '@/components/layout/nav-section-tabs';
import { PageHeaderMenu, type PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { Button } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/use-page-title';
import { CALENDAR_PAGE_VIEWS, type CalendarPageView } from '../lib/host-timeline';

interface PlannerHeaderProps {
  view: CalendarPageView;
  onViewChange: (view: CalendarPageView) => void;
  listHref: string;
  createHref?: string;
  onBlockDates?: () => void;
  onBulkChange?: () => void;
}

export function PlannerHeader({ view, onViewChange, listHref, createHref, onBlockDates, onBulkChange }: PlannerHeaderProps) {
  const { t } = useTranslation();
  const title = t('planner.pageTitle');
  usePageTitle(title);
  const timeline = view === 'timeline';
  const listLink = (
    <Link to={listHref} className="planner-tab" data-testid="calendar-list-view">
      <List className="size-4" aria-hidden="true" />
      {t('booking.calendar.listView')}
    </Link>
  );
  const views = (
    <div className="planner-tabs" role="group" aria-label={t('booking.calendar.filters.view')}>
      {CALENDAR_PAGE_VIEWS.map((value) => (
        <button key={value} type="button" className="planner-tab" aria-pressed={value === view} onClick={() => { if (value !== view) onViewChange(value); }}>
          {t(value === 'timeline' ? 'planner.view.timeline' : `booking.calendar.toolbar.${value}`)}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className="planner-header" data-testid="page-header" data-view={view}>
        <h1 className="workspace-title planner-header__title">{title}</h1>
        {timeline ? <div className="flex min-w-0 flex-wrap items-center gap-x-2">{views}{listLink}</div> : null}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {onBlockDates ? (
            <Button variant="outline" onClick={onBlockDates} data-testid="manual-block-open">
              <Ban className="size-4" aria-hidden="true" />
              {t('booking.calendar.manualBlock.action')}
            </Button>
          ) : null}
          {onBulkChange ? (
            <Button variant="outline" onClick={onBulkChange} data-testid="calendar-bulk-open">
              <CalendarDays className="size-4" aria-hidden="true" />
              {t('booking.calendar.bulk.open')}
            </Button>
          ) : null}
          {createHref ? (
            <Button asChild>
              <Link to={createHref} data-testid="calendar-new-booking">
                <Plus className="size-4" aria-hidden="true" />
                {t('booking.list.newBooking')}
              </Link>
            </Button>
          ) : null}
        </div>
        {timeline ? null : <div className="flex w-full flex-wrap items-center justify-between gap-x-6">{views}{listLink}</div>}
      </div>
      <NavSectionTabs />
    </>
  );
}

interface PlannerPhoneHeaderProps {
  onSearch: () => void;
}

export function PlannerPhoneHeader({ onSearch }: PlannerPhoneHeaderProps) {
  const { t } = useTranslation();
  const title = t('planner.pageTitle');
  usePageTitle(title);
  return (
    <>
      <div className="flex items-center gap-2" data-testid="page-header">
        <h1 className="min-w-0 flex-1 truncate font-sans text-[1.0625rem] font-semibold tracking-normal">{title}</h1>
        <Button variant="ghost" size="icon" className="size-11" aria-label={t('planner.search.label')} onClick={onSearch} data-testid="planner-search-open">
          <Search className="size-5" aria-hidden="true" />
        </Button>
      </div>
      <NavSectionTabs />
    </>
  );
}

interface PlannerPhoneActionsProps {
  createHref?: string;
  onBlockDates?: () => void;
  more: PageHeaderMenuItem[];
}

export function PlannerPhoneActions({ createHref, onBlockDates, more }: PlannerPhoneActionsProps) {
  const { t } = useTranslation();
  return (
    <div className="planner-actions" data-testid="planner-actions">
      {createHref ? <Button asChild className="flex-1"><Link to={createHref} data-testid="calendar-new-booking">{t('booking.list.newBooking')}</Link></Button> : null}
      {onBlockDates ? <Button variant="outline" className="flex-1" onClick={onBlockDates} data-testid="manual-block-open">{t('booking.calendar.manualBlock.action')}</Button> : null}
      <PageHeaderMenu items={more} />
    </div>
  );
}
