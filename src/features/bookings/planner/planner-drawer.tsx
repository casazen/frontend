import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, ExternalLink, HandCoins, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { canRecordPayment } from '@/features/payments/lib/record-payment';
import { StayPathStrip } from '@/features/stay-journey/stay-path-strip';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency } from '@/lib/utils';
import { useBookingMoney } from '@/queries/use-booking-workspace';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { BookingAttendanceBadge } from '../components/booking-attendance-badge';
import { bookingCanEdit } from '../lib/booking-change';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { BookingSentence } from '../workspace/booking-workspace-header';
import { MoveBookingDialog } from '../workspace/move-booking-dialog';

/**
 * The booking opened from the planner: who and the booking as a sentence on two rows, one «Da incassare» split between guest and
 * channel, the stay path and the four actions. Moving happens only here, with a confirmation: the bars are not dragged.
 */
export function PlannerBookingDrawer({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const money = useBookingMoney(booking.id);
  const [moveOpen, setMoveOpen] = useState(false);
  const guestName = `${booking.guest.firstName} ${booking.guest.lastName ?? ''}`.trim();
  const page = `${BOOKINGS_PATH}/${booking.id}`;
  const canMove = hasPermission('short-rent', 'booking.write') && bookingCanEdit(booking);
  const canRecord = canRecordPayment(booking) && hasPermission('short-rent', 'payment.write') && (money.data?.toCollectFromGuest ?? 0) > 0;

  return (
    <div className="space-y-4 pb-2" data-testid="planner-booking-drawer">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 break-words text-lg font-semibold">{guestName}</p>
          <BookingAttendanceBadge booking={booking} />
        </div>
        <BookingSentence booking={booking} />
      </div>

      {money.data ? <MoneySummary money={money.data} /> : null}

      {flags.stayJourney ? (
        <StayPathStrip bookingId={booking.id} onOpenStep={(step) => navigate(`${page}?step=${step}`)} />
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button asChild className="min-h-11">
          <Link to={page} data-testid="planner-drawer-open"><ExternalLink aria-hidden="true" />{t('planner.drawer.open')}</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={`${page}?tab=messages`} data-testid="planner-drawer-message"><MessageSquare aria-hidden="true" />{t('planner.drawer.message')}</Link>
        </Button>
        {canRecord ? (
          <Button asChild variant="outline" className="min-h-11">
            <Link to={`${page}?tab=payment`} data-testid="planner-drawer-record"><HandCoins aria-hidden="true" />{t('planner.drawer.record')}</Link>
          </Button>
        ) : null}
        {canMove ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setMoveOpen(true)} data-testid="planner-drawer-move">
            <ArrowRightLeft aria-hidden="true" />{t('planner.drawer.move')}
          </Button>
        ) : null}
      </div>
      {canMove ? <MoveBookingDialog booking={booking} open={moveOpen} onOpenChange={setMoveOpen} /> : null}
    </div>
  );
}

function MoneySummary({ money }: { money: BookingMoney }) {
  const { t } = useTranslation();
  const amount = (value: number) => formatCurrency(value, money.currency);
  const split = [
    money.toCollectFromGuest > 0 ? t('planner.drawer.fromGuest', { amount: amount(money.toCollectFromGuest) }) : '',
    money.toCollectFromChannel > 0 ? t('planner.drawer.fromChannel', { amount: amount(money.toCollectFromChannel) }) : '',
  ].filter(Boolean);
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-lg border p-3 text-sm" data-testid="planner-drawer-money">
      <dt className="text-muted-foreground">{t('planner.drawer.total')}</dt>
      <dd className="text-end font-medium tabular-nums">{amount(money.total)}</dd>
      <dt className="text-muted-foreground">{t('planner.drawer.toCollect')}</dt>
      <dd className="text-end">
        {money.toCollect > 0 ? (
          <>
            <strong className="font-semibold tabular-nums text-warning-foreground">{amount(money.toCollect)}</strong>
            {split.length > 0 ? <span className="block text-xs text-muted-foreground">{split.join(' · ')}</span> : null}
          </>
        ) : (
          <span className="text-muted-foreground">{t('planner.drawer.nothingToCollect')}</span>
        )}
      </dd>
      {money.expectedPayout ? (
        <dd className="col-span-2 text-xs text-muted-foreground">{t('planner.drawer.payout', { amount: amount(money.expectedPayout.amount) })}</dd>
      ) : null}
    </dl>
  );
}
