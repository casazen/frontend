import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Loader2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ChannelName } from '@/features/bookings/components/booking-facts';
import { BookingSwissNotification } from '@/features/bookings/components/booking-swiss-notification';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { usePropertyPhotoMap } from '@/queries/use-property-photo-map';
import { getProblemMessage } from '@/lib/api-errors';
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
import type { GuestNotificationKind } from '@/types/alloggiati.types';
import {
  TOURIST_TAX_COLLECTIONS,
  type CheckoutWizardState,
  type TouristTaxCollection,
} from '@/types/compliance.types';
import type { CheckoutAnswers } from '../checkout-wizard-model';
import { alloggiatiNow } from '../lib/checkout-result';

const selectClass =
  'flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

type DraftChange = (change: Partial<CheckoutAnswers>) => void;

function SummaryRow({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return (
    <div className="grid min-w-0 gap-1 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-semibold" data-testid={testId}>
        {value}
      </dd>
    </div>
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
  const { t, i18n } = useTranslation();
  const { stay } = state;
  const propertyPhotos = usePropertyPhotoMap();

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-stay-summary">
      <dl className="divide-y rounded-xl border bg-muted/30 px-4 py-2">
        <SummaryRow label={t('compliance.checkout.stay.guest')} value={stay.guestName || t('compliance.checkout.guestFallback')} />
        <SummaryRow
          label={t('compliance.checkout.stay.property')}
          value={<PropertyNameWithThumb name={stay.propertyName} photoUrls={propertyPhotos.get(stay.propertyId)} className="max-w-full" />}
          testId="checkout-stay-property"
        />
        <SummaryRow
          label={t('compliance.checkout.stay.dates')}
          value={t('compliance.checkout.stay.datesValue', {
            from: formatStayDate(stay.checkInDate, i18n.language),
            to: formatStayDate(stay.checkOutDate, i18n.language),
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
      </dl>
      <div className="flex items-start gap-3">
        <Checkbox
          id="confirm-departure"
          data-testid="checkout-confirm-departure"
          checked={draft.departureConfirmed}
          onCheckedChange={(checked) => onChange({ departureConfirmed: checked === true })}
        />
        <Label htmlFor="confirm-departure" className="leading-relaxed">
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
export function AlloggiatiStep({ state, onCompleteGuestData }: { state: CheckoutWizardState; onCompleteGuestData?: () => void }) {
  const { t, i18n } = useTranslation();
  const live = useAlloggiatiStatus(state.bookingId, true, { refetchOnMount: 'always' });
  const alloggiati = alloggiatiNow(state.alloggiati, live.isError ? undefined : live.data);
  const failed = alloggiati.status === 'Errore' || alloggiati.status === 'Rifiutato';

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-alloggiati">
      <p className="text-sm">
        {t('compliance.checkout.alloggiati.status')}{' '}
        <span className="font-medium" data-testid="checkout-alloggiati-status">
          {getAlloggiatiStatusLabel(alloggiati.status, t)}
        </span>
      </p>
      {alloggiati.sent ? (
        <p className="flex items-center gap-2 text-sm text-green-700" data-testid="checkout-alloggiati-sent">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {t('compliance.checkout.alloggiati.sentHint')}
        </p>
      ) : (
        <div
          className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
          data-testid="checkout-alloggiati-to-send"
          role="status"
        >
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {failed ? t('compliance.checkout.alloggiati.failedHint') : t('compliance.checkout.alloggiati.toSendHint')}
          </p>
          {alloggiati.isOverdue && (
            <p data-testid="checkout-alloggiati-overdue">
              {t('compliance.checkout.alloggiati.overdue', {
                deadline: formatRomeDateTime(alloggiati.deadlineAt, i18n.language),
              })}
            </p>
          )}
          {!alloggiati.dataComplete && <p>{t('compliance.checkout.alloggiati.dataIncomplete')}</p>}
        </div>
      )}
      {onCompleteGuestData && (
        <Button type="button" variant="outline" onClick={onCompleteGuestData} data-testid="checkout-alloggiati-complete">
          <Users aria-hidden className="mr-2 h-4 w-4" />
          {t('compliance.checkout.guestData.open')}
        </Button>
      )}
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
  const category = draft.serviceCategory || undefined;
  const suppliers = useSuppliersByProperty(requesting && category ? state.stay.propertyId : undefined, category);
  const supplierOptions = suppliers.data?.items ?? [];
  const existing = useServiceRequests({ bookingId: state.bookingId, pageSize: 20 });

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-cleaning">
      <div className="space-y-2">
        <p className="text-sm font-medium">{t('compliance.checkout.cleaning.existingTitle')}</p>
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
          <ul className="space-y-1 text-sm" data-testid="checkout-cleaning-existing">
            {existing.data?.items.map((request) => (
              <li key={request.id}>
                {`${getServiceCategoryLabel(request.category, t)} · ${request.supplierName ?? ''} · ${getServiceRequestStatusLabel(request.status, t)}`}
              </li>
            ))}
          </ul>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t('compliance.checkout.cleaning.question')}</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary">
          <input
            type="radio"
            name="checkout-cleaning"
            data-testid="checkout-cleaning-request"
            checked={requesting}
            onChange={() => onChange({ cleaningChoice: 'Request' })}
          />
          {t('compliance.checkout.cleaning.request')}
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary">
          <input
            type="radio"
            name="checkout-cleaning"
            data-testid="checkout-cleaning-skip"
            checked={draft.cleaningChoice === 'Skip'}
            onChange={() => onChange({ cleaningChoice: 'Skip' })}
          />
          {t('compliance.checkout.cleaning.skip')}
        </label>
      </fieldset>

      {requesting && (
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
        </div>
      )}
    </div>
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
  const { touristTax } = state;

  return (
    <div className="space-y-4" data-testid="checkout-step-panel-tourist-tax">
      {touristTax.recordedAmount !== null ? (
        <p className="text-sm" data-testid="checkout-tourist-tax-amount">
          {t('compliance.checkout.touristTax.recorded', {
            amount: formatCurrency(touristTax.recordedAmount, touristTax.currency),
          })}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground" data-testid="checkout-tourist-tax-unknown">
          {t('compliance.checkout.touristTax.notRecorded')}
        </p>
      )}
      {touristTax.collectedWithOnlinePayment && (
        <p className="text-sm text-muted-foreground" data-testid="checkout-tourist-tax-paid-online">
          {t('compliance.checkout.touristTax.paidOnline')}
        </p>
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t('compliance.checkout.touristTax.question')}</legend>
        {TOURIST_TAX_COLLECTIONS.map((collection: TouristTaxCollection) => (
          <label key={collection} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="checkout-tourist-tax"
              data-testid={`checkout-tourist-tax-${collection}`}
              checked={draft.touristTaxCollection === collection}
              onChange={() => onChange({ touristTaxCollection: collection })}
            />
            {t(`compliance.checkout.touristTax.collection.${collection}`)}
          </label>
        ))}
      </fieldset>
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
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t('compliance.checkout.propertyReady.question')}</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary">
          <input
            type="radio"
            name="checkout-property-ready"
            data-testid="checkout-property-ready-yes"
            checked={draft.propertyReady === true}
            onChange={() => onChange({ propertyReady: true })}
          />
          {t('compliance.checkout.propertyReady.yes')}
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary">
          <input
            type="radio"
            name="checkout-property-ready"
            data-testid="checkout-property-ready-no"
            checked={draft.propertyReady === false}
            onChange={() => onChange({ propertyReady: false })}
          />
          {t('compliance.checkout.propertyReady.no')}
        </label>
      </fieldset>
      {draft.propertyReady === false && (
        <p className="text-sm text-muted-foreground">{t('compliance.checkout.propertyReady.notReadyHint')}</p>
      )}
      <div className="space-y-2">
        <Label htmlFor="checkout-property-notes">{t('compliance.checkout.propertyReady.notes')}</Label>
        <Textarea
          id="checkout-property-notes"
          data-testid="checkout-property-notes"
          value={draft.propertyNotes}
          maxLength={1000}
          onChange={(e) => onChange({ propertyNotes: e.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}
