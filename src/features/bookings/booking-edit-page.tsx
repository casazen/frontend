import { CalendarDays, House, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { Button } from '@/components/ui/button';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { DeskLines } from '@/components/shared/desk/desk';
import { Alert } from '@/components/ui/alert';
import { BookingForm, type BookingFormSubmit } from './components/booking-form';
import { BookingEditSettlement, BookingEditSettlementResult } from './components/booking-edit-settlement';
import { BookingEditSync } from './components/booking-edit-sync';
import { OtaChangeGuidance } from './components/ota-change-guidance';
import { BookingAttendanceBadge } from './components/booking-attendance-badge';
import { BOOKINGS_PATH } from './lib/booking-list-query';
import { BookingSentence } from './workspace/booking-workspace-header';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useBooking, useBookingEditQuote, useRetryOctorateSync, useUpdateBooking } from '@/queries/use-bookings';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { formatStayDate, isStayDate, nightsBetween } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { Booking, BookingEditQuote, BookingEditSettlement as SavedSettlement, UpdateBookingDto } from '@/types';
import { channelGuidanceOf, channelVersionChange, settlementHasMoney, stayChanged, stayLockOf } from './lib/booking-change';
import { useSyncWatch } from './lib/use-sync-watch';

type Step =
  | { name: 'form' }
  | { name: 'review'; change: UpdateBookingDto; quote: BookingEditQuote }
  | { name: 'saved'; settlement: SavedSettlement | undefined };

function changeOf(data: BookingFormSubmit): UpdateBookingDto {
  return {
    checkInDate: data.checkInDate,
    checkOutDate: data.checkOutDate,
    numberOfGuests: data.numberOfGuests,
    numberOfChildren: data.numberOfChildren,
    ...(data.childrenAges ? { childrenAges: data.childrenAges } : {}),
    specialRequests: data.specialRequests,
  };
}

/** The dates proposed by «Sposta»: they open the form, and the host still reads what they do to the money before saving. */
function movedStayOf(booking: Booking, checkIn: string | null, checkOut: string | null): BookingFormSubmit | undefined {
  if (!checkIn || !checkOut || !isStayDate(checkIn) || !isStayDate(checkOut) || checkOut <= checkIn) return undefined;
  return {
    propertyId: booking.propertyId,
    checkInDate: checkIn,
    checkOutDate: checkOut,
    numberOfGuests: booking.numberOfGuests,
    numberOfChildren: booking.numberOfChildren ?? 0,
    specialRequests: booking.specialRequests ?? '',
  };
}

/**
 * `/app/short-rent/bookings/:id/edit` (PC-07, E08/F03/US02): dates, guests and notes of a booking. Only a booking the API says may be changed shows the form; one of a
 * channel that is closed for the change shows the one sentence that says how to ask the guest or the channel, and no form. For a confirmed booking of the booking site the
 * money follows the price: the host reads what the change does with it (`edit-quote`) before confirming. After the save the page says where the channel manager stands:
 * being sent, failed with "Retry now", or in conflict with both versions and the two choices; it asks again by itself while the answer is to come.
 */
export function BookingEditPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const watch = useSyncWatch();
  const query = useBooking(id!, { fresh: true, refetchInterval: (current) => watch.interval(current?.octorateSync) });
  const { data: booking, isLoading, isError, error, refetch } = query;
  const updateBooking = useUpdateBooking();
  const editQuote = useBookingEditQuote();
  const retry = useRetryOctorateSync();
  const [step, setStep] = useState<Step>({ name: 'form' });
  const [formValues, setFormValues] = useState<BookingFormSubmit | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  const detailPath = `/app/short-rent/bookings/${id}`;
  const busy = updateBooking.isPending || editQuote.isPending || retry.isPending;
  const readAfterOpen = query.dataUpdatedAt >= watch.openedAt;

  const askAgain = (overwrite: boolean) => {
    if (!id) return;
    setRetryError(null);
    retry.mutate(
      { id, overwrite },
      {
        onSuccess: () => watch.ask(),
        onError: (failure) => setRetryError(getProblemMessage(failure, t) ?? t('booking.edit.sync.retryFailed')),
      },
    );
  };

  const checkAgain = () => {
    watch.ask();
    void refetch();
  };

  if (isLoading || (!isError && !readAfterOpen)) {
    return <LoadingScreen message={t('booking.edit.loading')} className="h-auto flex-1" />;
  }

  const gone = isError && getHttpStatus(error) === 404;
  if (isError && !gone && !readAfterOpen) {
    return (
      <AppShell>
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-5 py-12 text-center" role="alert">
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-md bg-danger-soft text-danger-foreground"><TriangleAlert className="size-4" /></span>
          <p className="font-semibold">{getProblemMessage(error, t) ?? t('booking.detailPage.loadError')}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t('booking.detailPage.retry')}
          </Button>
        </div>
      </AppShell>
    );
  }

  if (gone || !booking) {
    return (
      <AppShell>
        <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-5 py-12 text-center">
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-md bg-muted text-foreground/70"><Search className="size-4" /></span>
          <h2 className="font-semibold">{t('booking.edit.notFound')}</h2>
          <p className="text-sm text-muted-foreground">{t('booking.edit.notFoundDescription')}</p>
          <Button asChild variant="outline" size="sm"><Link to={BOOKINGS_PATH}>{t('booking.create.done.toList')}</Link></Button>
        </div>
      </AppShell>
    );
  }

  const guestName = `${booking.guest.firstName} ${booking.guest.lastName}`;
  const stayLock = stayLockOf(booking);
  const proposed = stayLock === null ? movedStayOf(booking, searchParams.get('checkIn'), searchParams.get('checkOut')) : undefined;
  const modifyGuidance = channelGuidanceOf(booking.changeOptions, 'modify');
  // The money of an edit is the business of who may read payments: the quote is asked only for them (the API refuses it otherwise), and so is what the save did with it.
  const canReadPayments = hasPermission('short-rent', 'payment.read');
  const reviewsMoney = booking.source === 'Direct' && stayLock === null && canReadPayments;
  const channelChange = stayLock === null ? channelVersionChange(booking, booking.octorateSync?.octorateVersion) : null;
  const chooseChannelVersion = channelChange
    ? () => {
        setFormValues({ propertyId: booking.propertyId, ...channelChange });
        setFormKey((key) => key + 1);
        setSubmitError(null);
        setStep({ name: 'form' });
      }
    : undefined;

  const afterSave = (answered: SavedSettlement | undefined) => {
    const settlement = canReadPayments ? answered : undefined;
    if (settlementHasMoney(settlement) || booking.octorateSync != null) {
      watch.ask();
      setStep({ name: 'saved', settlement });
    } else {
      navigate(detailPath);
    }
  };

  const save = async (change: UpdateBookingDto, from: 'form' | 'review') => {
    if (!id) return;
    try {
      const saved = await updateBooking.mutateAsync({ id, data: change });
      afterSave(saved.settlement);
    } catch (failure) {
      const message = getProblemMessage(failure, t) ?? t('toast.bookingUpdateFailed');
      if (from === 'review') setReviewError(message);
      else setSubmitError(message);
    }
  };

  const handleSubmit = async (data: BookingFormSubmit) => {
    if (!id) return;
    const change = changeOf(data);
    setSubmitError(null);
    setReviewError(null);
    setFormValues(data);

    if (!reviewsMoney || !stayChanged(booking, change)) {
      await save(change, 'form');
      return;
    }

    try {
      const quote = await editQuote.mutateAsync({ id, data: change });
      setStep({ name: 'review', change, quote });
    } catch (failure) {
      setSubmitError(getProblemMessage(failure, t) ?? t('booking.edit.review.quoteFailed'));
    }
  };

  const hasConflict = booking.octorateSync?.state === 'Conflict';
  const sync = (
    <div data-guide={hasConflict ? 'sync-conflict' : undefined} className="rounded-lg">
      <BookingEditSync
        booking={booking}
        busy={busy}
        retryError={retryError}
        onRetry={askAgain}
        onUseChannelVersion={chooseChannelVersion}
        waitOver={watch.waitOver}
        onCheckAgain={checkAgain}
        checking={query.isFetching}
      />
    </div>
  );

  return (
    <AppShell>
      <div className="space-y-5">
        {flags.bookingWorkspace ? (
          <div className="space-y-2">
            <PageHeader
              crumbs={[
                { label: t('nav.bookings'), to: BOOKINGS_PATH },
                { label: [guestName, booking.bookingCode].filter(Boolean).join(' · '), to: detailPath },
                { label: t('booking.edit.title') },
              ]}
              title={t('booking.edit.title')}
              description={t('booking.edit.workspaceDescription', { name: guestName })}
            />
            <div className="flex min-w-0 flex-wrap items-center gap-2" data-testid="booking-edit-head">
              <BookingSentence booking={booking} />
              <BookingAttendanceBadge booking={booking} />
            </div>
          </div>
        ) : (
          <PageHeader
            title={t('booking.edit.title')}
            description={t('booking.edit.description', { name: guestName })}
          />
        )}

        {step.name !== 'saved' && !flags.bookingWorkspace && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-muted/40 px-4 py-3 text-sm">
            {booking.propertyName && <span className="flex items-center gap-2 font-medium"><House aria-hidden className="size-4 text-primary-text" />{booking.propertyName}</span>}
            <span className="flex items-center gap-2"><CalendarDays aria-hidden className="size-4 text-primary-text" />{formatStayDate(booking.checkInDate, i18n.language)} → {formatStayDate(booking.checkOutDate, i18n.language)}</span>
            {booking.bookingCode && <span className="rounded-md bg-card px-2 py-1 font-mono">{booking.bookingCode}</span>}
          </div>
        )}
        {step.name === 'saved' ? (
          <div className={FOCUS_COLUMN}>
            <div className="space-y-4 rounded-lg border bg-card p-5" data-testid="booking-edit-saved">
              <p role="status" className="font-medium">
                {t('booking.edit.saved.title')}
              </p>
              {step.settlement && settlementHasMoney(step.settlement) && <BookingEditSettlementResult settlement={step.settlement} />}
              {sync}
              <Button type="button" onClick={() => navigate(detailPath)} data-testid="booking-edit-back">
                {t('booking.edit.backToBooking')}
              </Button>
            </div>
          </div>
        ) : stayLock === 'Cancelled' || booking.status === 'Cancelled' ? (
          <div className="space-y-3 rounded-lg border bg-card px-5 py-6 text-center" data-testid="booking-not-editable">
            <p className="text-sm text-muted-foreground">{t('booking.edit.notEditable')}</p>
            <Link to={detailPath} className="text-primary hover:underline text-sm">
              {t('booking.edit.backToBooking')}
            </Link>
          </div>
        ) : modifyGuidance ? (
          <div className="space-y-3 rounded-lg border bg-card px-5 py-6 text-center" data-testid="booking-edit-channel-guidance">
            <OtaChangeGuidance action="modify" channel={modifyGuidance.channel} className="mx-auto" />
            <Link to={detailPath} className="text-primary hover:underline text-sm">
              {t('booking.edit.backToBooking')}
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
              {sync}
              {step.name === 'review' && (
                <EditReview
                  change={step.change}
                  quote={step.quote}
                  canMoveMoney={hasPermission('short-rent', 'payment.write')}
                  busy={busy}
                  error={reviewError}
                  language={i18n.language}
                  onConfirm={() => {
                    setReviewError(null);
                    void save(step.change, 'review');
                  }}
                  onBack={() => {
                    setReviewError(null);
                    setStep({ name: 'form' });
                  }}
                />
              )}
              <BookingForm
                  key={formKey}
                  booking={booking}
                  stayLock={stayLock}
                  initialValues={formValues ?? proposed}
                  onSubmit={handleSubmit}
                  onCancel={() => navigate(detailPath)}
                  isLoading={updateBooking.isPending || editQuote.isPending}
                  disabled={retry.isPending}
                  submitError={submitError}
                />
          </div>
        )}
      </div>
    </AppShell>
  );
}

interface EditReviewProps {
  change: UpdateBookingDto;
  quote: BookingEditQuote;
  /** The caller may write payments: a change that moves money needs it (403 `booking_edit_payment_permission_required` otherwise). */
  canMoveMoney: boolean;
  busy: boolean;
  error: string | null;
  language: string;
  onConfirm: () => void;
  onBack: () => void;
}

function EditReview({ change, quote, canMoveMoney, busy, error, language, onConfirm, onBack }: EditReviewProps) {
  const { t } = useTranslation();
  const money = (value: number) => formatCurrency(value, quote.currency);
  const from = formatStayDate(change.checkInDate, language, { day: '2-digit', month: '2-digit' });
  const to = formatStayDate(change.checkOutDate, language, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const blocked = quote.action !== 'none' && !canMoveMoney;

  return (
    <ListPanel
      open
      onOpenChange={(open) => {
        if (!open && !busy) onBack();
      }}
      eyebrow={t('booking.edit.review.eyebrow')}
      title={t('booking.edit.review.title')}
      description={t('booking.edit.review.description')}
      testId="booking-edit-review"
      footer={
        <div className="flex w-full justify-between gap-2 max-md:[&>*]:min-h-12 max-md:[&>*]:flex-1">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onBack} data-testid="booking-edit-review-back">
            {t('booking.edit.review.back')}
          </Button>
          <Button type="button" size="sm" disabled={busy || blocked} onClick={onConfirm} data-testid="booking-edit-review-confirm">
            {busy ? t('booking.form.saving') : t('booking.edit.review.confirm')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <DeskLines
          lines={[
            { label: t('booking.edit.review.dates'), value: `${from} → ${to} · ${t('booking.create.stay.nights', { count: nightsBetween(change.checkInDate, change.checkOutDate) })}` },
            { label: t('booking.edit.review.guests'), value: t('booking.list.guestCount', { count: change.numberOfGuests }) },
            { label: t('booking.edit.review.before'), value: money(quote.previousTotal) },
            { label: t('booking.edit.review.total'), value: <span data-testid="booking-edit-review-total">{money(quote.newTotal)}</span>, total: true },
          ]}
        />
        <BookingEditSettlement quote={quote} />
        {blocked && <Alert variant="danger" data-testid="booking-edit-review-blocked">{t('apiErrors.codes.bookingEditPaymentPermissionRequired')}</Alert>}
        {error && <Alert variant="danger" data-testid="booking-edit-review-error">{error}</Alert>}
      </div>
    </ListPanel>
  );
}
