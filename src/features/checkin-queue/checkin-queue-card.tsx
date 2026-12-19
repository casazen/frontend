import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Camera, CalendarClock, MessageSquare, Send, UserRound } from 'lucide-react';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { STATE_LOOK, STEP_ICONS, TONE_CLASSES } from '@/features/stay-journey/stay-journey-model';
import { getProblemCode } from '@/lib/api-errors';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { formatRomeDateTime, formatStayDate, nightsBetween } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useResendCheckInLink } from '@/queries/use-checkin';
import { useRemindCheckIn } from '@/queries/use-stay-journey';
import { useRequestNewPhoto } from '@/queries/verification';
import type { CheckinQueueFilter, CheckinQueueItem } from '@/types/checkin-queue.types';
import { cardKindOf, taskTypeOf } from './checkin-queue-model';

interface CheckinQueueCardProps {
  item: CheckinQueueItem;
  filter: CheckinQueueFilter;
  canWrite: boolean;
  canMessage: boolean;
  /** Who may decide an identity may also ask the guest for a new photo. */
  canDecide?: boolean;
  onOpen: (item: CheckinQueueItem) => void;
}

const WHEN = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const;

export function CheckinQueueCard({ item, filter, canWrite, canMessage, canDecide = false, onOpen }: CheckinQueueCardProps) {
  const { t, i18n } = useTranslation();
  const kind = cardKindOf(item, filter);
  const guestTurn = filter === 'awaitingGuest';
  const nights = nightsBetween(item.arrival, item.departure);
  const stay = `${formatStayDate(item.arrival, i18n.language, { day: 'numeric', month: 'short' })}–${formatStayDate(item.departure, i18n.language, { day: 'numeric', month: 'short' })}`;
  const titleId = `checkin-card-${item.bookingId}`;
  const openCase = taskTypeOf(item, filter) === 'identity';

  return (
    <article
      aria-labelledby={titleId}
      className={cn('space-y-3 rounded-xl border bg-card p-4', item.arrivalBlocked ? 'border-destructive/50' : guestTurn ? 'border-border' : 'border-warning-border')}
      data-testid="checkin-queue-card"
      data-blocked={item.arrivalBlocked || undefined}
    >
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={titleId} className="text-base font-semibold">{t(`checkinQueue.kind.${kind}`)}</h2>
          <span className={cn('inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium', guestTurn ? 'bg-info-soft text-info-foreground' : 'bg-warning-soft text-warning-foreground')}>
            {guestTurn ? <UserRound aria-hidden="true" className="size-3.5" /> : <CalendarClock aria-hidden="true" className="size-3.5" />}
            {t(`checkinQueue.pill.${filter}`)}
          </span>
          {item.arrivalBlocked && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
              <AlertTriangle aria-hidden="true" className="size-3.5" />{t('stayJourney.strip.blocked')}
            </span>
          )}
        </div>
        <p className="break-words text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{item.guestName}</span>
          {' · '}
          {item.propertyShortCode && <span className="me-1 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">{item.propertyShortCode}</span>}
          {item.propertyName}
          {` · ${stay}, ${t('checkinQueue.nights', { count: nights })} · ${item.bookingCode}`}
        </p>
      </header>

      <ul className="flex flex-wrap gap-1.5" aria-label={t('checkinQueue.stepsLabel')}>
        {item.steps.map((step) => {
          const look = STATE_LOOK[step.state];
          const Icon = STEP_ICONS[step.key];
          return (
            <li key={step.key} className={cn('inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset', TONE_CLASSES[look.tone])} data-testid={`checkin-step-${step.key}`}>
              <Icon aria-hidden="true" className="size-3.5 shrink-0" />
              {`${step.label} · ${step.text}`}
            </li>
          );
        })}
      </ul>

      {item.caseReason?.text && (
        <p className="text-sm" data-testid="checkin-queue-reason">
          <span className="font-medium">{t('checkinQueue.reason')}</span> {item.caseReason.text}
        </p>
      )}
      <p className={cn('text-sm', item.arrivalBlocked && 'font-medium text-destructive')} data-testid="checkin-queue-deadline">
        {item.arrivalAt ? t('checkinQueue.arrives', { when: formatRomeDateTime(item.arrivalAt, i18n.language, WHEN) }) : t('checkinQueue.arrivesDay', { day: formatStayDate(item.arrival, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }) })}
        {item.decideBy && !guestTurn ? ` ${t('checkinQueue.decideBy', { when: formatRomeDateTime(item.decideBy, i18n.language, WHEN) })}` : ''}
      </p>
      {guestTurn && (item.lastReminderAt || item.nextReminderAt) && (
        <p className="text-sm text-muted-foreground" data-testid="checkin-queue-reminders">
          {item.lastReminderAt ? t('checkinQueue.lastReminder', { when: formatRomeDateTime(item.lastReminderAt, i18n.language, WHEN) }) : ''}
          {item.lastReminderAt && item.nextReminderAt ? ' ' : ''}
          {item.nextReminderAt ? t('checkinQueue.nextReminder', { when: formatRomeDateTime(item.nextReminderAt, i18n.language, WHEN) }) : ''}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(filter === 'toVerify' || filter === 'awaitingGuest') && (openCase ? (
          <Button type="button" className="min-h-11" onClick={() => onOpen(item)} data-testid="checkin-queue-open">
            {t('checkinQueue.action.openCase')}
          </Button>
        ) : canWrite ? <RemindButton bookingId={item.bookingId} /> : null)}
        {canDecide && kind === 'identity' && <NewPhotoButton bookingId={item.bookingId} />}
        {canWrite && kind === 'newPhoto' && <ResendLinkButton bookingId={item.bookingId} />}
        {canMessage && (filter === 'toVerify' || filter === 'awaitingGuest') && (
          <Button asChild variant="outline" className="min-h-11">
            <Link to={messagesOfBookingPath(item.bookingId)} data-testid="checkin-queue-message"><MessageSquare aria-hidden="true" />{t('checkinQueue.action.message')}</Link>
          </Button>
        )}
        <Button asChild variant="ghost" className="min-h-11">
          <Link to={`${BOOKINGS_PATH}/${item.bookingId}`} data-testid="checkin-queue-booking">{t('stayJourney.panel.openBooking')}</Link>
        </Button>
      </div>
    </article>
  );
}

function RemindButton({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const remind = useRemindCheckIn(bookingId);
  const send = async () => {
    try {
      await remind.mutateAsync();
      toast.success(t('stayJourney.panel.checkin.reminded'));
    } catch (error) {
      const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
      toast.error(t(code === 'checkin_reminder_too_soon' ? 'stayJourney.panel.checkin.tooSoon'
        : code === 'checkin_already_completed' ? 'stayJourney.panel.checkin.completed' : 'stayJourney.panel.checkin.failed'));
    }
  };
  return (
    <Button type="button" className="min-h-11" onClick={() => void send()} loading={remind.isPending} data-testid="checkin-queue-remind">
      {t('checkinQueue.action.remind')}
    </Button>
  );
}

function NewPhotoButton({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const request = useRequestNewPhoto();
  return (
    <Button type="button" variant="outline" className="min-h-11" onClick={() => request.mutate(bookingId)} loading={request.isPending} data-testid="checkin-queue-new-photo">
      <Camera aria-hidden="true" />{t('checkinQueue.action.newPhoto')}
    </Button>
  );
}

function ResendLinkButton({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const resend = useResendCheckInLink(bookingId);
  return (
    <Button type="button" variant="outline" className="min-h-11" onClick={() => resend.mutate()} loading={resend.isPending} data-testid="checkin-queue-resend-link">
      <Send aria-hidden="true" />{t('checkinQueue.action.resendLink')}
    </Button>
  );
}
