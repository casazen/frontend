import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check, Loader2, Users } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ChannelName } from '@/features/bookings/components/booking-facts';
import { BookingSwissNotification } from '@/features/bookings/components/booking-swiss-notification';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { formatTaxMoney } from '@/features/checkin/lib/tourist-tax-model';
import { taxBreakdownOf, taxCurrencyOf } from '@/features/checkin/wizard/lib/checkin-wizard-model';
import { useStayTouristTax } from '@/queries/use-checkin-wizard';
import { usePropertyPhotoMap } from '@/queries/use-property-photo-map';
import { getProblemMessage } from '@/lib/api-errors';
import type { StatusTone } from '@/lib/status-dictionary';
import { formatCurrency } from '@/lib/utils';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import {
  getAlloggiatiStatusLabel,
  getBookingSourceLabel,
  getServiceCategoryLabel,
  getServiceRequestStatusLabel,
} from '@/lib/i18n-labels';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useServiceRequests, useSuppliersByProperty } from '@/queries/use-service-requests';
import { ServiceCategorySelect } from '@/features/service-requests/components/service-category-picker';
import type { Booking } from '@/types';
import type { ServiceRequestStatus } from '@/types/service-request';
import type { GuestNotificationKind } from '@/types/alloggiati.types';
import {
  TOURIST_TAX_COLLECTIONS,
  TOURIST_TAX_NOT_DUE_REASONS,
  type CheckoutWizardState,
  type TouristTaxCollection,
  type TouristTaxNotDueReason,
} from '@/types/compliance.types';
import type { CheckoutAnswers } from '../checkout-wizard-model';
import { alloggiatiNow } from '../lib/checkout-result';

const selectClass =
  'flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The limit of the server (`StayCheckoutRules.PropertyNotesMaxLength`). */
export const PROPERTY_NOTES_MAX = 500;

const requestTone = (status: ServiceRequestStatus): StatusTone =>
  status === 'Richiesto' ? 'info' : status === 'Rifiutato' || status === 'Annullato' ? 'neutral' : 'success';

type DraftChange = (change: Partial<CheckoutAnswers>) => void;

function SummaryRow({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return (
    <div className="contents">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-break-word font-medium max-md:text-right" data-testid={testId}>{value}</dd>
    </div>
  );
}

const RADIO = 'mt-0.5 size-4 shrink-0 accent-(--ink-800)';
const OVERLINE = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

function RadioRow({ name, testId, checked, onChange, children }: { name: string; testId: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex min-h-7 cursor-pointer items-start gap-3 py-1 text-sm pointer-coarse:min-h-11 pointer-coarse:py-3">
      <input type="radio" name={name} data-testid={testId} className={RADIO} checked={checked} onChange={onChange} />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

export function StayFacts({ state }: { state: CheckoutWizardState }) {
  const { t, i18n } = useTranslation();
  const { stay } = state;
  const propertyPhotos = usePropertyPhotoMap();

  return (
    <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
      <SummaryRow label={t('compliance.checkout.stay.guest')} value={stay.guestName || t('compliance.checkout.guestFallback')} />
      <SummaryRow
        label={t('compliance.checkout.stay.property')}
        value={<PropertyNameWithThumb name={stay.propertyName} photoUrls={propertyPhotos.get(stay.propertyId)} className="max-w-full" />}
        testId="checkout-stay-property"
      />
      <SummaryRow
        label={t('compliance.checkout.stay.dates')}
        value={t('compliance.checkout.stay.datesValue', {
          from: formatStayDate(stay.checkInDate, i18n.language, { weekday: 'short', day: 'numeric' }),
          to: formatStayDate(stay.checkOutDate, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }),
          count: stay.nights,
        })}
        testId="checkout-stay-dates"
      />
      <SummaryRow
        label={t('compliance.checkout.stay.guests')}
        value={t('compliance.checkout.stay.guestsValue', {
          count: stay.numberOfGuests,
          children: stay.numberOfChildren,
        })}
      />
      <SummaryRow
        label={t('compliance.checkout.stay.source')}
        value={<ChannelName name={getBookingSourceLabel(stay.source, t)} brand={stay.source} icon={CHANNEL_ICONS[channelOf(stay.source)]} />}
        testId="checkout-stay-source"
      />
      <SummaryRow
        label={t('compliance.checkout.stay.departure')}
        value={stay.departureRegisteredAt
          ? formatRomeDateTime(stay.departureRegisteredAt, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
          : <span className="font-normal text-muted-foreground">{t('compliance.checkout.stay.departureNotRegistered')}</span>}
        testId="checkout-stay-departure"
      />
    </dl>
  );
}

export function StaySummaryStep({
  state,
  draft,
  onChange,
}: {
  state: CheckoutWizardState;
  draft: CheckoutAnswers;
  onChange: DraftChange;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-stay-summary">
      <StayFacts state={state} />
      <div className="flex items-start gap-3">
        <Checkbox
          id="confirm-departure"
          data-testid="checkout-confirm-departure"
          className="mt-0.5 size-5 border-[var(--stone-500)] data-[state=checked]:border-[var(--ink-700)] data-[state=checked]:bg-[var(--ink-700)]"
          checked={draft.departureConfirmed}
          onCheckedChange={(checked) => onChange({ departureConfirmed: checked === true })}
        />
        <Label htmlFor="confirm-departure" className="font-normal leading-relaxed">
          {t('compliance.checkout.confirmDepartureLabel')}
        </Label>
      </div>
    </div>
  );
}

/**
 * Step 2: the Alloggiati Web communication of the stay; never blocking. The data of the guests are completed in a panel over the wizard (a sub-step that
 * gives back this same step), never on another page. The status is the one the server holds now: it is read again when the step opens and after the
 * guests were saved, over the one the wizard started with (a failed read leaves the wizard's own).
 */
export function AlloggiatiStep({ state, onCompleteGuestData, onOpenAlloggiati }: { state: CheckoutWizardState; onCompleteGuestData?: () => void; onOpenAlloggiati?: () => void }) {
  const { t, i18n } = useTranslation();
  const live = useAlloggiatiStatus(state.bookingId, true, { refetchOnMount: 'always' });
  const alloggiati = alloggiatiNow(state.alloggiati, live.isError ? undefined : live.data);
  const failed = alloggiati.status === 'Errore' || alloggiati.status === 'Rifiutato';

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-alloggiati">
      <p>
        <span className="sr-only">{t('compliance.checkout.alloggiati.status')} </span>
        <StatusPill tone={alloggiati.sent ? 'success' : failed || alloggiati.isOverdue ? 'danger' : 'warning'} icon={alloggiati.sent ? Check : AlertTriangle}>
          <span data-testid="checkout-alloggiati-status">{getAlloggiatiStatusLabel(alloggiati.status, t)}</span>
        </StatusPill>
      </p>
      {alloggiati.sent ? (
        <p className="text-[13px]" data-testid="checkout-alloggiati-sent">{t('compliance.checkout.alloggiati.sentHint')}</p>
      ) : (
        <div className="space-y-1.5 text-[13px]" data-testid="checkout-alloggiati-to-send" role="status">
          <p>{failed ? t('compliance.checkout.alloggiati.failedHint') : t('compliance.checkout.alloggiati.toSendHint')}</p>
          {alloggiati.isOverdue && (
            <p className="font-semibold text-danger-foreground" data-testid="checkout-alloggiati-overdue">
              {t('compliance.checkout.alloggiati.overdue', {
                deadline: formatRomeDateTime(alloggiati.deadlineAt, i18n.language),
              })}
            </p>
          )}
          {!alloggiati.dataComplete && <p className="font-semibold">{t('compliance.checkout.alloggiati.dataIncomplete')}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {onCompleteGuestData && (
          <Button type="button" size="sm" variant="outline" onClick={onCompleteGuestData} data-testid="checkout-alloggiati-complete">
            <Users aria-hidden className="size-4" />
            {t('compliance.checkout.guestData.open')}
          </Button>
        )}
        {onOpenAlloggiati && (
          <Button type="button" variant="link" className="h-auto min-h-9 whitespace-normal px-0 text-left text-[13px] text-primary-text underline pointer-coarse:min-h-11" onClick={onOpenAlloggiati} data-testid="checkout-alloggiati-open">
            {t('compliance.checkout.done.next.alloggiatiLink')}
          </Button>
        )}
      </div>
    </div>
  );
}

export function SwissNotificationStep({
  state,
  kind,
  onCompleteGuestData,
}: {
  state: CheckoutWizardState;
  kind: Exclude<GuestNotificationKind, 'Alloggiati'>;
  onCompleteGuestData?: () => void;
}) {
  const { t } = useTranslation();
  const live = useAlloggiatiStatus(state.bookingId, true, { refetchOnMount: 'always' });
  const dataComplete = live.isError || !live.data ? state.alloggiati.dataComplete : live.data.dataComplete;
  const booking = {
    id: state.bookingId,
    propertyId: state.stay.propertyId,
    checkInDate: state.stay.checkInDate,
    status: state.bookingStatus as Booking['status'],
  };

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-guest-notification">
      <BookingSwissNotification booking={booking} ticino={kind === 'Ticino'} propertyLink={false} />
      <p className="text-sm text-muted-foreground">{t('compliance.checkout.guestNotification.notBlocking')}</p>
      {!dataComplete && (
        <p className="flex items-start gap-2 text-sm text-amber-900" role="status" data-testid="checkout-guest-notification-data-incomplete">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {t('compliance.checkout.guestNotification.dataIncomplete')}
        </p>
      )}
      {onCompleteGuestData && (
        <Button type="button" variant="outline" onClick={onCompleteGuestData} data-testid="checkout-guest-notification-complete">
          <Users aria-hidden className="mr-2 h-4 w-4" />
          {t('compliance.checkout.guestData.open')}
        </Button>
      )}
    </div>
  );
}

type StepProps = { state: CheckoutWizardState; draft: CheckoutAnswers; onChange: DraftChange };

export function CleaningNotes({ draft, onChange }: Pick<StepProps, 'draft' | 'onChange'>) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <Label htmlFor="checkout-cleaning-notes">{t('compliance.checkout.serviceNotes')}</Label>
      <Textarea
        id="checkout-cleaning-notes"
        value={draft.serviceNotes}
        maxLength={1000}
        onChange={(e) => onChange({ serviceNotes: e.target.value })}
        rows={3}
      />
    </div>
  );
}

export function CleaningRequestFields({ state, draft, onChange }: StepProps) {
  const { t } = useTranslation();
  const category = draft.serviceCategory || undefined;
  const suppliers = useSuppliersByProperty(category ? state.stay.propertyId : undefined, category);
  const supplierOptions = suppliers.data?.items ?? [];

  return (
    <div className="space-y-4 rounded-md border p-4">
      <div className="space-y-2">
        <Label htmlFor="checkout-cleaning-category">{t('serviceRequest.category')}</Label>
        <ServiceCategorySelect
          id="checkout-cleaning-category"
          value={draft.serviceCategory}
          onChange={(value) => onChange({ serviceCategory: value, supplierOrgId: null })}
          data-testid="checkout-cleaning-category"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="checkout-cleaning-supplier">{t('serviceRequest.supplier')}</Label>
        {suppliers.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="checkout-suppliers-loading">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('serviceRequest.suppliersLoading')}
          </p>
        ) : suppliers.isError ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-destructive" role="alert" data-testid="checkout-suppliers-error">
            <span>{getProblemMessage(suppliers.error, t) ?? t('serviceRequest.suppliersLoadError')}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void suppliers.refetch()}>
              {t('serviceRequest.retry')}
            </Button>
          </div>
        ) : supplierOptions.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="checkout-suppliers-empty">
            {t('compliance.checkout.cleaning.noSuppliers', { city: state.stay.propertyCity })}
          </p>
        ) : (
          <select
            id="checkout-cleaning-supplier"
            className={selectClass}
            value={supplierOptions.some((s) => s.orgId === draft.supplierOrgId) ? (draft.supplierOrgId ?? '') : ''}
            onChange={(e) => onChange({ supplierOrgId: e.target.value || null })}
            data-testid="checkout-cleaning-supplier"
          >
            <option value="">{t('serviceRequest.selectSupplier')}</option>
            {supplierOptions.map((supplier) => (
              <option key={supplier.orgId} value={supplier.orgId}>
                {supplier.legalName}{supplier.hostOrigin !== undefined && ` · ${t(supplier.hostOrigin ? 'supplier.trusted.privateSupplier' : 'supplier.trusted.marketplace')}`}
              </option>
            ))}
          </select>
        )}
      </div>
      <CleaningNotes draft={draft} onChange={onChange} />
    </div>
  );
}

export function CleaningExistingRequests({ bookingId, hideEmpty = false }: { bookingId: string; hideEmpty?: boolean }) {
  const { t } = useTranslation();
  const existing = useServiceRequests({ bookingId, pageSize: 20 });
  if (hideEmpty && !existing.isError && !existing.data?.items.length) return null;

  return (
    <div className="space-y-2">
      <p className={OVERLINE}>{t('compliance.checkout.cleaning.existingTitle')}</p>
      {existing.isLoading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('serviceRequest.listLoading')}
        </p>
      ) : existing.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive" data-testid="checkout-cleaning-existing-error">
          {getProblemMessage(existing.error, t) ?? t('serviceRequest.listLoadError')}
          <Button type="button" size="sm" variant="outline" onClick={() => void existing.refetch()}>{t('serviceRequest.retry')}</Button>
        </div>
      ) : (existing.data?.items.length ?? 0) === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="checkout-cleaning-existing-empty">
          {t('serviceRequest.emptyForStay')}
        </p>
      ) : (
        <ul className="divide-y divide-border text-sm" data-testid="checkout-cleaning-existing">
          {existing.data?.items.map((request) => (
            <li key={request.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{getServiceCategoryLabel(request.category, t)}</span>
                {request.supplierName ? <span className="block text-[13px] text-muted-foreground">{request.supplierName}</span> : null}
              </span>
              <StatusPill tone={requestTone(request.status)}>{getServiceRequestStatusLabel(request.status, t)}</StatusPill>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CleaningStep({
  state,
  draft,
  onChange,
}: {
  state: CheckoutWizardState;
  draft: CheckoutAnswers;
  onChange: DraftChange;
}) {
  const { t } = useTranslation();
  const requesting = draft.cleaningChoice === 'Request';

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-cleaning">
      <fieldset>
        <legend className="pb-1 text-sm">{t('compliance.checkout.cleaning.question')}</legend>
        <RadioRow name="checkout-cleaning" testId="checkout-cleaning-request" checked={requesting} onChange={() => onChange({ cleaningChoice: 'Request' })}>
          {t('compliance.checkout.cleaning.request')}
        </RadioRow>
        <RadioRow name="checkout-cleaning" testId="checkout-cleaning-skip" checked={draft.cleaningChoice === 'Skip'} onChange={() => onChange({ cleaningChoice: 'Skip' })}>
          {t('compliance.checkout.cleaning.skip')}
        </RadioRow>
      </fieldset>

      {requesting && <CleaningRequestFields state={state} draft={draft} onChange={onChange} />}

      <CleaningExistingRequests bookingId={state.bookingId} />
    </div>
  );
}

export function TouristTaxFacts({ state }: { state: CheckoutWizardState }) {
  const { t, i18n } = useTranslation();
  const { touristTax } = state;
  const calculated = useStayTouristTax(state.bookingId).data;
  const due = calculated && calculated.total != null && !calculated.stale ? taxBreakdownOf(calculated) : null;
  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'it-IT';
  const money = (amount: number) => formatTaxMoney(amount, taxCurrencyOf(calculated), locale);
  const byRate = due && due.perPersonPerNight !== null && Math.abs(due.payingGuests * due.taxableNights * due.perPersonPerNight - (due.total ?? 0)) < 0.005;

  return (
    <>
      {due && due.total !== null && (
        <p className="text-[13px]" data-testid="checkout-tourist-tax-due">
          {byRate
            ? t('compliance.checkout.touristTax.dueByRate', {
                guests: t('compliance.checkout.touristTax.dueGuests', { count: due.payingGuests }),
                nights: t('booking.create.stay.nights', { count: due.taxableNights }),
                rate: money(due.perPersonPerNight as number),
              })
            : t('compliance.checkout.touristTax.due')}{' '}
          <strong className="font-bold">{money(due.total)}</strong>
        </p>
      )}
      {touristTax.recordedAmount !== null ? due?.total === touristTax.recordedAmount ? null : (
        <p className="text-sm" data-testid="checkout-tourist-tax-amount">
          {t('compliance.checkout.touristTax.recorded', {
            amount: formatCurrency(touristTax.recordedAmount, touristTax.currency),
          })}
        </p>
      ) : due?.total != null ? null : (
        <p className="text-sm text-muted-foreground" data-testid="checkout-tourist-tax-unknown">
          {t('compliance.checkout.touristTax.notRecorded')}
        </p>
      )}
      {touristTax.collectedWithOnlinePayment && (
        <p className="text-sm text-muted-foreground" data-testid="checkout-tourist-tax-paid-online">
          {t('compliance.checkout.touristTax.paidOnline')}
        </p>
      )}
    </>
  );
}

export function TouristTaxReason({ draft, onChange }: Pick<StepProps, 'draft' | 'onChange'>) {
  const { t } = useTranslation();
  const reasonId = useId();

  return (
    <Field id={reasonId} label={t('compliance.checkout.touristTax.reason')} hint={t('compliance.checkout.touristTax.reasonHint')}>
      <select
        className={selectClass}
        disabled={draft.touristTaxCollection !== 'NotDue'}
        value={draft.touristTaxCollection === 'NotDue' ? (draft.touristTaxNotDueReason ?? '') : ''}
        onChange={(event) => onChange({ touristTaxNotDueReason: (event.target.value || null) as TouristTaxNotDueReason | null })}
        data-testid="checkout-tourist-tax-reason"
      >
        <option value="">{t('compliance.checkout.touristTax.reasonChoose')}</option>
        {TOURIST_TAX_NOT_DUE_REASONS.map((reason) => (
          <option key={reason} value={reason}>{t(`compliance.checkout.touristTax.notDueReason.${reason}`)}</option>
        ))}
      </select>
    </Field>
  );
}

export function TouristTaxStep({
  state,
  draft,
  onChange,
}: {
  state: CheckoutWizardState;
  draft: CheckoutAnswers;
  onChange: DraftChange;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-tourist-tax">
      <TouristTaxFacts state={state} />
      <fieldset>
        <legend className={`${OVERLINE} pb-1`}>{t('compliance.checkout.touristTax.question')}</legend>
        {TOURIST_TAX_COLLECTIONS.map((collection: TouristTaxCollection) => (
          <RadioRow key={collection} name="checkout-tourist-tax" testId={`checkout-tourist-tax-${collection}`} checked={draft.touristTaxCollection === collection} onChange={() => onChange({ touristTaxCollection: collection })}>
            {t(`compliance.checkout.touristTax.collection.${collection}`)}
          </RadioRow>
        ))}
      </fieldset>
      <TouristTaxReason draft={draft} onChange={onChange} />
      {draft.touristTaxCollection === 'NotCollected' && (
        <p className="flex items-start gap-2 text-sm text-amber-800" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {t('compliance.checkout.touristTax.notCollectedHint')}
        </p>
      )}
    </div>
  );
}

export function PropertyReadyStep({ draft, onChange }: { draft: CheckoutAnswers; onChange: DraftChange }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-property-ready">
      <fieldset>
        <legend className={`${OVERLINE} pb-2`}>{t('compliance.checkout.propertyReady.question')}</legend>
        <div className="inline-flex max-w-full overflow-hidden rounded-md border border-(--stone-400) max-md:flex">
          {([true, false] as const).map((ready) => (
            <label key={String(ready)} className="relative flex min-h-9 cursor-pointer items-center justify-center px-3 text-[13px] font-medium not-first:border-l not-first:border-(--stone-400) has-checked:bg-(--ink-800) has-checked:font-semibold has-checked:text-white has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring max-md:min-h-11 max-md:flex-1">
              <input
                type="radio"
                name="checkout-property-ready"
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                data-testid={ready ? 'checkout-property-ready-yes' : 'checkout-property-ready-no'}
                checked={draft.propertyReady === ready}
                onChange={() => onChange({ propertyReady: ready })}
              />
              {ready ? t('compliance.checkout.propertyReady.yes') : t('compliance.checkout.propertyReady.no')}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Field id="checkout-property-notes" label={t('compliance.checkout.propertyReady.notes')}>
          <Textarea
            data-testid="checkout-property-notes"
            value={draft.propertyNotes}
            maxLength={PROPERTY_NOTES_MAX}
            onChange={(e) => onChange({ propertyNotes: e.target.value })}
            rows={3}
          />
        </Field>
        <p className="pt-1 text-right text-xs font-semibold tabular-nums text-muted-foreground" aria-hidden="true">{`${draft.propertyNotes.length}/${PROPERTY_NOTES_MAX}`}</p>
        <p className="text-xs text-muted-foreground">{t('compliance.checkout.propertyReady.notReadyHint')}</p>
      </div>
    </div>
  );
}
