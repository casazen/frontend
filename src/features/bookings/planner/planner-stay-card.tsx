import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarClock, CheckCircle2, Clock, Hourglass, Lock, Minus, Send, type LucideIcon } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { STEP_ICONS } from '@/features/stay-journey/stay-journey-model';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useSendCheckInLink } from '@/queries/use-checkin';
import { useProperty } from '@/queries/use-properties';
import { useStayJourney } from '@/queries/use-stay-journey';
import type { Booking } from '@/types';
import type { StayJourneyStep, StayStepKey, StayStepState } from '@/types/stay-journey.types';
import { stayDateOf } from '../lib/booking-price';
import { clockOf } from '../lib/clock-of';

const STAY_STEPS: readonly StayStepKey[] = ['checkin', 'alloggiati', 'cleaning'];

const STATE_LOOK: Record<StayStepState, { tone: StatusTone; icon: LucideIcon }> = {
  Done: { tone: 'success', icon: CheckCircle2 },
  YourTurn: { tone: 'warning', icon: AlertCircle },
  Blocked: { tone: 'danger', icon: Lock },
  GuestTurn: { tone: 'info', icon: Clock },
  InProgress: { tone: 'info', icon: Clock },
  Scheduled: { tone: 'info', icon: CalendarClock },
  Waiting: { tone: 'neutral', icon: Hourglass },
  NotRequired: { tone: 'neutral', icon: Minus },
};

export function PlannerStayCard({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const property = useProperty(hasPermission('short-rent', 'property.read') ? booking.propertyId : '').data;
  const journey = useStayJourney(booking.id, flags.stayJourney).data;
  const steps = flags.stayJourney && journey
    ? STAY_STEPS.map((key) => journey.steps.find((step) => step.key === key)).filter((step): step is StayJourneyStep => step !== undefined && step.state !== 'NotRequired')
    : [];
  const day = (value: string) => formatStayDate(stayDateOf(value), i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  const agreedIn = clockOf(booking.agreedCheckInTime);
  const agreedOut = clockOf(booking.agreedCheckOutTime);
  const checkInFrom = clockOf(property?.checkInFrom);
  const checkOutBy = clockOf(property?.checkOutBy);
  const expected = clockOf(booking.expectedArrivalTime);
  const arrivalTimes = [
    agreedIn ? t('booking.agreedTime', { time: agreedIn }) : checkInFrom ? t('booking.detailPage.checkInFrom', { time: checkInFrom }) : '',
    expected && expected !== agreedIn ? t('planner.drawer.expectedAt', { time: expected }) : '',
  ].filter(Boolean).join(' · ');
  const departureTime = agreedOut ? t('booking.agreedTime', { time: agreedOut }) : checkOutBy ? t('booking.detailPage.checkOutBy', { time: checkOutBy }) : '';

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border bg-card px-4 py-3.5 text-sm" aria-labelledby="planner-drawer-stay" data-testid="planner-drawer-stay">
      <h3 id="planner-drawer-stay" className="font-sans text-[0.9375rem] font-semibold">{t('planner.drawer.stayTitle')}</h3>
      <div className="grid grid-cols-2 gap-2">
        <StayDay label={t('planner.drawer.arrival')} value={day(booking.checkInDate)} time={arrivalTimes} testId="planner-drawer-arrival" />
        <StayDay label={t('planner.drawer.departure')} value={day(booking.checkOutDate)} time={departureTime} testId="planner-drawer-departure" />
      </div>
      {steps.length > 0 ? (
        <ul className="space-y-2">
          {steps.map((step) => (
            <li key={step.key} className="flex flex-wrap items-center gap-2" data-testid={`planner-drawer-step-${step.key}`}>
              {createElement(STEP_ICONS[step.key], { 'aria-hidden': true, className: cn('size-4 shrink-0', step.state === 'Done' ? undefined : 'text-warning-foreground') })}
              <span className="min-w-0 flex-1 basis-40">
                {t('planner.drawer.stepLine', { step: step.label, text: step.text })}
                {step.dueAt ? ` · ${t('stayJourney.strip.due', { when: formatRomeDateTime(step.dueAt, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}` : ''}
              </span>
              {step.key === 'checkin' && step.state === 'GuestTurn' ? <CheckInReminder booking={booking} /> : null}
              <StatusPill tone={STATE_LOOK[step.state].tone} icon={STATE_LOOK[step.state].icon}>{t(`stayJourney.state.${step.state}`)}</StatusPill>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function StayDay({ label, value, time, testId }: { label: string; value: string; time: string; testId: string }) {
  return (
    <div className="rounded-md bg-info-soft px-3 py-2" data-testid={testId}>
      <p className="text-xs font-semibold uppercase tracking-wide text-info-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
      {time ? <p className="text-xs text-foreground/75">{time}</p> : null}
    </div>
  );
}

function CheckInReminder({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const identification = useCommercialModule('identification');
  const send = useSendCheckInLink();
  if (!identification || !hasPermission('short-rent', 'booking.write') || booking.status !== 'Confirmed') return null;
  return (
    <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={send.isPending} onClick={() => send.mutate(booking.id)} data-testid="planner-drawer-checkin-reminder">
      <Send aria-hidden="true" />{t('planner.drawer.checkinReminder')}
    </Button>
  );
}
