import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FormProvider, useForm, useFormContext, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { CreditCard, Send, ShieldCheck, MapPin } from 'lucide-react';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { DeskCard } from '@/components/shared/desk/desk-card';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { PageCrumbs } from '@/components/layout/page-crumbs';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import { formatWorkDuration } from '@/lib/work-duration';
import { useHostSupplierServices } from '@/queries/use-host-supplier-catalog';
import { interventionDetailKey, useMarketplaceSupplier, useRequestSuppliers } from '@/queries/use-service-requests';
import type { HostSupplierService } from '@/types/host-supplier-catalog';
import { BOOKED_PARAM, marketplaceForPropertyPath, NO_PROPERTY } from '../paths';
import { needsAuthorization } from '../../prepayment';
import { ChecklistSection } from './request-checklist';
import { RequestDone, type RequestSent } from './request-done';
import { assign, useTurnoverWindow, useUpcomingStays } from './request-form';
import { isCatalogService, propertyScopeOf, proposedSchedule, realPropertyId, withoutProperty, type RequestValues } from './request-model';
import { useSendRequest } from './request-send';
import { useRequestSchemas, useRequestStart, useServiceCrumbs, type RequestStart } from './request-start';
import { paidInApp, priceLine } from './request-price';
import { CatalogProblem, LocationField, NotesField, PayerChoice, PaymentCard, PhotosField, StayField, WhenFields } from './request-steps';

export function DirectServiceRequestPage() {
  const { t } = useTranslation();
  const [search] = useSearchParams();
  const { gate, start } = useRequestStart(search);
  const crumbs = useServiceCrumbs(realPropertyId(search.get('propertyId') ?? ''));

  return (
    <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="request-page">
      <div className="space-y-1">
        <PageCrumbs items={crumbs} />
        <DeskHeader title={t('requestService.title')} />
      </div>
      {start ? <DirectRequestForm start={start} /> : gate}
    </div>
  );
}

function DirectRequestForm({ start }: { start: RequestStart }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const queryClient = useQueryClient();
  const [, setSearch] = useSearchParams();
  const schemas = useRequestSchemas();
  const resolver = useMemo(() => zodResolver(schemas.property.and(schemas.details)) as unknown as Resolver<RequestValues>, [schemas]);
  const form = useForm<RequestValues>({ defaultValues: start.values, resolver, mode: 'onTouched' });
  const { send, refusal, checkAfterFailure, sending } = useSendRequest({ unknownKey: 'requestService.errors.unknown' });
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState<RequestSent | null>(null);
  const [propertyId, category, supplierOrgId, serviceId, serviceName, estimate, quote] = useWatch({
    control: form.control,
    name: ['propertyId', 'category', 'supplierOrgId', 'serviceId', 'serviceName', 'serviceEstimateCents', 'serviceRequiresQuote'],
  });
  const supplier = useRequestSuppliers(propertyScopeOf(propertyId), category).data?.items.find((candidate) => candidate.orgId === supplierOrgId);
  const inApp = paidInApp(flags, supplier);

  if (sent) {
    const marketplace = { label: t('requestWizard.done.external.back'), to: marketplaceForPropertyPath(realPropertyId(propertyId)) };
    return <RequestDone sent={sent} values={form.getValues()} stayId={start.stay?.id} secondary={start.stay ? undefined : marketplace} />;
  }

  // A fixed price paid in the app: the card is asked as soon as the service is booked (the server says whether it is, on the answer).
  const prepaid = inApp && isCatalogService(serviceId) && estimate !== null && !quote;

  const submit = form.handleSubmit(async () => {
    // The schemas only check the fields the host fills in and drop the rest: the supplier and the service come from the address.
    const answers = form.getValues();
    // The service of the address is not offered for this place: the page says so, and there is nothing to send.
    if (answers.serviceName === '') return;
    setFailed(false);
    let request;
    try {
      request = await send(answers);
    } catch {
      setFailed(true);
      return;
    }
    if (needsAuthorization(request) && request.price?.amountCents) {
      // The address names the request from now on: a reload or the way back from 3-D Secure pays for it, never creates another.
      queryClient.setQueryData(interventionDetailKey(request.id), request);
      setSearch((previous) => {
        const next = new URLSearchParams(previous);
        next.set(BOOKED_PARAM, request.id);
        return next;
      }, { replace: true });
      return;
    }
    setSent({ kind: 'request', request, supplierName: answers.supplierName });
  });

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={(event) => void submit(event)} className={cn('grid items-start gap-5', inApp && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]')} data-testid="direct-request">
        <div className="min-w-0 space-y-5">
        <ChosenService supplierName={supplier?.legalName} trusted={supplier?.hostOrigin === true} guaranteed={inApp} />
        <PlaceFields start={start} />
        <WhenSection start={start} />
        <DeskCard title={t('requestWizard.review.notes')}>
          <NotesField />
          <PhotosField />
        </DeskCard>
        <ChecklistSection />
        <PayerChoice />

        {failed ? (
          <Alert variant="danger" data-testid="direct-request-error">
            <p role="alert">{refusal ?? t('requestWizard.errors.sendFailed')}</p>
            {checkAfterFailure ? (
              <Link to={checkAfterFailure} className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4">
                {t('requestService.errors.checkList')}
              </Link>
            ) : null}
          </Alert>
        ) : null}

        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={sending || form.formState.isSubmitting || serviceName === ''} data-testid="direct-request-send">
          {prepaid ? <CreditCard aria-hidden="true" /> : <Send aria-hidden="true" />}
          {t(prepaid ? 'requestService.bookAndPay' : 'requestService.send')}
        </Button>
        </div>
        {inApp ? <PaymentCard /> : null}
      </form>
    </FormProvider>
  );
}

function serviceFields(service: HostSupplierService): Partial<RequestValues> {
  return {
    serviceName: service.name,
    serviceMinutes: service.durationMinutes,
    serviceEstimateCents: service.estimatedAmountCents,
    serviceRequiresQuote: service.requiresQuote,
    servicePriceFromCents: service.priceFromCents,
    servicePriceUnit: service.priceUnit,
  };
}

function ChosenService({ supplierName, trusted, guaranteed }: { supplierName?: string; trusted: boolean; guaranteed: boolean }) {
  const { t, i18n } = useTranslation();
  const { control, setValue, getValues } = useFormContext<RequestValues>();
  const [propertyId, category, supplierOrgId, serviceId, serviceName, serviceMinutes] = useWatch({
    control,
    name: ['propertyId', 'category', 'supplierOrgId', 'serviceId', 'serviceName', 'serviceMinutes'],
  });
  const services = useHostSupplierServices(supplierOrgId, propertyScopeOf(propertyId), category);
  const marketplace = useMarketplaceSupplier(supplierOrgId);
  const offered = services.data?.items.find((candidate) => candidate.id === serviceId);
  const listed = marketplace.data?.services?.find((candidate) => candidate.id === serviceId);
  const unavailable = services.isSuccess && !offered;

  useEffect(() => {
    if (!offered) return;
    const current = getValues();
    if (current.serviceName === offered.name && current.serviceMinutes === offered.durationMinutes && current.serviceEstimateCents === offered.estimatedAmountCents) return;
    const timed = offered.durationMinutes === null && current.startTime === '' ? proposedSchedule(null) : {};
    assign(setValue, { ...serviceFields(offered), ...timed });
  }, [offered, getValues, setValue]);

  const name = offered?.name ?? listed?.name ?? serviceName;
  const minutes = offered ? offered.durationMinutes : listed?.durationMinutes ?? serviceMinutes;
  const seller = supplierName ?? marketplace.data?.legalName;
  const values = getValues();

  return (
    <section className="overflow-hidden rounded-lg border bg-card" aria-label={t('requestService.chosen')} data-testid="direct-request-service">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
        <ServiceCover name={name || getServiceCategoryLabel(category, t)} category={category} photo={offered?.photoUrl ?? listed?.photoUrl} className="h-full max-md:hidden" />
        <div className="min-w-0 space-y-1 p-4 sm:pl-0 max-md:pl-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('requestService.chosen')}</p>
          <h2 className="wrap-break-word font-display text-xl font-semibold max-md:font-sans max-md:text-[15px]">{name || <SkeletonLine lines={1} label={t('requestWizard.who.loadingServices')} />}</h2>
          {seller ? <p className="wrap-break-word text-[13px]">{t('requestService.by', { supplier: seller })}</p> : null}
          <p className="text-[13px] font-semibold" data-testid="direct-request-price">
            {offered ? priceLine({ ...values, ...serviceFields(offered) }, t, i18n.language, trusted) : t('requestWizard.review.priceTbd')}
          </p>
          <p className="text-sm text-foreground/70">{minutes ? formatWorkDuration(minutes, t) : t('requestWizard.who.noDuration')}</p>
          {guaranteed ? (
            <p className="flex items-center gap-1.5 text-sm font-medium" data-testid="direct-request-guarantee">
              <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-primary-text" />
              {t('serviceGuarantee.guarantee')}
            </p>
          ) : null}
        </div>
      </div>
      {services.isError ? <div className="m-4"><CatalogProblem error={services.error} /></div> : null}
      {unavailable ? (
        <Alert variant="warning" className="m-4" data-testid="direct-request-unavailable">
          {t('requestService.unavailable')}
        </Alert>
      ) : null}
    </section>
  );
}

function PlaceFields({ start }: { start: RequestStart }) {
  const { t } = useTranslation();
  const { register, control, setValue, formState } = useFormContext<RequestValues>();
  const propertyId = useWatch({ control, name: 'propertyId' });
  const field = register('propertyId');
  const properties = start.propertyList ?? [];
  const none = withoutProperty(propertyId);
  const { stays } = useUpcomingStays(none ? '' : propertyId, start.stay);

  return (
    <DeskCard title={t('requestService.where')}>
      <div className="space-y-4">
        <Field label={t('requestService.property')} error={formState.errors.propertyId}>
          <Select
            data-testid="direct-request-property"
            {...field}
            onChange={(event) => {
              void field.onChange(event);
              setValue('bookingId', '', { shouldDirty: true });
              setValue('startTime', '', { shouldDirty: true });
            }}
          >
            {propertyId === '' ? <option value="">{t('requestService.chooseProperty')}</option> : null}
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {[property.name, property.city].filter(Boolean).join(' · ')}
              </option>
            ))}
            {start.allowWithoutProperty ? <option value={NO_PROPERTY}>{t('requestWizard.property.none.title')}</option> : null}
          </Select>
        </Field>
        {none ? (
          <>
            <Alert variant="info" icon={MapPin}>{t('requestService.noPropertyText')}</Alert>
            <LocationField />
          </>
        ) : propertyId !== '' ? (
          <details className="max-md:rounded-lg max-md:border max-md:bg-card max-md:p-3" open={!!start.stay} data-testid="direct-request-stay">
            <summary className="min-h-11 cursor-pointer content-center text-[13px] font-semibold">{t('requestService.linkStay')}</summary>
            <div className="pt-3">
              <StayField stays={stays} />
            </div>
          </details>
        ) : null}
      </div>
    </DeskCard>
  );
}

function WhenSection({ start }: { start: RequestStart }) {
  const { t } = useTranslation();
  const { control } = useFormContext<RequestValues>();
  const [propertyId, serviceName, supplierOrgId, category] = useWatch({ control, name: ['propertyId', 'serviceName', 'supplierOrgId', 'category'] });
  const services = useHostSupplierServices(supplierOrgId, propertyScopeOf(propertyId), category);
  const { stays } = useUpcomingStays(withoutProperty(propertyId) ? '' : propertyId, start.stay);
  const window = useTurnoverWindow(stays);

  return (
    <DeskCard title={t('requestWizard.details.when')}>
      {propertyId === '' ? (
        <Alert variant="info" data-testid="direct-request-pick-property">{t('requestService.pickPropertyFirst')}</Alert>
      ) : services.isPending ? (
        <SkeletonLine lines={2} label={t('requestWizard.who.loadingServices')} />
      ) : serviceName === '' ? null : (
        <WhenFields window={window} stays={stays} />
      )}
    </DeskCard>
  );
}
