import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BedDouble, BrushCleaning, CalendarRange, ChevronRight, Clock, X, type LucideIcon } from 'lucide-react';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { Button } from '@/components/ui/button';
import { HOME_ACTION } from './home-action';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { channelLabel } from '@/features/bookings/lib/host-timeline';
import type { CalendarActivity } from '@/features/bookings/use-calendar-activities';
import { ActivityIcon } from '@/features/bookings/components/calendar-activities';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { formatStayDate } from '@/lib/stay-dates';
import type { DashboardToday } from '@/types/dashboard.types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { arrivalNote, type RowNote } from '../lib/home-model';
import {
  cleaningOf, nextArrivalOf, plannerHrefOf, propertyLabel, stayMoment, workReason, type WorkItem, type WorkStay,
} from '../lib/work-model';
import { RowActionControl } from './home-row';
import { NoteLine } from './note-line';

export type WorkSubject =
  | { kind: 'item'; item: WorkItem }
  | { kind: 'stay'; stay: WorkStay }
  | { kind: 'activity'; activity: CalendarActivity };

interface WorkContextProps {
  subject: WorkSubject | null;
  today: DashboardToday;
  calendar?: HostCalendarResponse;
  onClose: () => void;
  phone: boolean;
}

const BOOKINGS_PATH = '/app/short-rent/bookings';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere">{children}</dd>
    </>
  );
}

function stayRange(stay: WorkStay, locale: string): string {
  const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' };
  return `${formatStayDate(stay.checkIn, locale, short)} → ${formatStayDate(stay.checkOut, locale, short)}`;
}

type StatusNote = { note: RowNote; icon?: LucideIcon };

function statusNotes(stay: WorkStay | undefined, today: DashboardToday, t: ReturnType<typeof useTranslation>['t']): StatusNote[] {
  if (!stay) return [];
  const notes: StatusNote[] = [];
  if (stay.today?.payment && stay.today.payment.toCollect > 0) {
    notes.push({ note: { text: t('dashboard.work.status.toCollect'), tone: stay.today.payment.overdue ? 'danger' : 'warning' } });
  } else if (stay.paymentState && stay.paymentState !== 'None') {
    notes.push({ note: { text: t(`planner.payment.${stay.paymentState}`), tone: stay.paymentState === 'Paid' ? 'success' : 'warning' } });
  }
  if (stay.today && stay.checkIn === today.today) notes.push({ note: arrivalNote(stay.today, t) });
  const cleaning = cleaningOf(stay, today);
  if (cleaning) {
    notes.push({ note: { text: t('dashboard.today.note.cleaning', { status: getServiceRequestStatusLabel(cleaning.status, t) }), tone: 'neutral' }, icon: BrushCleaning });
  }
  return notes;
}

function WorkContextBody({ subject, today, calendar }: Omit<WorkContextProps, 'onClose' | 'phone'> & { subject: WorkSubject }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const drawer = useDetailDrawer();
  const navigate = useNavigate();
  const item = subject.kind === 'item' ? subject.item : undefined;
  const activity = subject.kind === 'activity' ? subject.activity : undefined;
  const stay = subject.kind === 'stay' ? subject.stay : item?.stay;
  const propertyId = stay?.propertyId ?? item?.propertyId ?? activity?.propertyId ?? null;
  const bookingId = stay?.bookingId ?? item?.bookingId ?? activity?.bookingId ?? null;
  const next = propertyId ? nextArrivalOf(propertyId, stay ? stay.checkOut : today.today, bookingId, calendar) : undefined;
  const reason = item ? workReason(item.row, t) : '';
  const notes = statusNotes(stay, today, t);
  const day = activity?.date ?? (stay && stay.checkIn > today.today ? stay.checkIn : today.today);
  const title = item?.row.title ?? activity?.title ?? [stay?.guestName, stay?.bookingCode].filter(Boolean).join(' · ');

  return (
    <div className="space-y-4" data-testid="home-work-context">
      <div>
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(subject.kind === 'stay' ? 'dashboard.work.context.booking' : 'dashboard.work.context.activity')}</p>
        <p className="mt-0.5 flex items-center gap-2 text-base font-semibold wrap-anywhere">
          {activity ? <ActivityIcon kind={activity.kind} /> : null}{title}
        </p>
      </div>
      {reason ? (
        <p className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${item?.group === 'now' ? 'border-warning-border bg-warning-soft' : 'bg-muted'}`} data-testid="home-work-why">
          <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span><strong>{t(item?.group === 'now' ? 'dashboard.work.context.why' : 'dashboard.work.context.detail')}</strong>: {reason}</span>
        </p>
      ) : null}
      <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        {propertyId || item?.row.property ? (
          <Fact label={t('dashboard.work.context.property')}>{propertyLabel(propertyId, calendar?.properties, item?.row.property?.name ?? activity?.propertyName)}</Fact>
        ) : null}
        {stay ? (
          <>
            {stay.bookingCode || stay.channel ? (
              <Fact label={t('dashboard.work.context.booking')}>{[stay.bookingCode, channelLabel(stay.channel, t)].filter(Boolean).join(' · ')}</Fact>
            ) : null}
            {stay.guestName ? (
              <Fact label={t('dashboard.work.context.guest')}>
                {[stay.guestName, stay.numberOfGuests ? t('dashboard.today.guests', { count: stay.numberOfGuests }) : ''].filter(Boolean).join(' · ')}
              </Fact>
            ) : null}
            <Fact label={t('dashboard.work.context.stay')}>{`${stayRange(stay, locale)} · ${stayMoment(stay, today.today, t, locale)}`}</Fact>
          </>
        ) : null}
        {activity ? (
          <Fact label={t('dashboard.work.context.when')}>
            {[formatStayDate(activity.date, locale, { weekday: 'long', day: 'numeric', month: 'long' }), [activity.startTime, activity.endTime].filter(Boolean).join('–'), activity.supplierName, activity.status].filter(Boolean).join(' · ')}
          </Fact>
        ) : null}
        {propertyId ? (
          <Fact label={t('dashboard.work.context.next')}>
            {next
              ? [next.bookingCode, next.guestName, t('dashboard.work.arrives', { when: formatStayDate(next.checkIn, locale, { weekday: 'short', day: 'numeric', month: 'short' }) })].filter(Boolean).join(' · ')
              : t('dashboard.work.context.nothingNext')}
          </Fact>
        ) : null}
        {notes.length > 0 ? (
          <Fact label={t('dashboard.work.context.status')}>
            <span className="flex flex-wrap gap-x-3 gap-y-1" data-testid="home-work-status">
              {notes.map(({ note, icon }) => <NoteLine key={note.text} note={note} icon={icon} />)}
            </span>
          </Fact>
        ) : null}
      </dl>
      <div className="flex flex-wrap items-stretch gap-2 *:flex-[1_1_10rem]">
        {item?.row.action ? <RowActionControl action={item.row.action} name={item.row.subject ?? item.row.title} /> : null}
        {activity && !bookingId ? (
          <Button asChild variant="outline" size="sm" className={HOME_ACTION}>
            <Link to={activity.href}>{t('calendarAgenda.open')}<ChevronRight aria-hidden="true" className="size-4" /></Link>
          </Button>
        ) : null}
        {bookingId ? (
          <Button type="button" variant="outline" size="sm" className={HOME_ACTION} data-testid="home-work-open-booking"
            onClick={(event) => { if (!drawer.open('booking', bookingId, { opener: event.currentTarget })) navigate(`${BOOKINGS_PATH}/${bookingId}`); }}>
            <BedDouble aria-hidden="true" className="size-4" />{t('dashboard.work.context.openBooking')}
          </Button>
        ) : null}
        <Button asChild variant="outline" size="sm" className={HOME_ACTION}>
          <Link to={plannerHrefOf(day, bookingId, propertyId)} data-testid="home-work-open-planner">
            <CalendarRange aria-hidden="true" className="size-4" />{t('dashboard.work.context.openPlanner')}
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function WorkContext({ subject, today, calendar, onClose, phone }: WorkContextProps) {
  const { t } = useTranslation();
  if (phone) {
    return (
      <Sheet open={subject !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="bottom" aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto" data-testid="home-work-sheet">
          <SheetHeader className="px-5 pb-0 pr-14 pt-0">
            <SheetTitle>{t('dashboard.work.context.title')}</SheetTitle>
          </SheetHeader>
          <div className="px-5 pb-5">{subject ? <WorkContextBody subject={subject} today={today} calendar={calendar} /> : null}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <section aria-labelledby="home-work-context-title" className="min-w-0 space-y-2 xl:sticky xl:top-4" data-testid="home-work-panel">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 id="home-work-context-title" className="text-lg font-semibold">{t('dashboard.work.context.title')}</h2>
        {subject ? (
          <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-9" aria-label={t('dashboard.work.context.close')} onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
      </div>
      <div className="rounded-md border bg-card p-4" aria-live="polite">
        {subject ? <WorkContextBody subject={subject} today={today} calendar={calendar} /> : (
          <p className="text-sm text-muted-foreground">{t('dashboard.work.context.hint')}</p>
        )}
      </div>
    </section>
  );
}
