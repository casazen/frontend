import { useEffect, useState, type CSSProperties } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ChildrenAgesFields } from '@/features/tourist-tax/components/children-ages-fields';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useHostBookingQuote } from '@/queries/use-bookings';
import { getProblemMessage } from '@/lib/api-errors';
import { formatStayDate, isStayDate, nightsBetween } from '@/lib/stay-dates';
import { completeChildrenAges, resizeChildrenAges } from '@/lib/tourist-tax';
import { formatCurrency } from '@/lib/utils';
import { useUiStore } from '@/store/ui-store';
import { bookingFormSchema, type BookingFormValues } from '../schemas/booking.schema';
import { stayDateOf } from '../lib/booking-price';
import { quoteTouristTaxLabel, quoteTouristTaxText } from '../lib/quote-tourist-tax';
import type { Booking, BookingEditLock, HostBookingQuotePayload } from '@/types';
import type { DirectBookingQuote } from '@/types/direct-booking.types';

export interface BookingFormSubmit extends BookingFormValues {
  childrenAges?: number[];
}

interface BookingFormProps {
  booking: Booking;
  stayLock?: BookingEditLock | null;
  /** The values the form opens with instead of those of `booking`: the dates proposed by the planner, or the version of the channel manager. */
  initialValues?: BookingFormSubmit;
  onSubmit: (data: BookingFormSubmit) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  submitError?: string | null;
}

const wholeNumber = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));

/**
 * The change of a booking (PC-07): dates, guests and notes. Dates and guests are locked when the API says so (`stayLock`: a request of the booking
 * site, a booking of a channel, a stay that has started). The price comes from the backend quote, with the tourist tax of BK-03: when the rates of
 * the comune exempt minors by age, the form asks their ages.
 */
export function BookingForm({ booking, stayLock = null, initialValues, onSubmit, onCancel, isLoading, disabled = false, submitError }: BookingFormProps) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const stayLocked = stayLock !== null;
  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitted } } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: initialValues ?? {
      propertyId: booking.propertyId,
      checkInDate: stayDateOf(booking.checkInDate),
      checkOutDate: stayDateOf(booking.checkOutDate),
      numberOfGuests: booking.numberOfGuests,
      numberOfChildren: booking.numberOfChildren ?? 0,
      specialRequests: booking.specialRequests ?? '',
    },
  });

  const [childrenAgesState, setChildrenAges] = useState<(number | null)[]>(initialValues?.childrenAges ?? []);
  const [showAgesMissing, setShowAgesMissing] = useState(false);

  const [propertyId, checkInDate, checkOutDate, numberOfGuests, numberOfChildren] = useWatch({
    control,
    name: ['propertyId', 'checkInDate', 'checkOutDate', 'numberOfGuests', 'numberOfChildren'],
  });
  const adults = numberOfGuests - numberOfChildren;
  const setParty = (nextAdults: number, nextMinors: number) => {
    setValue('numberOfChildren', nextMinors, { shouldDirty: true });
    setValue('numberOfGuests', nextAdults + nextMinors, { shouldDirty: true, shouldValidate: isSubmitted });
  };
  const guestsValid =
    Number.isInteger(numberOfGuests) &&
    numberOfGuests >= 1 &&
    Number.isInteger(numberOfChildren) &&
    numberOfChildren >= 0 &&
    numberOfChildren < numberOfGuests;
  const childrenAges = resizeChildrenAges(childrenAgesState, guestsValid ? numberOfChildren : 0);
  const completeAges = completeChildrenAges(childrenAges);

  const quotePayload: HostBookingQuotePayload | null =
    !stayLocked &&
    !!propertyId &&
    isStayDate(checkInDate ?? '') &&
    isStayDate(checkOutDate ?? '') &&
    checkOutDate > checkInDate &&
    guestsValid
      ? {
          propertyId,
          checkInDate,
          checkOutDate,
          numberOfGuests,
          numberOfChildren,
          ...(completeAges ? { childrenAges: completeAges } : {}),
        }
      : null;
  const quote = useHostBookingQuote(quotePayload);
  const quoteData = quotePayload ? quote.data : undefined;
  const ageRulesApply = quoteData?.touristTax.ageRulesApply === true || quoteData?.childAgesMatter === true;
  const askAges = ageRulesApply && guestsValid && numberOfChildren > 0;

  const submit = handleSubmit(async (values) => {
    if (askAges && !completeAges) {
      setShowAgesMissing(true);
      return;
    }
    setShowAgesMissing(false);
    await onSubmit({ ...values, ...(askAges && completeAges ? { childrenAges: completeAges } : {}) });
  });

  const wasIn = stayDateOf(booking.checkInDate);
  const wasOut = stayDateOf(booking.checkOutDate);
  const nights = isStayDate(checkInDate ?? '') && isStayDate(checkOutDate ?? '') ? nightsBetween(checkInDate, checkOutDate) : 0;
  const added = nights - nightsBetween(wasIn, wasOut);
  const was = (day: string) => formatStayDate(day, i18n.language, { weekday: 'short', day: '2-digit', month: '2-digit' });
  const nightsChange = nights > 0 && added !== 0
    ? t(added > 0 ? 'booking.edit.form.nightsMore' : 'booking.edit.form.nightsLess', { count: Math.abs(added) })
    : null;
  const changeOf = (day: string, before: string, withNights: boolean) =>
    day && day !== before ? [t('booking.edit.form.was', { day: was(before) }), withNights ? nightsChange : null].filter(Boolean).join(': ') : undefined;
  const busy = isLoading || disabled;
  const bottomBar = useUiStore((state) => state.bottomBarVisible);
  const setMobilePrimaryVisible = useUiStore((state) => state.setMobilePrimaryVisible);
  useEffect(() => {
    setMobilePrimaryVisible(true);
    return () => setMobilePrimaryVisible(false);
  }, [setMobilePrimaryVisible]);
  const button = 'max-md:min-h-12 max-md:flex-1 max-md:basis-0 md:h-9 md:px-3 md:text-[13px]';

  return (
    <form onSubmit={submit} className="space-y-4 max-md:pb-24" noValidate>
      <InfoCard
        divided
        title={t('booking.edit.form.stay')}
        aside={stayLocked ? undefined : <p className="text-xs text-muted-foreground" data-testid="booking-reprice-notice">{t('booking.form.repriceNotice')}</p>}
        className="max-md:border-0 max-md:bg-transparent max-md:[&>header]:sr-only"
        bodyClassName="gap-4 max-md:p-0"
      >
        {stayLocked && (
          <p className="flex items-start gap-2.5 rounded-lg border bg-[var(--stone-50)] px-3.5 py-3 text-[13px]" data-testid="booking-stay-locked">
            <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 wrap-break-word">{stayLock === 'Started' ? t('booking.form.stayLockedStarted') : t('booking.form.stayLockedSource')}</span>
          </p>
        )}
        <div className="grid grid-cols-2 items-start gap-4 max-[22rem]:grid-cols-1">
          <Field required={!stayLocked} id="checkInDate" label={t('booking.edit.form.checkIn')} error={errors.checkInDate} hint={changeOf(checkInDate, wasIn, checkOutDate === wasOut)}>
            <Input type="date" disabled={stayLocked} {...register('checkInDate')} />
          </Field>
          <Field required={!stayLocked} id="checkOutDate" label={t('booking.edit.form.checkOut')} error={errors.checkOutDate} hint={changeOf(checkOutDate, wasOut, true)}>
            <Input type="date" disabled={stayLocked} {...register('checkOutDate')} />
          </Field>
        </div>
        <div className="grid grid-cols-2 items-start gap-4 max-[22rem]:grid-cols-1">
          <Field required={!stayLocked} id="adults" label={t('booking.edit.form.adults')} error={errors.numberOfGuests}>
            <Input type="number" inputMode="numeric" min={1} disabled={stayLocked} value={Number.isNaN(adults) ? '' : adults}
              onChange={(event) => setParty(wholeNumber(event.target.value), numberOfChildren)} />
          </Field>
          <Field id="numberOfChildren" label={t('booking.edit.form.minors')} error={errors.numberOfChildren} hint={ageRulesApply ? t('booking.form.numberOfChildrenHint') : undefined}>
            <Input type="number" inputMode="numeric" min={0} disabled={stayLocked} value={Number.isNaN(numberOfChildren) ? '' : numberOfChildren}
              onChange={(event) => setParty(Number.isNaN(adults) ? 1 : adults, event.target.value === '' ? 0 : Number(event.target.value))} />
          </Field>
        </div>
        {askAges && (
          <div className="space-y-2">
            <ChildrenAgesFields
              ages={childrenAges}
              idPrefix="booking"
              showMissing={showAgesMissing}
              onChange={(next) => {
                setShowAgesMissing(false);
                setChildrenAges(next);
              }}
            />
            {showAgesMissing && (
              <p role="alert" className="text-sm text-destructive" data-testid="booking-ages-missing">
                {t('booking.form.childrenAgesMissing')}
              </p>
            )}
          </div>
        )}
        <Field id="specialRequests" label={t('booking.edit.form.notes')} error={errors.specialRequests}>
          <Textarea {...register('specialRequests')} placeholder={t('booking.form.specialRequestsPlaceholder')} rows={3} />
        </Field>
        {quotePayload && (
          <StayPriceSummary
            quote={quoteData}
            isLoading={quote.isLoading}
            error={quote.isError ? (getProblemMessage(quote.error, t) ?? t('booking.form.price.loadError')) : null}
          />
        )}
        {submitError && <Alert variant="danger" data-testid="booking-submit-error">{submitError}</Alert>}
        <div style={{ '--actions-bottom': bottomBar ? 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' : 'env(safe-area-inset-bottom, 0px)' } as CSSProperties}
          className="flex items-center justify-between gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-(--actions-bottom) max-md:z-40 max-md:border-t max-md:bg-card max-md:px-4 max-md:py-2.5 md:-mx-5 md:-mb-4 md:rounded-b-lg md:border-t md:bg-[var(--stone-50)] md:px-5 md:py-3.5">
          <Button type="button" variant={phone ? 'outline' : 'ghost'} className={button} disabled={busy} onClick={onCancel}>
            {phone ? t('booking.form.cancel') : t('booking.edit.backToBooking')}
          </Button>
          <Button type="submit" className={button} disabled={busy}>
            {isLoading ? t('booking.form.saving') : t('booking.edit.form.save')}
          </Button>
        </div>
      </InfoCard>
    </form>
  );
}

interface StayPriceSummaryProps {
  quote?: DirectBookingQuote;
  isLoading: boolean;
  error: string | null;
}

function StayPriceSummary({ quote, isLoading, error }: StayPriceSummaryProps) {
  const { t } = useTranslation();

  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive" data-testid="booking-price-error">
        {error}
      </p>
    );
  }
  if (!quote) {
    return isLoading ? (
      <p className="text-sm text-muted-foreground" data-testid="booking-price-loading">
        {t('booking.form.price.loading')}
      </p>
    ) : null;
  }

  const money = (value: number) => formatCurrency(value, quote.currency);
  const taxText = quoteTouristTaxText(quote.touristTax, t, money);

  return (
    <dl className="rounded-lg bg-muted p-4 space-y-1 text-sm" data-testid="booking-price-summary">
      <div className="flex justify-between">
        <dt className="text-muted-foreground">
          {t('booking.form.price.lodging', { count: quote.nights, perNight: money(quote.nightlyRate) })}
        </dt>
        <dd>{money(quote.lodgingTotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">{t('booking.form.price.cleaning')}</dt>
        <dd>{money(quote.cleaningFee)}</dd>
      </div>
      {(quote.childrenSupplement ?? 0) > 0 ? (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t('booking.form.price.childrenSupplement')}</dt>
          <dd>{money(quote.childrenSupplement ?? 0)}</dd>
        </div>
      ) : null}
      {(quote.petSupplement ?? 0) > 0 ? (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t('booking.form.price.petSupplement')}</dt>
          <dd>{money(quote.petSupplement ?? 0)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between">
        <dt className="text-muted-foreground">{quoteTouristTaxLabel(quote.touristTax, t)}</dt>
        <dd data-testid="booking-price-tax">{taxText}</dd>
      </div>
      <div className="flex justify-between border-t pt-1 font-semibold">
        <dt>{t('booking.form.price.total')}</dt>
        <dd data-testid="booking-price-total">{money(quote.totalPrice)}</dd>
      </div>
    </dl>
  );
}
