import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarX2, Check, CheckCircle2, ChevronDown, ChevronRight, Coins, FileText, IdCard, ListChecks, LogOut, MessageSquare, RefreshCw, TriangleAlert, Wrench, type LucideIcon,
} from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { SkeletonLine } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { TASK_ICONS } from '@/features/stay-journey/stay-journey-model';
import { Button } from '@/components/ui/button';
import { isDueToday, workSubject, workTitle, workWhy, type WorkItem } from '../lib/work-model';
import { RowActionControl } from './home-row';

const ICONS: Readonly<Record<string, LucideIcon>> = {
  IdentityVerification: IdCard,
  CompleteGuestCheckIn: IdCard,
  ReviewFailedPayment: Coins,
  SendAlloggiati: FileText,
  ResolveAlloggiatiFailure: FileText,
  RespondToRequest: Check,
  RespondToServiceRequest: Wrench,
  ConfirmFinalAmount: Wrench,
  PayServiceRequest: Wrench,
  ConfirmPropertyReady: CheckCircle2,
  ResolveCalendarConflict: CalendarX2,
  CheckOut: LogOut,
  CollectBalance: Coins,
};

function workIconOf(item: WorkItem): LucideIcon {
  if (item.row.stayTask) return TASK_ICONS[item.row.stayTask];
  if (item.row.taskType) return ICONS[item.row.taskType] ?? ListChecks;
  if (item.row.id.startsWith('message-')) return MessageSquare;
  return item.row.id.startsWith('ical-') ? RefreshCw : ListChecks;
}

export interface WorkLink {
  to: string;
  label: string;
}

interface WorkListProps {
  items: readonly WorkItem[];
  today: string;
  calendar?: HostCalendarResponse;
  pickedId?: string;
  onPick: (item: WorkItem) => void;
  loading: boolean;
  incomplete: boolean;
  onRetry: () => void;
  /** The server gives only the first ones of a long list. */
  cut: boolean;
  links: readonly WorkLink[];
}

const VISIBLE_TODAY = 8;
const FOOTER_LINK = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring';

type RowsProps = Pick<WorkListProps, 'today' | 'calendar' | 'pickedId' | 'onPick'> & { items: readonly WorkItem[]; label: string };

function WorkRows({ items, today, calendar, pickedId, onPick, label }: RowsProps) {
  const { t, i18n } = useTranslation();
  return (
    <ul role="list" aria-label={label} className="divide-y overflow-hidden rounded-md border bg-card">
      {items.map((item) => {
        const Icon = workIconOf(item);
        const picked = pickedId === item.row.id;
        const pressing = item.group === 'now';
        const why = workWhy(item.row, t);
        return (
          <li key={item.row.id} data-testid="home-work-item" data-group={item.group} data-selected={picked || undefined}
            className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:flex-nowrap sm:px-5', picked && 'bg-primary-soft')}>
            <button type="button" aria-haspopup="dialog" onClick={() => onPick(item)}
              className="flex min-h-11 min-w-0 flex-1 basis-56 items-start gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring">
              <span aria-hidden="true" className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border', pressing ? 'border-danger text-danger-foreground' : 'text-muted-foreground')}>
                <Icon className="size-3.5" />
              </span>
              <span className="min-w-0 space-y-0.5">
                <span className="block font-semibold wrap-anywhere">{workTitle(item, t)}</span>
                <span className="block text-sm wrap-anywhere" data-testid="home-work-subject">{workSubject(item, today, calendar, t, i18n.language)}</span>
                {why ? <span className="line-clamp-3 text-sm text-muted-foreground wrap-anywhere" data-testid="home-work-reason">{why}</span> : null}
                {item.row.note ? (
                  <span className={cn('block text-sm font-medium wrap-anywhere', pressing ? 'text-danger-foreground' : 'text-muted-foreground')} data-testid="home-work-note">
                    {item.row.note.text}
                  </span>
                ) : null}
              </span>
            </button>
            {item.row.action ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2 ps-10 sm:ps-0">
                <RowActionControl action={item.row.action} name={item.row.subject ?? workTitle(item, t)} variant={pressing ? 'default' : 'outline'} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function WorkList({ items, loading, incomplete, onRetry, cut, links, ...rows }: WorkListProps) {
  const { t } = useTranslation();
  const [allToday, setAllToday] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const due = items.filter(isDueToday);
  const later = items.filter((item) => !isDueToday(item));
  const visible = allToday ? due : due.slice(0, VISIBLE_TODAY);

  return (
    <PlainSection title={t('dashboard.work.title')} count={due.length || undefined} data-testid="home-work">
      {visible.length > 0 ? <WorkRows items={visible} label={t('dashboard.work.title')} {...rows} /> : null}
      {due.length > VISIBLE_TODAY ? (
        <button type="button" aria-expanded={allToday} onClick={() => setAllToday(!allToday)} className={FOOTER_LINK}>
          {allToday ? t('dashboard.todo.showLess') : t('dashboard.todo.seeAll', { count: due.length })}
        </button>
      ) : null}
      {incomplete ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p role="status" className="flex items-start gap-2 text-sm" data-testid="home-work-incomplete">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning-foreground" />{t('dashboard.work.incomplete')}
          </p>
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onRetry} data-testid="home-work-retry">{t('dashboard.work.retry')}</Button>
        </div>
      ) : loading && due.length === 0 ? (
        <SkeletonLine lines={3} />
      ) : due.length === 0 ? (
        <p role="status" className="flex items-center gap-2 py-2" data-testid="home-work-empty">
          <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-success" />{t('dashboard.work.empty')}
        </p>
      ) : null}
      {cut ? <p className="text-sm text-muted-foreground" data-testid="home-work-cut">{t('dashboard.work.cut')}</p> : null}
      {later.length > 0 ? (
        <button type="button" aria-expanded={showLater} onClick={() => setShowLater(!showLater)} className={FOOTER_LINK} data-testid="home-work-later-toggle">
          {t('dashboard.work.later', { count: later.length })}
          <ChevronDown aria-hidden="true" className={cn('size-4', showLater && 'rotate-180')} />
        </button>
      ) : null}
      {showLater && later.length > 0 ? (
        <div data-testid="home-work-later"><WorkRows items={later} label={t('dashboard.work.later', { count: later.length })} {...rows} /></div>
      ) : null}
      {links.length > 0 ? (
        <nav aria-label={t('dashboard.work.elsewhere')} className="border-t pt-3" data-testid="home-work-links">
          <h3 className="text-sm text-muted-foreground">{t('dashboard.work.elsewhere')}</h3>
          <div className="flex flex-wrap items-center gap-x-5">
            {links.map((link) => (
              <Link key={link.to} to={link.to} className={FOOTER_LINK}>{link.label}<ChevronRight aria-hidden="true" className="size-4" /></Link>
            ))}
          </div>
        </nav>
      ) : null}
    </PlainSection>
  );
}
