import { useTranslation } from 'react-i18next';
import { TaskGroups } from '@/features/todo/task-groups';
import { Link } from 'react-router-dom';
import { ReminderStatus } from './reminder-status';
import { formatStayDate } from '@/lib/stay-dates';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { urgencyRank, type HomeRow } from '../lib/home-model';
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

export function TodoSection({ rows, onlyCheckIn, followUp, incomplete, loading, showAll, onToggleAll, propertyPhotos }: TodoSectionProps) {
  const { t, i18n } = useTranslation();
  const ordered = [...rows].sort((a, b) => urgencyRank(a) - urgencyRank(b));
  const shown = onlyCheckIn ? ordered.filter(row => row.taskType === 'CompleteGuestCheckIn' || row.taskType === 'IdentityVerification') : followUp || showAll ? ordered : ordered.slice(0, VISIBLE);
  const action: { actionLabel: string; onAction: () => void } | { actionLabel?: undefined } =
    onlyCheckIn || (followUp ? rows.length > 0 : rows.length > VISIBLE) ? { actionLabel: onlyCheckIn ? t('dashboard.today.action.back') : showAll ? t('dashboard.todo.showLess') : t('dashboard.todo.seeAll', { count: rows.length }), onAction: onToggleAll } : {};

  return (
    <PlainSection
      className="[&>div:first-child]:min-h-11 [&_h2]:tracking-tight [&_h2]:text-(--ink-800)"
      title={t(followUp ? 'checkInFollowUp.todo' : 'dashboardPendingHeading')}
      count={followUp ? undefined : rows.length}
      data-testid="home-todo"
      {...action}
    >
      {shown.length > 0 ? (
        <TaskGroups
          items={shown}
          typeOf={row => row.taskType ?? 'other'}
          compact
          urgent={row => urgencyRank(row) === 0}
          expanded={showAll || onlyCheckIn}
          summary={row => [row.subject, row.note?.text ?? row.sub].filter(Boolean).join(' · ')}
          renderItem={row => followUp && row.checkInArrival ? (
            <li key={row.id} className="space-y-1 py-3 wrap-anywhere">
              <h3 className="font-semibold text-warning-foreground">{t(row.identityPending ? 'checkInFollowUp.identityPending' : 'checkInFollowUp.incomplete')}</h3>
              <p className="text-sm text-muted-foreground">
                {t('checkInFollowUp.arrival', { name: row.subject, date: formatStayDate(row.checkInArrival, i18n.language, { day: 'numeric', month: 'long' }) })}
              </p>
              {row.sub && <p className="text-sm text-muted-foreground">{row.sub}</p>}
              {row.bookingId && <ReminderStatus bookingId={row.bookingId} />}
              <Link className="inline-flex min-h-11 items-center gap-2 font-medium text-primary-text hover:underline" to={row.to}>
                {t(row.taskType === 'IdentityVerification' ? 'checkInFollowUp.openReview' : 'checkInFollowUp.manageAccess')}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </li>
          ) : (
            <HomeRowItem key={row.id} row={row} noteFirst propertyPhotos={propertyPhotos} />
          )}
        />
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
