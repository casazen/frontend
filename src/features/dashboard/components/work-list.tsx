import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CalendarX2, Check, CheckCircle2, Clock, Coins, FileText, IdCard, ListChecks, LogOut, MessageSquare, RefreshCw, Wrench, X, type LucideIcon,
} from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { cn } from '@/lib/utils';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { TASK_ICONS } from '@/features/stay-journey/stay-journey-model';
import { groupWork, workReason, workSubject, type WorkItem } from '../lib/work-model';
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

export interface WorkFilter {
  id: string;
  text: string;
  clearLabel: string;
  empty: string;
  matches: (item: WorkItem) => boolean;
  onClear: () => void;
}

interface WorkListProps {
  items: readonly WorkItem[];
  today: string;
  calendar?: HostCalendarResponse;
  pickedId?: string;
  filters?: readonly WorkFilter[];
  onPick: (item: WorkItem) => void;
  allHref?: string;
}

const PREVIEW_SIZE = 2;

export function WorkList({ items, today, calendar, pickedId, filters = [], onPick, allHref }: WorkListProps) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const matching = items.filter((item) => filters.every((filter) => filter.matches(item)));
  const preview = matching.slice(0, PREVIEW_SIZE);
  const selected = pickedId ? matching.find(item => item.row.id === pickedId) : undefined;
  if (selected && !preview.includes(selected)) preview[PREVIEW_SIZE - 1] = selected;
  const groups = groupWork(matching);
  const action = allHref ? { href: allHref, actionLabel: t('dashboard.work.openTodo') } : {};

  return (
    <PlainSection title={t('dashboard.work.title')} count={matching.length || undefined} data-testid="home-work" {...action}>
      {filters.length > 0 ? (
        <p className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <span key={filter.id} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-primary bg-primary-soft ps-3 text-xs font-semibold"
              data-testid={`home-work-filter-${filter.id}`}>
              {filter.text}
              <button type="button" className="grid size-9 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
                aria-label={filter.clearLabel} onClick={filter.onClear}>
                <X aria-hidden="true" className="size-4" />
              </button>
            </span>
          ))}
        </p>
      ) : null}
      {matching.length === 0 ? (
        <p role="status" className="flex items-center gap-2 py-2 text-sm text-foreground/75">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-success" />
          {filters[0]?.empty ?? t('dashboard.work.empty')}
        </p>
      ) : (
        <div className="overflow-hidden rounded-md border bg-card">
          {matching.length > PREVIEW_SIZE && (
            <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
              className="min-h-11 w-full border-b px-3 text-start text-sm font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4">
              {expanded ? t('dashboard.todo.showLess') : t('dashboard.todo.seeAll', { count: matching.length })}
            </button>
          )}
          {groups.map(({ group, items: grouped }) => {
            const visible = expanded ? grouped : grouped.filter(item => preview.includes(item));
            if (!visible.length) return null;
            return (
              <section key={group} aria-labelledby={`home-work-${group}`} data-testid={`home-work-${group}`}>
                <h3 id={`home-work-${group}`} className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:px-4">
                  {t(`dashboard.work.groups.${group}`)} · {grouped.length}
                </h3>
                <ul role="list" className="divide-y border-b last:border-b-0">
                  {visible.map((item) => {
                    const Icon = workIconOf(item);
                    const picked = pickedId === item.row.id;
                    const reason = workReason(item.row, t);
                    return (
                      <li key={item.row.id} data-testid="home-work-item" data-selected={picked || undefined}
                        className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 sm:flex-nowrap sm:px-4', picked && 'bg-primary-soft shadow-[inset_4px_0_var(--color-primary)]')}>
                        <button type="button" aria-pressed={picked} onClick={() => onPick(item)}
                          className="flex min-h-11 min-w-0 flex-1 basis-56 items-start gap-3 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-ring">
                          <span aria-hidden="true" className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border', group === 'now' ? 'border-primary text-primary-text' : 'text-muted-foreground')}>
                            <Icon className="size-3.5" />
                          </span>
                          <span className="min-w-0 space-y-0.5">
                            <span className="block font-semibold wrap-anywhere">{item.row.title}</span>
                            <span className="block text-sm wrap-anywhere">{workSubject(item, today, calendar, t, i18n.language)}</span>
                            {reason ? (
                              <span className="flex items-start gap-1.5 text-sm text-muted-foreground" data-testid="home-work-reason">
                                <Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{reason}
                              </span>
                            ) : null}
                          </span>
                        </button>
                        {item.row.action ? (
                          <div className="flex shrink-0 flex-wrap items-center gap-2 ps-10 sm:ps-0">
                            <RowActionControl action={item.row.action} name={item.row.subject ?? item.row.title} />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </PlainSection>
  );
}
