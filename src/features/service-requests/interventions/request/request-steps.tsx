import { serviceEnd } from '../../components/service-end';
import { ServiceSchedule } from '../../components/service-schedule';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import type { Booking } from '@/types';
import { grossCents } from '@/lib/supplier-pricing';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import type { TFunction } from 'i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Info, Lock } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { FormFieldError } from '@/components/shared/form-field-error';
import { WizardSummary, type WizardSummaryItem } from '@/components/shared/wizard/wizard-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { isFeatureEnabled } from '@/config/feature-flags';
import { noPropertyLabel } from '@/features/service-requests/lib/place';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { stayOptionLabel } from '@/features/service-requests/lib/stays';
import { formatPrice } from '@/features/supplier/services/lib/service-labels';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus, getProblemCode } from '@/lib/api-errors';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { formatStayDate, romeWallClock, todayInRome } from '@/lib/stay-dates';
import { formatWorkDuration } from '@/lib/work-duration';
import { useHostSupplierServices, useHostSupplierSlots } from '@/queries/use-host-supplier-catalog';
import { useRequestSuppliers, useWorkProofTemplate } from '@/queries/use-service-requests';
import { useProperties } from '@/queries/use-properties';
import type { HostSupplierService } from '@/types/host-supplier-catalog';
import { useServicePaymentTerms } from '@/queries/use-service-payment-terms';
import { PayerChoices } from '../intervention-payer';
import { statementMonth } from '../intervention-payer-model';
import { ChecklistSection } from './request-checklist';
import { assign, NO_SERVICE, useTurnoverWindow, useUpcomingStays } from './request-form';
import { paidInApp, priceLine } from './request-price';
import {
  CUSTOM_SERVICE,
  dayForStay,
  DURATION_OTHER,
  DURATIONS,
  isCatalogService,
  LOCATION_MAX,
  locationRequired,
  propertyScopeOf,
  withoutProperty,
  MAX_DURATION,
  MIN_DURATION,
  normalizeChecklistExtras,
  proposedSchedule,
  REQUEST_NOTES_MAX,
  slotsInWindow,
  startInstant,
  slotsOfDay,
  daysWithSlots,
  SUPPLIER_SEES,
  timedByHost,
  typedDuration,
  URGENCIES,
  type RequestValues,
  type TurnoverWindow,
} from './request-model';

export function CatalogProblem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  const text =
    code === 'service_request_supplier_outside_comune'
      ? t('requestWizard.errors.supplierOutsideComune')
      : code === 'service_request_supplier_inactive' || getHttpStatus(error) === 404
        ? t('requestWizard.errors.supplierInactive')
        : t('requestWizard.who.catalogError');
  return (
    <Alert variant="warning" data-testid="request-catalog-problem">
      {text}
    </Alert>
  );
}

function serviceDescription(service: HostSupplierService, t: TFunction, language: string, trusted: boolean): string {
  const duration = service.durationMinutes === null ? t('requestWizard.who.noDuration') : formatWorkDuration(service.durationMinutes, t);
  const price = formatPrice({ ...service, priceFromCents: service.priceFromCents == null ? null : trusted ? service.priceFromCents : grossCents(service.priceFromCents) }, t, language);
  return `${duration} · ${price}`;
}

function ServiceChoices({ window, trusted }: { window: TurnoverWindow | null; trusted: boolean }) {
  const { t, i18n } = useTranslation();
  const { control, setValue, formState } = useFormContext<RequestValues>();
  const [supplierOrgId, propertyId, category, serviceId, serviceName] = useWatch({
    control,
    name: ['supplierOrgId', 'propertyId', 'category', 'serviceId', 'serviceName'],
  });
  const services = useHostSupplierServices(supplierOrgId, propertyScopeOf(propertyId), category);
  const items = services.data?.items;

  const applyService = useCallback(
    (service: HostSupplierService) => {
      const proposal = proposedSchedule(window);
      assign(setValue, {
        ...NO_SERVICE,
        serviceId: service.id,
        serviceName: service.name,
        serviceMinutes: service.durationMinutes,
        serviceEstimateCents: service.estimatedAmountCents,
        serviceRequiresQuote: service.requiresQuote,
        servicePriceFromCents: service.priceFromCents,
        servicePriceUnit: service.priceUnit,
        ...(service.durationMinutes === null ? { startTime: proposal.startTime, durationChoice: proposal.durationChoice } : {}),
      });
    },
    [window, setValue],
  );

  const chooseCustom = () => {
    if (serviceId === CUSTOM_SERVICE) return;
    const proposal = proposedSchedule(window);
    assign(setValue, { ...NO_SERVICE, serviceId: CUSTOM_SERVICE, startTime: proposal.startTime, durationChoice: proposal.durationChoice });
  };

  useEffect(() => {
    if (!items) return;
    if (serviceId === '' && items.length === 1) {
      applyService(items[0]);
    } else if (isCatalogService(serviceId) && serviceName === '') {
      const named = items.find((service) => service.id === serviceId);
      if (named) applyService(named);
      else setValue('serviceId', '');
    }
  }, [items, serviceId, serviceName, applyService, setValue]);

  if (services.isPending) return <SkeletonLine lines={3} label={t('requestWizard.who.loadingServices')} />;
  if (services.isError) return <CatalogProblem error={services.error} />;

  return (
    <div className="flex flex-col gap-3">
      <ChoiceGroup legend={t('requestWizard.who.services')} minCardWidth={14}>
        {services.data.items.map((service) => (
          <ChoiceCard
            key={service.id}
            name="request-service"
            value={service.id}
            checked={serviceId === service.id}
            onChange={() => (serviceId === service.id ? undefined : applyService(service))}
            media={<ServiceCover name={service.name} category={service.category} photo={service.photoUrl} />}
            title={service.name}
            description={serviceDescription(service, t, i18n.language, trusted)}
            data-testid={`request-service-${service.id}`}
          />
        ))}
        <ChoiceCard
          name="request-service"
          value={CUSTOM_SERVICE}
          checked={serviceId === CUSTOM_SERVICE}
          onChange={chooseCustom}
          title={t('requestWizard.who.custom.title')}
          description={t('requestWizard.who.custom.text')}
          data-testid="request-service-custom"
        />
      </ChoiceGroup>
      <FormFieldError error={formState.errors.serviceId} />
    </div>
  );
}

function SlotChoices({ window, stay }: { window: TurnoverWindow | null; stay?: Booking }) {
  const { t, i18n } = useTranslation();
  const { control, setValue, formState } = useFormContext<RequestValues>();
  const [supplierOrgId, serviceId, propertyId, day, startTime] = useWatch({
    control,
    name: ['supplierOrgId', 'serviceId', 'propertyId', 'day', 'startTime'],
  });
  const slots = useHostSupplierSlots(supplierOrgId, serviceId, propertyScopeOf(propertyId), day, true);
  const [showEvery, setShowEvery] = useState(false);

  const eligible = useMemo(() => (slots.data?.slots ?? []).filter(slot => {
    if (slot.remainingCapacity === 0) return false;
    if (!stay) return true;
    const first = romeWallClock(slot.startUtc)?.date;
    const last = romeWallClock(new Date(Date.parse(slot.endUtc) - 1))?.date;
    return first && last && first >= stayDateOf(stay.checkInDate) && last <= stayDateOf(stay.checkOutDate);
  }), [slots.data, stay]);

  const free = useMemo(() => slotsOfDay(eligible, day), [eligible, day]);
  const advised = useMemo(() => slotsInWindow(free, window), [free, window]);
  const selectedOutsideWindow = Boolean(startTime) && free.some(slot => slot.time === startTime) && !advised.some(slot => slot.time === startTime);
  const filtered = window !== null && advised.length > 0 && !showEvery && !selectedOutsideWindow;
  const shown = filtered ? advised : free;
  const nearby = useMemo(() => daysWithSlots(eligible).filter((candidate) => candidate > day).slice(0, 4), [eligible, day]);
  const dayText = formatStayDate(day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });

  useEffect(() => {
    if (startTime !== '' && slots.data && !free.some((slot) => slot.time === startTime)) setValue('startTime', '');
  }, [free, slots.data, startTime, setValue]);

  if (slots.isPending) return <SkeletonLine lines={3} label={t('requestWizard.who.loadingSlots')} />;
  if (slots.isError) {
    return (
      <Alert
        variant="danger"
        action={
          <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => void slots.refetch()}>
            {t('requestWizard.retry')}
          </Button>
        }
      >
        {t('requestWizard.who.slotsError')}
      </Alert>
    );
  }

  const pick = (time: string) => setValue('startTime', time, { shouldDirty: true, shouldValidate: true });
  const goTo = (nextDay: string) => {
    setValue('day', nextDay, { shouldDirty: true });
    setValue('startTime', '', { shouldDirty: true });
    setShowEvery(false);
  };

  return (
    <div className="space-y-3" data-testid="request-slots">
      <h3 className="text-sm font-semibold">{t('requestWizard.who.slotsTitle', { day: dayText })}</h3>
      <p role="status" className="sr-only">
        {t('requestWizard.who.slotsCount', { count: shown.length, day: dayText })}
      </p>

      {filtered ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground/70" data-testid="request-slots-advised">
          <span>
            {window?.to
              ? t('requestWizard.who.advised.both', { from: window.from, to: window.to })
              : t('requestWizard.who.advised.open', { from: window?.from })}
          </span>
          {free.length > advised.length && (
            <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => setShowEvery(true)} data-testid="request-slots-all">
              {t('requestWizard.who.showEvery')}
            </Button>
          )}
        </p>
      ) : null}
      {window !== null && advised.length === 0 && free.length > 0 ? <p className="text-sm text-foreground/70">{t('requestWizard.who.advised.none')}</p> : null}

      {shown.length > 0 ? (
        <div role="group" aria-label={t('requestWizard.who.slotsLabel', { day: dayText })} className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {shown.map((slot) => (
            <button
              key={slot.startUtc}
              type="button"
              aria-pressed={startTime === slot.time}
              aria-label={[t('requestWizard.who.slot', { from: slot.time, to: slot.endTime }),
                slot.remainingCapacity != null ? t('supplier.agenda.hours.remaining', { count: slot.remainingCapacity }) : null,
              ].filter(Boolean).join(', ')}
              onClick={() => pick(slot.time)}
              data-testid={`request-slot-${slot.time}`}
              className={
                startTime === slot.time
                  ? 'min-h-11 rounded-md border border-primary bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
                  : 'min-h-11 rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
              }
            >
              <span className="block tabular-nums">{t('requestWizard.who.start')} {slot.time}</span>
              <span className="block text-xs font-normal tabular-nums">{t('requestWizard.who.end')} {slot.endTime}</span>
              {slot.remainingCapacity != null && (
                <span className="block text-xs">{t('supplier.agenda.hours.remaining', { count: slot.remainingCapacity })}</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3" data-testid="request-no-slots">
          <Alert variant="info">{t('requestWizard.who.noSlotsDay', { day: dayText })}</Alert>
          {nearby.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">{t('requestWizard.who.nearbyDays')}</p>
              <div className="flex flex-wrap gap-2">
                {nearby.map((candidate) => (
                  <Button key={candidate} type="button" variant="outline" className="min-h-11" onClick={() => goTo(candidate)} data-testid={`request-nearby-${candidate}`}>
                    {formatStayDate(candidate, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-foreground/70">{t('requestWizard.who.noSlotsAtAll')}</p>
          )}
        </div>
      )}
      <FormFieldError error={formState.errors.startTime} />
    </div>
  );
}

function CustomTime() {
  const { t } = useTranslation();
  const { register, control, formState } = useFormContext<RequestValues>();
  const choice = useWatch({ control, name: 'durationChoice' });

  return (
    <div className="space-y-4" data-testid="request-custom-time">
      <p className="text-sm text-foreground/70">{t('requestWizard.who.custom.help')}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('requestWizard.who.startTime')} error={formState.errors.startTime}>
          <Input type="time" step={300} data-testid="request-start-time" {...register('startTime')} />
        </Field>
        <Field label={t('requestWizard.who.duration')} error={formState.errors.durationChoice}>
          <Select data-testid="request-duration" {...register('durationChoice')}>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={String(minutes)}>
                {formatWorkDuration(minutes, t)}
              </option>
            ))}
            <option value={DURATION_OTHER}>{t('requestWizard.who.durationOther')}</option>
          </Select>
        </Field>
      </div>
      {choice === DURATION_OTHER ? (
        <Field label={t('requestWizard.who.durationMinutes')} hint={t('requestWizard.who.durationRange', { min: MIN_DURATION, max: MAX_DURATION })} error={formState.errors.durationOther}>
          <Input type="number" inputMode="numeric" min={MIN_DURATION} max={MAX_DURATION} step={1} data-testid="request-duration-other" {...register('durationOther')} />
        </Field>
      ) : null}
    </div>
  );
}

export function TimeChoices({ window, stay }: { window: TurnoverWindow | null; stay?: Booking }) {
  const { control } = useFormContext<RequestValues>();
  const [serviceId, serviceMinutes, day, startTime, durationChoice, durationOther] = useWatch({
    control, name: ['serviceId', 'serviceMinutes', 'day', 'startTime', 'durationChoice', 'durationOther'],
  });
  const custom = timedByHost({ serviceId, serviceMinutes });
  return (
    <>
      {custom ? <CustomTime /> : <SlotChoices window={window} stay={stay} />}
      <ServiceSchedule day={day} start={startTime} minutes={custom ? typedDuration({ durationChoice, durationOther }) : serviceMinutes} />
    </>
  );
}

/** «Collega a un soggiorno»: only for a request with a property; a stay limits the days to its own. */
export function StayField({ stays }: { stays: readonly Booking[] }) {
  const { t, i18n } = useTranslation();
  const { register, control, setValue, formState } = useFormContext<RequestValues>();
  const stayField = register('bookingId');
  const bookingId = useWatch({ control, name: 'bookingId' });
  const linked = stays.find((candidate) => candidate.id === bookingId);

  return (
    <Field label={t('requestWizard.when.stay')} hint={t('requestWizard.when.stayHint')} optional error={formState.errors.bookingId}>
      <Select
        data-testid="request-stay"
        {...stayField}
        onChange={(event) => {
          void stayField.onChange(event);
          const stay = stays.find((candidate) => candidate.id === event.target.value);
          // Default to the departure day for turnover work.
          if (stay) setValue('day', dayForStay(stay.checkOutDate), { shouldDirty: true });
        }}
      >
        <option value="">{t('requestWizard.when.stayNone')}</option>
        {bookingId && !linked ? <option value={bookingId} disabled>{t('requestWizard.errors.stayMismatch')}</option> : null}
        {stays.map((stay) => (
          <option key={stay.id} value={stay.id}>
            {stayOptionLabel(stay, t, i18n.language)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/**
 * «Dove» of a request without a property: the address or meeting point the supplier reads. Required or optional by the kind of proof
 * of the category (`locationRequired`), as the server checks it.
 */
export function LocationField() {
  const { t } = useTranslation();
  const { register, control, formState } = useFormContext<RequestValues>();
  const [category, location] = useWatch({ control, name: ['category', 'location'] });
  const template = useWorkProofTemplate(category);
  const required = locationRequired(template.data?.proofKind);

  return (
    <Field
      label={t('requestWizard.location.label')}
      hint={t(required ? 'requestWizard.location.hintRequired' : 'requestWizard.location.hintOptional')}
      optional={!required}
      counter={`${(location ?? '').length}/${LOCATION_MAX}`}
      error={formState.errors.location}
    >
      <Input maxLength={LOCATION_MAX} autoComplete="street-address" data-testid="request-location" {...register('location')} />
    </Field>
  );
}

export function WhenFields({ window, stays }: { window: TurnoverWindow | null; stays: readonly Booking[] }) {
  const { t } = useTranslation();
  const { register, control, formState } = useFormContext<RequestValues>();
  const [day, bookingId] = useWatch({ control, name: ['day', 'bookingId'] });
  const linked = stays.find((candidate) => candidate.id === bookingId);
  const today = todayInRome();
  const minDay = linked && stayDateOf(linked.checkInDate) > today ? stayDateOf(linked.checkInDate) : today;
  const maxDay = linked ? stayDateOf(linked.checkOutDate) : undefined;

  return (
    <div className="space-y-4">
      <Field label={t('requestWizard.when.day')} error={formState.errors.day}>
        <Input type="date" min={minDay} max={maxDay} data-testid="request-day" {...register('day')} />
      </Field>
      {window ? (
        <p className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm" data-testid="request-window">
          <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/70" />
          <span className="min-w-0 break-words">
            {window.to ? t('requestWizard.when.window.both', { from: window.from, to: window.to }) : t('requestWizard.when.window.open', { from: window.from })}{' '}
          </span>
        </p>
      ) : null}
      {bookingId && !linked ? (
        <Alert variant="warning">{t('requestWizard.errors.stayMismatch')}</Alert>
      ) : maxDay && (day < minDay || day > maxDay) ? (
        <Alert variant="warning" data-testid="request-outside-stay">{t('requestWizard.errors.outsideStay')}</Alert>
      ) : <TimeChoices window={window} stay={linked} />}
    </div>
  );
}

export function NotesField() {
  const { t } = useTranslation();
  const { register, control, formState } = useFormContext<RequestValues>();
  const notes = useWatch({ control, name: 'notes' });
  return (
    <Field
      label={t('requestWizard.what.notes')}
      hint={t('requestWizard.what.notesHint')}
      optional
      counter={`${notes.length}/${REQUEST_NOTES_MAX}`}
      error={formState.errors.notes}
    >
      <Textarea rows={4} maxLength={REQUEST_NOTES_MAX} data-testid="request-notes" {...register('notes')} />
    </Field>
  );
}

export function DetailsStep({ goTo, linkedStay }: { goTo: (stepId: string) => void; linkedStay?: Booking }) {
  const { t } = useTranslation();
  const { register, control, setValue, formState } = useFormContext<RequestValues>();
  const [propertyId, category, supplierOrgId, supplierName, serviceId, urgency] = useWatch({
    control,
    name: ['propertyId', 'category', 'supplierOrgId', 'supplierName', 'serviceId', 'urgency'],
  });
  const none = withoutProperty(propertyId);
  const suppliers = useRequestSuppliers(propertyScopeOf(propertyId), category);
  const { stays } = useUpcomingStays(none ? '' : propertyId, linkedStay);
  const window = useTurnoverWindow(stays);
  const notAvailable = supplierOrgId !== '' && suppliers.isSuccess && !suppliers.data.items.some((supplier) => supplier.orgId === supplierOrgId);

  useEffect(() => {
    if (supplierOrgId === '' || supplierName !== '') return;
    const supplier = suppliers.data?.items.find((candidate) => candidate.orgId === supplierOrgId);
    if (supplier) setValue('supplierName', supplier.legalName);
  }, [supplierOrgId, supplierName, suppliers.data, setValue]);

  return (
    <div className="space-y-8">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="request-chosen-supplier">
        <span className="text-foreground/70">{t('requestWizard.details.supplier')}</span>
        <span className="font-medium">{supplierName}</span>
        <Button type="button" variant="link" className="h-auto p-0" onClick={() => goTo('proposals')} data-testid="request-change-supplier">
          {t('requestWizard.details.changeSupplier')}
        </Button>
      </p>

      {notAvailable ? (
        <Alert variant="warning" data-testid="request-supplier-unavailable">
          {t('requestWizard.who.supplierUnavailable')}
        </Alert>
      ) : null}

      <PlainSection title={t('requestWizard.details.service')}>
        <ServiceChoices window={window} trusted={suppliers.data?.items.find(s => s.orgId === supplierOrgId)?.hostOrigin === true} />
      </PlainSection>

      <ChecklistSection />

      {none ? <LocationField /> : <StayField stays={stays} />}

      {supplierOrgId !== '' && serviceId !== '' ? (
        <PlainSection title={t('requestWizard.details.when')}>
          <WhenFields window={window} stays={stays} />
        </PlainSection>
      ) : null}

      <PlainSection title={t('requestWizard.what.urgency')}>
        <ChoiceGroup legend={t('requestWizard.what.urgency')} minCardWidth={12}>
          {URGENCIES.map((urgency) => (
            <ChoiceCard
              key={urgency}
              value={urgency}
              title={t(`requestWizard.what.urgencies.${urgency}.title`)}
              description={t(`requestWizard.what.urgencies.${urgency}.text`)}
              data-testid={`request-urgency-${urgency}`}
              {...register('urgency')}
            />
          ))}
        </ChoiceGroup>
        <FormFieldError error={formState.errors.urgency} />
        {urgency === 'Emergency' ? (
          <p className="text-sm text-foreground/70" data-testid="request-emergency-notice">
            {t('shared.emergencyNotice')}
          </p>
        ) : null}
      </PlainSection>

      <NotesField />
    </div>
  );
}

/**
 * SP-BKP: «Se il fornitore non risponde» — the request also goes to up to three backup suppliers of the zone, declared as such: the one
 * chosen keeps an hour to answer, then the first backup that accepts has the job. Offered while the server has the rule on; ticked unless
 * the host unticks it (only a «no» is sent).
 */
function BackupChoice() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { register } = useFormContext<RequestValues>();
  if (!isFeatureEnabled(flags, 'supplierRequestBackups')) return null;

  return (
    <div data-testid="request-backups">
      <ChoiceGroup legend={t('requestWizard.review.backups.legend')} legendVisible minCardWidth={16}>
        <ChoiceCard
          type="checkbox"
          title={t('requestWizard.review.backups.title')}
          description={t('requestWizard.review.backups.description')}
          data-testid="request-use-backups"
          {...register('useBackups')}
        />
      </ChoiceGroup>
    </div>
  );
}

export function PayerChoice() {
  const { i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { control, setValue } = useFormContext<RequestValues>();
  const [payer, day] = useWatch({ control, name: ['payer', 'day'] });

  if (!isFeatureEnabled(flags, 'interventionPayer')) return null;
  const startsOn = startInstant(day, '12:00');

  return (
    <PayerChoices
      value={payer ?? 'Agency'}
      onChange={(next) => setValue('payer', next, { shouldDirty: true })}
      month={statementMonth({ scheduledStart: startsOn, createdAt: new Date().toISOString() }, i18n.language)}
      testId="request-payer"
    />
  );
}

const PAYMENT_STEPS = ['authorize', 'accept', 'guarantee', 'problem'] as const;

export function PaymentNotice() {
  const { t } = useTranslation();
  const terms = useServicePaymentTerms();
  return (
    <Alert variant="warning" icon={Lock} title={t('requestWizard.review.payment.title')} data-testid="request-payment-notice">
      <div className="space-y-2">
        <p>{t('requestWizard.review.payment.lead')}</p>
        <ol className="list-decimal space-y-1 pl-5">
          {PAYMENT_STEPS.map((step) => (
            <li key={step}>{t(`requestWizard.review.payment.steps.${step}`, { window: terms.guarantee, validity: terms.authorization })}</li>
          ))}
        </ol>
      </div>
    </Alert>
  );
}

export function ReviewStep({ linkedStay }: { linkedStay?: Booking }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { control } = useFormContext<RequestValues>();
  const values = useWatch({ control }) as RequestValues;
  const properties = useProperties({ mode: 'short' });
  const none = withoutProperty(values.propertyId);
  const { stays } = useUpcomingStays(none ? '' : values.propertyId, linkedStay);
  const supplier = useRequestSuppliers(propertyScopeOf(values.propertyId), values.category).data?.items.find(s => s.orgId === values.supplierOrgId);
  const template = useWorkProofTemplate(values.category).data;
  const extras = normalizeChecklistExtras(values.checklistExtras ?? []);
  const inApp = paidInApp(flags, supplier);

  const property = (Array.isArray(properties.data) ? properties.data : []).find((candidate) => candidate.id === values.propertyId);
  const stay = stays.find((candidate) => candidate.id === values.bookingId);
  const minutes = isCatalogService(values.serviceId) && values.serviceMinutes !== null ? values.serviceMinutes : typedDuration(values);
  const dayText = formatStayDate(values.day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
  const hours = minutes ? t('requestWizard.who.slot', {
    from: values.startTime, to: serviceEnd(values.day, values.startTime, minutes, i18n.language),
  }) : values.startTime;

  const items: WizardSummaryItem[] = [
    {
      id: 'where',
      label: t('requestWizard.review.where'),
      value: none ? noPropertyLabel(values, t) : [property?.name, property?.city].filter(Boolean).join(' · '),
      stepId: 'property',
    },
    {
      id: 'who',
      label: t('requestWizard.review.who'),
      value: [values.supplierName, isCatalogService(values.serviceId) ? values.serviceName : t('requestWizard.who.custom.title')].filter(Boolean).join(' · '),
      stepId: 'proposals',
    },
    {
      id: 'what',
      label: t('requestWizard.review.what'),
      value: [getServiceCategoryLabel(values.category, t), t(`requestWizard.what.urgencies.${values.urgency}.title`)].join(' · '),
      stepId: 'details',
    },
    {
      id: 'when',
      label: t('requestWizard.review.when'),
      value: [dayText, hours, minutes ? `${t('requestWizard.who.duration')} ${formatWorkDuration(minutes, t)}` : ''].filter(Boolean).join(' · '),
      stepId: 'details',
    },
    ...(template
      ? [{
          id: 'checklist',
          label: t('requestWizard.review.checklist'),
          value: extras.length > 0
            ? t('requestWizard.review.checklistValue', { items: template.items.length, count: extras.length, points: extras.join(' · ') })
            : t('requestWizard.review.checklistDefault', { items: template.items.length }),
          stepId: 'details',
        }]
      : []),
    { id: 'notes', label: t('requestWizard.review.notes'), value: values.notes.trim() ? <span className="whitespace-pre-wrap">{values.notes.trim()}</span> : '', stepId: 'details' },
    ...(none ? [] : [{
      id: 'stay',
      label: t('requestWizard.review.stay'),
      value: stay ? stayOptionLabel(stay, t, i18n.language) : t('requestWizard.review.houseOnly'),
      stepId: 'details',
    }]),
    { id: 'price', label: t('requestWizard.review.price'), value: priceLine(values, t, i18n.language, supplier?.hostOrigin === true) },
  ];

  return (
    <div className="space-y-6">
      <WizardSummary items={items} />

      {none ? null : <BackupChoice />}

      <PayerChoice />

      <PlainSection title={t('requestWizard.review.sees.title')} data-testid="request-supplier-sees">
        <div className="space-y-4 text-sm">
          <div className="space-y-1">
            <p className="font-medium">{t('requestWizard.review.sees.beforeTitle')}</p>
            <ul className="list-disc space-y-1 pl-5">
              {SUPPLIER_SEES.before.map((key) => (
                <li key={key}>{t(none && key === SUPPLIER_SEES.before[1] ? 'requestWizard.review.sees.before.whereLocation' : key)}</li>
              ))}
              {template ? <li>{t('requestWizard.review.sees.before.checklist')}</li> : null}
            </ul>
          </div>
          <div className="space-y-1">
            <p className="font-medium">{t('requestWizard.review.sees.afterTitle')}</p>
            <ul className="list-disc space-y-1 pl-5">
              {SUPPLIER_SEES.after.filter((key) => !none || key !== SUPPLIER_SEES.after[0]).map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>
          <p className="flex items-start gap-2 text-foreground/70">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 break-words">{t(SUPPLIER_SEES.never)}</span>
          </p>
        </div>
      </PlainSection>

      {inApp ? <PaymentNotice /> : null}
    </div>
  );
}
