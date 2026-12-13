import { useTranslation } from 'react-i18next';
import { TaskGroups } from '@/features/todo/task-groups';
import { Link } from 'react-router-dom';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { formatStayDate } from '@/lib/stay-dates';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import type { HomeRow } from '../lib/home-model';
import { HomeRowItem } from './home-row';

const VISIBLE = 4;

interface TodoSectionProps {
  rows: HomeRow[];
  followUp?: boolean;
  onlyCheckIn?: boolean;
  incomplete?: boolean;
  loading?: boolean;
  showAll: boolean;
  onToggleAll: () => void;
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
}

function ReminderStatus({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const { data } = useBookingCheckInSession(bookingId);
  if (!data?.reminderSentAt || data.emailStatus !== 'Sent' || !data.sentAt) return null;
  return <p className="text-sm text-muted-foreground">{t('checkInFollowUp.sent')}</p>;
}

export function TodoSection({ rows, onlyCheckIn, followUp, incomplete, loading, showAll, onToggleAll, propertyPhotos }: TodoSectionProps) {
  const { t, i18n } = useTranslation();
  const shown = onlyCheckIn ? rows.filter(row => row.checkInArrival) : followUp || showAll ? rows : rows.slice(0, VISIBLE);
  const action: { actionLabel: string; onAction: () => void } | { actionLabel?: undefined } =
    onlyCheckIn || (followUp ? rows.length > 0 : rows.length > VISIBLE) ? { actionLabel: showAll && !onlyCheckIn ? t('dashboard.todo.showLess') : t('dashboard.todo.seeAll', { count: rows.length }), onAction: onToggleAll } : {};

  return (
    <PlainSection className={followUp ? "py-1" : "rounded-xl border border-border bg-card p-4 sm:p-5"} title={t(followUp ? 'checkInFollowUp.todo' : 'dashboardPendingHeading')} count={followUp ? undefined : rows.length} data-testid="home-todo" {...action}>
      {shown.length > 0 ? (
        <TaskGroups items={shown} typeOf={row => row.taskType ?? 'other'} compact expanded={showAll || onlyCheckIn} summary={row => [row.subject, row.sub ?? row.note?.text].filter(Boolean).join(' · ')} renderItem={row => followUp && row.checkInArrival ? (
            <li key={row.id} className="flex items-start gap-4 py-3"><span aria-hidden="true" className="mt-1 size-10 shrink-0 rounded-full border-[11px] border-amber-50 bg-amber-500"/>
              <div className="space-y-1"><h3 className="font-semibold">{t(row.identityPending ? 'checkInFollowUp.identityPending' : 'checkInFollowUp.incomplete')}</h3>
                <p className="text-sm text-muted-foreground">{t('checkInFollowUp.arrival', { name: row.subject, date: formatStayDate(row.checkInArrival, i18n.language, {day:'numeric',month:'long'}) })}</p>
                {row.sub && <p className="text-sm text-muted-foreground">{row.sub}</p>}
                {row.bookingId && <ReminderStatus bookingId={row.bookingId} />}
                <Link className="inline-flex items-center gap-2 py-1 font-medium text-primary" to={row.to}>{t(row.taskType === 'IdentityVerification' ? 'checkInFollowUp.openReview' : 'checkInFollowUp.manageAccess')}<ArrowRight size={16}/></Link>
              </div>
            </li>
          ) : (
            <HomeRowItem key={row.id} row={row} noteFirst propertyPhotos={propertyPhotos} />
          )} />
      ) : loading || incomplete ? (
        <p role="status" className="py-3 text-sm text-muted-foreground">
          {t(loading ? 'shared.loading.srOnly' : 'dashboardPrioritiesPartial')}
        </p>
      ) : (
        <p className="flex items-center gap-2 py-2 text-sm text-foreground/75" data-testid="home-todo-empty">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-success" />
          <span className="min-w-0">{t('dashboardNoPending')}</span>
        </p>
      )}
    </PlainSection>
  );
}
