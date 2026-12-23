import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarRange, ClipboardCheck, Copy, HandCoins, MoreHorizontal, Sparkles } from 'lucide-react';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { NoticeBar } from '@/components/shared/notice-bar';
import { isFeatureEnabled } from '@/config/feature-flags';
import { AlloggiatiBookingPanel } from '@/features/alloggiati/components/alloggiati-booking-panel';
import { BookingIdentityStatus } from '@/features/bookings/components/booking-identity-status';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { PaymentLinkPanel } from '@/features/bookings/workspace/payments/payment-link-panel';
import { RecordCollectionDialog } from '@/features/bookings/workspace/payments/record-collection-dialog';
import { useGuestDues } from '@/features/bookings/workspace/payments/use-guest-dues';
import { ReminderStatus } from '@/features/dashboard/components/reminder-status';
import { GuestRequestCard } from '@/features/guest-requests/components/guest-request-card';
import { GuestRequestDeclineDialog } from '@/features/guest-requests/components/guest-request-decline-dialog';
import { tabOfRequest } from '@/features/guest-requests/guest-request-model';
import { CasePanel } from '@/features/verification/workbench/case-panel';
import { AccessCodeCard } from '@/features/verification/workbench/access-code-dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemCode } from '@/lib/api-errors';
import { copyTextToClipboard, formatCurrency } from '@/lib/utils';
import { useBookingMoney } from '@/queries/use-booking-workspace';
import { useBooking } from '@/queries/use-bookings';
import { useCreateCheckInLink } from '@/queries/use-checkin';
import { useGuestExtraRequest } from '@/queries/use-guest-extra-requests';
import { useRemindCheckIn } from '@/queries/use-stay-journey';
import { usePendingVerifications } from '@/queries/verification';
import type { GuestExtraRequest } from '@/types/guest-extra-request.types';
import type { StayTaskType } from '@/types/stay-journey.types';
import type { AccessCodeDelivery } from '@/types/verification.types';
import { plannerPathOf } from '../stay-journey-model';
import { PaymentReminder } from './payment-reminder';

export interface TaskBodyProps {
  type: StayTaskType;
  bookingId: string;
  guestName: string;
  refId: string | null;
  canDecide: boolean;
  text?: string;
  arrival?: string;
  arrivalNote?: { text: string; blocked: boolean };
  /** Set right after the approval, also as null: what happened to the access code. */
  delivery?: AccessCodeDelivery | null;
  onApproved?: (delivery: AccessCodeDelivery | null) => void;
  onDone: () => void;
}

/** One body per kind of task, the same wherever the panel opens: the queues, Da fare, the dashboard and the stay path of the booking. */
export function TaskBody(props: TaskBodyProps) {
  switch (props.type) {
    case 'identity':
      return <IdentityBody {...props} />;
    case 'extraRequest':
      return <ExtraRequestBody {...props} />;
    case 'checkin':
      return <CheckInBody {...props} />;
    case 'alloggiati':
      return <AlloggiatiBody {...props} />;
    case 'payment':
      return <PaymentBody {...props} />;
    case 'accessCode':
      return <AccessCodeBody {...props} />;
    case 'cleaning':
      return <CleaningBody {...props} />;
    case 'conflict':
      return <ConflictBody {...props} />;
  }
}

function TaskText({ text }: { text?: string }) {
  return text ? <p className="text-sm" data-testid="task-text">{text}</p> : null;
}

function IdentityBody({ bookingId, guestName, canDecide, onDone, onApproved, arrivalNote }: TaskBodyProps) {
  const { flags } = useFeatureFlags();
  if (canDecide && isFeatureEnabled(flags, 'identityOperatorWorkbench')) {
    return <IdentityCase bookingId={bookingId} onDone={onDone} onApproved={onApproved} arrivalNote={arrivalNote} />;
  }
  return <BookingIdentityStatus bookingId={bookingId} guestName={guestName} />;
}

function IdentityCase({ bookingId, onDone, onApproved, arrivalNote }: Pick<TaskBodyProps, 'bookingId' | 'onDone' | 'onApproved' | 'arrivalNote'>) {
  const pending = usePendingVerifications();
  return (
    <CasePanel
      bookingId={bookingId}
      queued={pending.data?.find((item) => item.bookingId === bookingId)}
      onFinished={onDone}
      onApproved={onApproved}
      arrival={arrivalNote}
      inPanel
    />
  );
}

function ExtraRequestBody({ refId, text, onDone }: TaskBodyProps) {
  const request = useGuestExtraRequest(refId ?? '', refId !== null);
  const [declining, setDeclining] = useState<GuestExtraRequest | null>(null);
  const [now] = useState(() => Date.now());
  const wasOpen = useRef(false);
  const decided = request.data ? tabOfRequest(request.data) !== 'todo' : false;
  useEffect(() => {
    if (!request.data) return;
    if (!decided) wasOpen.current = true;
    else if (wasOpen.current) {
      wasOpen.current = false;
      onDone();
    }
  }, [decided, request.data, onDone]);

  if (!refId || !request.data) return <TaskText text={text} />;
  return (
    <>
      <GuestRequestCard request={request.data} now={now} onDecline={setDeclining} />
      <GuestRequestDeclineDialog request={declining} onClose={() => setDeclining(null)} />
    </>
  );
}

function CheckInBody({ bookingId, text }: TaskBodyProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const phone = useMediaQuery(PHONE_QUERY);
  const remind = useRemindCheckIn(bookingId);
  const create = useCreateCheckInLink(bookingId);
  // Kept only in memory: the link opens the guest page. Shown when the browser refuses to copy after the request.
  const [uncopied, setUncopied] = useState<string | null>(null);
  const canWrite = hasPermission('short-rent', 'booking.write');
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
  const copyLink = async () => {
    const issued = await create.mutateAsync().catch(() => null);
    if (!issued) return;
    try {
      await copyTextToClipboard(issued.checkInLink);
      setUncopied(null);
      toast.success(t('checkin.linkCopied'));
    } catch {
      setUncopied(issued.checkInLink);
    }
  };
  const byHand = `${BOOKINGS_PATH}/${bookingId}/check-in`;
  return (
    <div className="space-y-3">
      <TaskText text={text} />
      <ReminderStatus bookingId={bookingId} />
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="min-h-11" onClick={() => void send()} loading={remind.isPending} data-testid="task-checkin-remind">
            {t('stayJourney.taskAction.checkin')}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void copyLink()} loading={create.isPending} data-testid="task-checkin-copy-link">
            <Copy aria-hidden="true" />{t('checkin.copyLink')}
          </Button>
          {phone ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon" className="size-11" aria-label={t('stayJourney.panel.moreActions')} data-testid="task-checkin-more">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link to={byHand} data-testid="task-checkin-by-hand"><ClipboardCheck aria-hidden="true" />{t('stayJourney.panel.checkin.byHand')}</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild variant="outline" className="min-h-11">
              <Link to={byHand} data-testid="task-checkin-by-hand"><ClipboardCheck aria-hidden="true" />{t('stayJourney.panel.checkin.byHand')}</Link>
            </Button>
          )}
        </div>
      )}
      {uncopied && (
        <Input value={uncopied} readOnly className="font-mono text-xs" aria-label={t('checkin.link.copyTitle')} onFocus={(event) => event.currentTarget.select()} data-testid="task-checkin-link" />
      )}
    </div>
  );
}

function AlloggiatiBody({ bookingId, text, arrival }: TaskBodyProps) {
  return (
    <div className="space-y-3">
      <TaskText text={text} />
      <AlloggiatiBookingPanel bookingId={bookingId} checkInDate={arrival ?? ''} />
    </div>
  );
}

function PaymentBody({ bookingId, text }: TaskBodyProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'payment.read');
  const booking = useBooking(bookingId);
  const money = useBookingMoney(bookingId, canRead);
  const dues = useGuestDues(booking.data, money.data) ?? [];
  const [recording, setRecording] = useState(false);
  if (!canRead || !money.data || !booking.data) return <TaskText text={text} />;
  const amount = (value: number) => formatCurrency(value, money.data.currency);
  // The link is the one of a stay entered in CasaZen: a channel collects its own bookings, and the server refuses a reminder for them.
  const channelBooking = Boolean(booking.data.changeOptions?.channel) || money.data.collector === 'Channel';
  const canRemind = hasPermission('short-rent', 'payment.write') && hasPermission('short-rent', 'booking.write') && !channelBooking
    && booking.data.status !== 'Cancelled' && money.data.toCollectFromGuest > 0;
  return (
    <div className="space-y-3">
      <TaskText text={text} />
      <dl className="grid grid-cols-3 gap-2 rounded-lg border p-3 text-sm">
        <div><dt className="text-xs text-muted-foreground">{t('bookingWorkspace.payments.balance')}</dt><dd className="font-medium tabular-nums">{amount(money.data.total)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{t('bookingWorkspace.payments.collected')}</dt><dd className="font-medium tabular-nums">{amount(money.data.collected)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">{t('bookingWorkspace.toCollect')}</dt><dd className="font-semibold tabular-nums text-warning-foreground">{amount(money.data.toCollect)}</dd></div>
      </dl>
      {hasPermission('short-rent', 'payment.write') && dues.length > 0 && (
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setRecording(true)} data-testid="task-payment-record">
          <HandCoins aria-hidden="true" />{t('bookingWorkspace.recordPayment')}
        </Button>
      )}
      {canRemind && <PaymentReminder bookingId={bookingId} />}
      <PaymentLinkPanel booking={booking.data} currency={money.data.currency} dues={dues} />
      <RecordCollectionDialog bookingId={bookingId} currency={money.data.currency} dues={dues} open={recording} onOpenChange={setRecording} />
    </div>
  );
}

function AccessCodeBody({ bookingId, text, canDecide, delivery, onDone }: TaskBodyProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {delivery === undefined ? <TaskText text={text} /> : (
        <NoticeBar tone="success">
          <strong>{t('stayJourney.panel.identityApproved')}</strong> {t('stayJourney.panel.codeUnlocked')}
        </NoticeBar>
      )}
      {canDecide && (
        <>
          <AccessCodeCard bookingId={bookingId} delivery={delivery} />
          <Button type="button" variant="outline" className="min-h-11 w-full" onClick={onDone} data-testid="task-access-code-done">{t('verification.workbench.close')}</Button>
        </>
      )}
    </div>
  );
}

function CleaningBody({ bookingId, text }: TaskBodyProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <TaskText text={text} />
      <Button asChild className="min-h-11">
        <Link to={`/app/short-rent/interventions?bookingId=${encodeURIComponent(bookingId)}`} data-testid="task-cleaning-assign">
          <Sparkles aria-hidden="true" />{t('stayJourney.taskAction.cleaning')}
        </Link>
      </Button>
    </div>
  );
}

function ConflictBody({ arrival, text }: TaskBodyProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <TaskText text={text} />
      <Button asChild className="min-h-11">
        <Link to={plannerPathOf(arrival)} data-testid="task-conflict-planner"><CalendarRange aria-hidden="true" />{t('stayJourney.taskAction.conflict')}</Link>
      </Button>
    </div>
  );
}
