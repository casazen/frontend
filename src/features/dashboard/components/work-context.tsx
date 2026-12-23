import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BedDouble, BrushCleaning, CalendarRange, Clock, type LucideIcon } from 'lucide-react';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { Button } from '@/components/ui/button';
import { HOME_ACTION } from './home-action';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { channelLabel } from '@/features/bookings/lib/host-timeline';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { formatStayDate } from '@/lib/stay-dates';
import type { DashboardToday } from '@/types/dashboard.types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { arrivalNote, type RowNote } from '../lib/home-model';
import {
  cleaningOf, nextArrivalOf, plannerHrefOf, propertyLabel, stayMoment, workReason, workTitle, type WorkItem, type WorkStay,
} from '../lib/work-model';
import { RowActionControl } from './home-row';
import { NoteLine } from './note-line';

interface WorkContextProps {
  item: WorkItem | null;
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

function WorkContextBody({ item, today, calendar }: Omit<WorkContextProps, 'item' | 'onClose' | 'phone'> & { item: WorkItem }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const drawer = useDetailDrawer();
  const navigate = useNavigate();
  const { stay, propertyId, bookingId } = item;
  const next = propertyId ? nextArrivalOf(propertyId, stay ? stay.checkOut : today.today, bookingId, calendar) : undefined;
  const reason = workReason(item.row, t);
  const notes = statusNotes(stay, today, t);
  const day = stay && stay.checkIn > today.today ? stay.checkIn : today.today;

  return (
    <div className="space-y-4" data-testid="home-work-context">
      <div>
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('dashboard.work.context.activity')}</p>
        <p className="mt-0.5 text-base font-semibold wrap-anywhere">{workTitle(item, t)}</p>
      </div>
      {reason ? (
        <p className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${item.group === 'now' ? 'border-warning-border bg-warning-soft' : 'bg-muted'}`} data-testid="home-work-why">
          <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span><strong>{t(item.group === 'now' ? 'dashboard.work.context.why' : 'dashboard.work.context.detail')}</strong>: {reason}</span>
        </p>
      ) : null}
      <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        {propertyId || item.row.property ? (
          <Fact label={t('dashboard.work.context.property')}>{propertyLabel(propertyId, calendar?.properties, item.row.property?.name)}</Fact>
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
        {item.row.action ? <RowActionControl action={item.row.action} name={item.row.subject ?? workTitle(item, t)} /> : null}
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

export function WorkContext({ item, today, calendar, onClose, phone }: WorkContextProps) {
  const { t } = useTranslation();
  return (
    <Sheet open={item !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side={phone ? 'bottom' : 'right'} aria-describedby={undefined} className={phone ? 'max-h-[85dvh] overflow-y-auto' : 'overflow-y-auto'} data-testid="home-work-sheet">
        <SheetHeader className={phone ? 'px-5 pb-0 pr-14 pt-0' : 'px-5 pb-0 pr-14'}>
          <SheetTitle>{t('dashboard.work.context.title')}</SheetTitle>
        </SheetHeader>
        <div className="px-5 pb-5">{item ? <WorkContextBody item={item} today={today} calendar={calendar} /> : null}</div>
      </SheetContent>
    </Sheet>
  );
}
