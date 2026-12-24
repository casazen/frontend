import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { Check, CreditCard, Mail, RefreshCw, Tag, type LucideIcon } from 'lucide-react';
import { WizardSummary, type WizardSummaryItem } from '@/components/shared/wizard/wizard-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ChildrenAgesFields } from '@/features/tourist-tax/components/children-ages-fields';
import { parseEuros } from '@/features/supplier/services/lib/service-money';
import { getProblemMessage } from '@/lib/api-errors';
import { addDays, formatStayDate, isStayDate, nightsBetween, todayInRome } from '@/lib/stay-dates';
import { resizeChildrenAges } from '@/lib/tourist-tax';
import { formatCurrency } from '@/lib/utils';
import { quoteTouristTaxLabel, quoteTouristTaxText } from '../lib/quote-tourist-tax';
import { useHostBookingQuote, useStayAvailability } from '@/queries/use-bookings';
import { useProperties } from '@/queries/use-properties';
import type { HostPaymentArrangement, Property } from '@/types';
import type { DirectBookingQuote } from '@/types/direct-booking.types';
import {
  NEW_BOOKING_MAX_GUESTS,
  NEW_BOOKING_STEP,
  PRICE_NOTE_MAX_LENGTH,
  activeLink,
  agreedTotal,
  portalName,
  toAvailabilityParams,
  toQuotePayload,
  type NewBookingValues,
} from '../lib/new-booking-model';
import { StayAvailabilityNotice } from './stay-availability';

const NO_PROPERTIES: readonly Property[] = [];

function useShortProperties(propertyId: string | undefined) {
  const query = useProperties({ mode: 'short' });
  const list = Array.isArray(query.data) ? query.data : NO_PROPERTIES;
  return { query, list, property: list.find((candidate) => candidate.id === propertyId) };
}

function CountField({ id, label, hint, value, min, max, required, onChange }: {
  id: string; label: string; hint: string; value: number; min: number; max: number; required?: boolean; onChange: (next: number) => void;
}) {
  const [typed, setTyped] = useState<string>();
  return (
    <Field id={id} label={label} hint={hint} required={required}>
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        data-testid={id}
        value={typed ?? value}
        onChange={(event) => {
          setTyped(event.target.value);
          const next = Number(event.target.value);
          if (event.target.value !== '' && Number.isInteger(next) && next >= min && next <= max) onChange(next);
        }}
        onBlur={() => setTyped(undefined)}
      />
    </Field>
  );
}

interface StayStepProps {
  agesMissing: boolean;
  onAgesChange: () => void;
}

export function StayStep({ agesMissing, onAgesChange }: StayStepProps) {
  const { t } = useTranslation();
  const {
    register,
    setValue,
    control,
    formState: { errors },
  } = useFormContext<NewBookingValues>();
  const values = useWatch({ control }) as NewBookingValues;
  const { query: propertiesQuery, list: properties, property } = useShortProperties(values.propertyId);
  useEffect(() => {
    if (propertiesQuery.isSuccess && !values.propertyId && properties.length === 1) {
      setValue('propertyId', properties[0].id, { shouldValidate: true });
    }
  }, [properties, propertiesQuery.isSuccess, setValue, values.propertyId]);

  const payload = toQuotePayload(values);
  const quote = useHostBookingQuote(payload);
  const ageRulesApply = payload !== null && (quote.data?.touristTax.ageRulesApply === true || quote.data?.childAgesMatter === true);
  const askAges = ageRulesApply && values.minors > 0;
  const ages = resizeChildrenAges(values.childrenAges ?? [], values.minors);
  const availabilityParams = toAvailabilityParams(values);
  const availability = useStayAvailability(availabilityParams);

  const today = todayInRome();
  const minCheckOut = addDays(isStayDate(values.checkInDate) ? values.checkInDate : today, 1);
  const nights = nightsBetween(values.checkInDate, values.checkOutDate);
  const total = values.adults + values.minors;
  const capacity = property && Number.isInteger(property.maxGuests) && property.maxGuests > 0 ? property.maxGuests : null;

  const changeMinors = (next: number) => {
    onAgesChange();
    setValue('minors', next, { shouldDirty: true });
    setValue('childrenAges', resizeChildrenAges(values.childrenAges ?? [], next), { shouldDirty: true });
  };

  return (
    <div className="min-w-0 space-y-4">
      <p className="text-xs text-muted-foreground max-md:hidden">{t('booking.create.stay.required')}</p>
      <div className="space-y-2">
        <Field required hint={capacity !== null && total <= capacity ? t('booking.create.stay.capacity', { count: capacity }) : undefined} id="propertyId" label={t('booking.create.stay.property')} error={errors.propertyId}>
          {(field) => (
            <Select
              {...field}
              {...register('propertyId')}
              value={values.propertyId ?? ''}
              disabled={propertiesQuery.isLoading || propertiesQuery.isError}
            >
              <option value="">
                {propertiesQuery.isLoading ? t('booking.form.propertiesLoading') : t('booking.create.stay.propertyPlaceholder')}
              </option>
              {properties.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name} · {candidate.city}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {propertiesQuery.isError && (
          <p role="alert" className="text-sm text-destructive" data-testid="booking-properties-error">
            {t('booking.form.propertiesLoadError')}
            <Button type="button" variant="link" disabled={propertiesQuery.isFetching} onClick={() => void propertiesQuery.refetch()}>
              {t('shared.errorFallback.tryAgain')}
            </Button>
          </p>
        )}
        {!propertiesQuery.isLoading && !propertiesQuery.isError && properties.length === 0 && (
          <p className="text-sm text-foreground/70" data-testid="booking-properties-empty">
            {t('booking.form.noProperties')}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 items-start gap-4 max-[22rem]:grid-cols-1">
        <Field required id="checkInDate" label={t('booking.create.stay.checkIn')} error={errors.checkInDate}>
          {(field) => <Input {...field} type="date" min={today} {...register('checkInDate')} />}
        </Field>
        <Field
          required
          id="checkOutDate"
          label={t('booking.create.stay.checkOut')}
          error={errors.checkOutDate}
          hint={nights > 0 && !availability.data ? t('booking.create.stay.nights', { count: nights }) : undefined}
        >
          {(field) => <Input {...field} type="date" min={minCheckOut} {...register('checkOutDate')} />}
        </Field>
      </div>

      {availabilityParams && (
        <StayAvailabilityNotice
          availability={availability.data}
          isLoading={availability.isLoading}
          link={activeLink(values)}
          stay={{ checkIn: values.checkInDate, checkOut: values.checkOutDate, from: property?.checkInFrom, by: property?.checkOutBy }}
          onUseWindow={(window) => {
            setValue('checkInDate', window.from, { shouldDirty: true });
            setValue('checkOutDate', window.to, { shouldDirty: true });
          }}
          onLink={({ blockId, channel }) =>
            setValue(
              'linkedBlock',
              { blockId, channel, propertyId: values.propertyId, checkInDate: values.checkInDate, checkOutDate: values.checkOutDate },
              { shouldDirty: true },
            )
          }
        />
      )}

      <fieldset className="min-w-0 space-y-3">
        <legend className="sr-only">{t('booking.create.stay.guestsTitle')}</legend>
        <div className="grid grid-cols-2 items-start gap-4 max-[22rem]:grid-cols-1">
          <CountField id="booking-adults" required label={t('booking.create.stay.adults')} hint={t('booking.create.stay.adultsHint')} value={values.adults} min={1}
            max={NEW_BOOKING_MAX_GUESTS - values.minors} onChange={(next) => setValue('adults', next, { shouldDirty: true })} />
          <CountField id="booking-minors" label={t('booking.create.stay.minors')} hint={t('booking.create.stay.minorsHint')} value={values.minors} min={0}
            max={NEW_BOOKING_MAX_GUESTS - values.adults} onChange={changeMinors} />
        </div>
        {capacity !== null && total > capacity ? (
          <Alert variant="warning" data-testid="booking-over-capacity">
            {t('booking.create.stay.overCapacity', { count: capacity })}
          </Alert>
        ) : null}
      </fieldset>

      {askAges && (
        <ChildrenAgesFields
          ages={ages}
          idPrefix="booking"
          showMissing={agesMissing}
          onChange={(next) => {
            onAgesChange();
            setValue('childrenAges', next, { shouldDirty: true });
          }}
        />
      )}
    </div>
  );
}

/**
 * Step 2: who booked, with only what is needed (SR-06a): the name as the host says it ("Maria De Luca": the first word is the
 * first name) and the email the check-in link goes to; the phone, if the host has it. The country, the documents and the data of
 * all the guests are given by the guest with the online check-in. The browser must not offer the host's own data here.
 */
export function GuestStep() {
  const { t } = useTranslation();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<NewBookingValues>();
  const notes = useWatch({ control, name: 'specialRequests' }) ?? '';

  return (
    <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
      <Field required className="sm:col-span-2" id="guest.name" label={t('booking.create.guest.name')} example={t('booking.create.guest.nameExample')} error={errors.guest?.name}>
        {(field) => <Input {...field} autoComplete="off" {...register('guest.name')} />}
      </Field>
      <Field
        required
        id="guest.email"
        label={t('booking.create.guest.email')}
        hint={t('booking.create.guest.emailHint')}
        example={t('booking.create.guest.emailExample')}
        error={errors.guest?.email}
      >
        {(field) => <Input {...field} type="email" inputMode="email" autoComplete="off" {...register('guest.email')} />}
      </Field>
      <Field id="guest.phone" label={t('booking.create.guest.phone')} example={t('booking.create.guest.phoneExample')} optional error={errors.guest?.phone}>
        {(field) => <Input {...field} type="tel" inputMode="tel" autoComplete="off" {...register('guest.phone')} />}
      </Field>
      <Field
        className="sm:col-span-2"
        id="specialRequests"
        label={t('booking.create.guest.notes')}
        hint={t('booking.create.guest.notesHint')}
        counter={`${notes.length}/1000`}
        optional
        error={errors.specialRequests}
      >
        {(field) => <Textarea {...field} rows={3} maxLength={1000} {...register('specialRequests')} />}
      </Field>
      <p className="text-xs text-muted-foreground sm:col-span-2">{t('booking.create.guest.checkinNote')}</p>
    </div>
  );
}

function PriceBlock({ hasStay, quote, isLoading, error }: { hasStay: boolean; quote?: DirectBookingQuote; isLoading: boolean; error: string | null }) {
  const { t } = useTranslation();

  if (!hasStay) {
    return (
      <Alert variant="warning" data-testid="booking-price-missing">
        {t('booking.create.summary.stayMissing')}
      </Alert>
    );
  }
  if (error) {
    return (
      <Alert variant="danger" data-testid="booking-price-error">
        {error}
      </Alert>
    );
  }
  if (!quote) {
    return isLoading ? (
      <p role="status" className="text-sm text-foreground/70" data-testid="booking-price-loading">
        {t('booking.form.price.loading')}
      </p>
    ) : null;
  }

  const money = (value: number) => formatCurrency(value, quote.currency);
  const taxLabel = quoteTouristTaxLabel(quote.touristTax, t);
  const taxText = quoteTouristTaxText(quote.touristTax, t, money);

  return (
    <dl className="min-w-0 space-y-3 rounded-xl border bg-card p-5 text-sm tabular-nums" data-testid="booking-price-summary">
      <div className="flex min-w-0 justify-between gap-3">
        <dt className="min-w-0 break-words text-foreground/70">
          {t('booking.form.price.lodging', { count: quote.nights, perNight: money(quote.nightlyRate) })}
        </dt>
        <dd className="shrink-0">{money(quote.lodgingTotal)}</dd>
      </div>
      <div className="flex min-w-0 justify-between gap-3">
        <dt className="min-w-0 break-words text-foreground/70">{t('booking.form.price.cleaning')}</dt>
        <dd className="shrink-0">{money(quote.cleaningFee)}</dd>
      </div>
      {(quote.childrenSupplement ?? 0) > 0 ? (
        <div className="flex min-w-0 justify-between gap-3">
          <dt className="min-w-0 break-words text-foreground/70">{t('booking.form.price.childrenSupplement')}</dt>
          <dd className="shrink-0">{money(quote.childrenSupplement ?? 0)}</dd>
        </div>
      ) : null}
      {(quote.petSupplement ?? 0) > 0 ? (
        <div className="flex min-w-0 justify-between gap-3">
          <dt className="min-w-0 break-words text-foreground/70">{t('booking.form.price.petSupplement')}</dt>
          <dd className="shrink-0">{money(quote.petSupplement ?? 0)}</dd>
        </div>
      ) : null}
      <div className="flex min-w-0 justify-between gap-3">
        <dt className="min-w-0 break-words text-foreground/70">{taxLabel}</dt>
        <dd className="min-w-0 text-right" data-testid="booking-price-tax">
          {taxText}
        </dd>
      </div>
      <div className="flex min-w-0 items-baseline justify-between gap-3 border-t pt-3">
        <dt className="font-semibold">{t('booking.form.price.total')}</dt>
        <dd className="text-2xl font-bold" data-testid="booking-price-total">
          {money(quote.totalPrice)}
        </dd>
      </div>
    </dl>
  );
}

function AgreedPrice({ quote }: { quote: DirectBookingQuote }) {
  const { t } = useTranslation();
  const {
    register,
    setValue,
    control,
    formState: { errors },
  } = useFormContext<NewBookingValues>();
  const typed = useWatch({ control, name: 'totalPrice' }) ?? '';

  const { cents } = parseEuros(typed);
  const difference = cents === null ? 0 : cents - Math.round(quote.totalPrice * 100);
  const amount = formatCurrency(Math.abs(difference) / 100, quote.currency);

  return (
    <div className="min-w-0 space-y-3" data-testid="booking-agreed-price">
      <Field
        id="totalPrice"
        label={t('booking.create.price.total')}
        hint={t('booking.create.price.totalHint')}
        optional
        error={errors.totalPrice}
      >
        {(field) => (
          <Input
            {...field}
            inputMode="decimal"
            autoComplete="off"
            placeholder={formatCurrency(quote.totalPrice, quote.currency)}
            {...register('totalPrice')}
          />
        )}
      </Field>
      {difference !== 0 && (
        <div className="space-y-2" aria-live="polite" data-testid="booking-price-difference">
          <Alert variant="info" icon={Tag} className="px-3.5 py-2.5">
            {difference < 0 ? t('booking.create.price.discount', { amount }) : t('booking.create.price.surcharge', { amount })}
          </Alert>
          <Button type="button" size="sm" variant="ghost" onClick={() => setValue('totalPrice', '', { shouldDirty: true })}>
            {t('booking.create.price.reset')}
          </Button>
        </div>
      )}
      <Field
        id="priceNote"
        label={t('booking.create.price.note')}
        example={t('booking.create.price.noteExample')}
        optional
        error={errors.priceNote}
      >
        {(field) => <Input {...field} maxLength={PRICE_NOTE_MAX_LENGTH} autoComplete="off" {...register('priceNote')} />}
      </Field>
    </div>
  );
}

function PortalPayment({ portal }: { portal: string }) {
  const { t } = useTranslation();
  const {
    register,
    formState: { errors },
  } = useFormContext<NewBookingValues>();

  return (
    <div className="min-w-0 space-y-3" data-testid="booking-portal-payment">
      <Alert variant="info" title={t('booking.create.portal.title', { portal })}>
        {t('booking.create.portal.text', { portal })}
      </Alert>
      <Field id="totalPrice" label={t('booking.create.portal.amount')} hint={t('booking.create.portal.amountHint', { portal })} optional error={errors.totalPrice}>
        {(field) => <Input {...field} inputMode="decimal" autoComplete="off" {...register('totalPrice')} />}
      </Field>
    </div>
  );
}

export function PriceStep() {
  const { t } = useTranslation();
  const { control } = useFormContext<NewBookingValues>();
  const values = useWatch({ control }) as NewBookingValues;

  const payload = toQuotePayload(values);
  const quote = useHostBookingQuote(payload);
  const link = activeLink(values);
  const calculated = payload ? quote.data : undefined;

  if (link) return <PortalPayment portal={portalName(link.channel, t)} />;

  return (
    <div className="min-w-0 space-y-4">
      <PriceBlock
        hasStay={payload !== null}
        quote={calculated}
        isLoading={quote.isLoading}
        error={payload && quote.isError ? (getProblemMessage(quote.error, t) ?? t('booking.form.price.loadError')) : null}
      />
      {calculated && <AgreedPrice quote={calculated} />}
    </div>
  );
}

/** How the guest pays, as the summary says it in a few words (the row of the list). The keys are written out so that the i18n test finds a missing translation. */
const PAYMENT_VALUE_KEYS: Readonly<Record<HostPaymentArrangement, string>> = {
  paymentLink: 'booking.create.summary.paymentValue.paymentLink',
  onSite: 'booking.create.summary.paymentValue.onSite',
  bankTransfer: 'booking.create.summary.paymentValue.bankTransfer',
};

const PAYMENT_HAPPENS_KEYS: Readonly<Record<HostPaymentArrangement, string>> = {
  paymentLink: 'booking.create.summary.willHappen.paymentLink',
  onSite: 'booking.create.summary.willHappen.onSite',
  bankTransfer: 'booking.create.summary.willHappen.bankTransfer',
};

interface SummaryStepProps {
  channelManager: boolean | null;
  connectorOn: boolean;
}

export function SummaryStep({ channelManager, connectorOn }: SummaryStepProps) {
  const { t, i18n } = useTranslation();
  const { control } = useFormContext<NewBookingValues>();
  const values = useWatch({ control }) as NewBookingValues;
  const { property } = useShortProperties(values.propertyId);
  const happensId = useId();

  const payload = toQuotePayload(values);
  const quote = useHostBookingQuote(payload);
  const link = activeLink(values);
  const portal = portalName(link?.channel, t);
  const arrangement = values.paymentArrangement;

  const nights = nightsBetween(values.checkInDate, values.checkOutDate);
  const dates =
    nights > 0
      ? t('booking.create.summary.datesValue', {
          from: formatStayDate(values.checkInDate, i18n.language),
          to: formatStayDate(values.checkOutDate, i18n.language),
          count: nights,
        })
      : null;
  const guests = [
    t('booking.create.summary.adults', { count: values.adults }),
    ...(values.minors > 0 ? [t('booking.create.summary.minors', { count: values.minors })] : []),
  ].join(', ');
  const guest = values.guest;
  const name = guest?.name?.trim() ?? '';
  const contact = [guest?.email?.trim(), guest?.phone?.trim()].filter(Boolean).join(' · ');
  const notes = values.specialRequests?.trim();

  const agreed = agreedTotal(values);
  const currency = quote.data?.currency ?? 'EUR';
  let total: string | null = null;
  if (agreed !== null) {
    total = link ? formatCurrency(agreed, currency) : `${formatCurrency(agreed, currency)} · ${t('booking.create.summary.priceAgreed')}`;
  } else if (!link && payload && quote.data) {
    total = formatCurrency(quote.data.totalPrice, quote.data.currency);
  }

  const items: WizardSummaryItem[] = [
    { id: 'property', label: t('booking.create.summary.property'), value: property ? `${property.name} · ${property.city}` : null, stepId: NEW_BOOKING_STEP.stay },
    { id: 'dates', label: t('booking.create.summary.dates'), value: dates, stepId: NEW_BOOKING_STEP.stay },
    { id: 'guests', label: t('booking.create.summary.guests'), value: guests, stepId: NEW_BOOKING_STEP.stay },
    { id: 'guest', label: t('booking.create.summary.guest'), value: name, stepId: NEW_BOOKING_STEP.guest },
    { id: 'contact', label: t('booking.create.summary.contact'), value: contact, stepId: NEW_BOOKING_STEP.guest },
    ...(notes ? [{ id: 'notes', label: t('booking.create.summary.notes'), value: notes, stepId: NEW_BOOKING_STEP.guest }] : []),
    { id: 'price', label: t(link ? 'booking.create.summary.portalAmount' : 'booking.create.summary.price'), value: total, stepId: NEW_BOOKING_STEP.price },
    link
      ? { id: 'payment', label: t('booking.create.summary.payment'), value: t('booking.create.summary.paymentValue.portal', { portal }) }
      : {
          id: 'payment',
          label: t('booking.create.summary.payment'),
          value: arrangement !== '' ? t(PAYMENT_VALUE_KEYS[arrangement]) : null,
          stepId: NEW_BOOKING_STEP.payment,
        },
  ];

  const mentionsChannelManager = connectorOn && !link;
  const happens: { id: string; text: string; icon: LucideIcon }[] = [
    {
      id: 'casazen',
      icon: Check,
      text: link ? t('booking.create.summary.willHappen.portalCompleted', { portal }) : t('booking.create.summary.willHappen.casazen'),
    },
    ...(mentionsChannelManager && channelManager === true ? [{ id: 'channelManager', icon: RefreshCw, text: t('booking.create.summary.willHappen.channelManager') }] : []),
    ...(mentionsChannelManager && channelManager === null ? [{ id: 'channelManagerMaybe', icon: RefreshCw, text: t('booking.create.summary.willHappen.channelManagerMaybe') }] : []),
    link
      ? { id: 'payment', icon: CreditCard, text: t('booking.create.summary.willHappen.portal', { portal }) }
      : { id: 'payment', icon: arrangement === 'paymentLink' ? Mail : CreditCard, text: arrangement !== '' ? t(PAYMENT_HAPPENS_KEYS[arrangement]) : t('booking.create.summary.willHappen.paymentMissing') },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <WizardSummary look="plain" items={items} />
      <section aria-labelledby={happensId} className="rounded-lg border bg-[var(--stone-50)]" data-testid="booking-summary-what-happens">
        <h3 id={happensId} className="border-b border-muted px-5 py-3.5 text-base font-semibold">
          {t('booking.create.summary.willHappen.title')}
        </h3>
        <ul className="space-y-1.5 px-5 py-4" role="list">
          {happens.map(({ id, text, icon: Icon }) => (
            <li key={id} className="flex min-w-0 items-start gap-2 text-[13px]" data-testid={`booking-summary-happens-${id}`}>
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/70" />
              <span className="min-w-0 break-words">{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
