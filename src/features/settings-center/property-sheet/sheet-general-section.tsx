import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { AlertTriangle, Check, MapPin } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiClient } from '@/api/client';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import type { Extra } from '@/features/bookings/components/host-extra-model';
import { formatExtraPrice } from '@/features/guest-portal/guest-host-extra-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { propertyStatus } from '@/lib/status-dictionary';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { isValidCin, normalizeCin } from '@/lib/cin-format';
import { useUpdateProperty } from '@/queries/use-properties';
import { usePropertyGroups, useSavePlannerIdentity } from '@/queries/use-property-sheet';
import { ACCOMMODATION_TYPES, type AccommodationType, type Property } from '@/types';
import type { PropertyCompleteness } from '@/types/property-sheet.types';
import { PLANNER_NAME_MAX, SHORT_CODE_PATTERN, normalizeShortCode } from './property-sheet-model';
import { useSheetDirty } from './sheet-dirty-context';
import { SheetSaveBar } from './sheet-save-bar';

interface GeneralForm {
  name: string;
  accommodationType: AccommodationType | '';
  shortCode: string;
  plannerName: string;
  groupId: string;
  cinCode: string;
  maxGuests: string;
  checkInFrom: string | null;
  checkInTo: string | null;
  checkOutBy: string | null;
  regionalCode: string;
  standardOccupancy: string;
  minimumOccupancy: string;
  lateArrivalUntil: string | null;
  lateArrivalSupplementId: string;
}

type Times = PropertyCompleteness['times'];

function formOf(property: Property, times: Times): GeneralForm {
  return {
    name: property.name,
    accommodationType: property.accommodationType ?? '',
    shortCode: property.shortCode ?? '',
    plannerName: property.plannerName ?? '',
    groupId: property.groupId ?? '',
    cinCode: property.cinCode ?? '',
    maxGuests: String(property.maxGuests),
    checkInFrom: times ? (times.checkInFrom.source === 'Property' ? times.checkInFrom.value : null) : property.checkInFrom ?? null,
    checkInTo: times ? (times.checkInTo.source === 'Property' ? times.checkInTo.value : null) : property.checkInTo ?? null,
    checkOutBy: times ? (times.checkOutBy.source === 'Property' ? times.checkOutBy.value : null) : property.checkOutBy ?? null,
    regionalCode: property.regionalCode ?? '',
    standardOccupancy: property.standardOccupancy != null ? String(property.standardOccupancy) : '',
    minimumOccupancy: property.minimumOccupancy != null ? String(property.minimumOccupancy) : '',
    lateArrivalUntil: property.lateArrivalUntil ?? null,
    lateArrivalSupplementId: property.lateArrivalSupplement?.id ?? '',
  };
}

const FIELD_LABELS: Record<keyof GeneralForm, string> = {
  name: 'propertySheet.general.name',
  accommodationType: 'propertySheet.general.type',
  shortCode: 'propertySheet.shortCode',
  plannerName: 'propertySheet.general.plannerName',
  groupId: 'propertySheet.general.group',
  cinCode: 'propertySheet.general.cin',
  maxGuests: 'propertySheet.general.maxGuests',
  checkInFrom: 'propertySheet.general.checkInFrom',
  checkInTo: 'propertySheet.general.checkInTo',
  checkOutBy: 'propertySheet.general.checkOutBy',
  regionalCode: 'propertySheet.general.regionalCode',
  standardOccupancy: 'propertySheet.general.standardOccupancy',
  minimumOccupancy: 'propertySheet.general.minimumOccupancyChange',
  lateArrivalUntil: 'propertySheet.general.lateArrival',
  lateArrivalSupplementId: 'propertySheet.general.lateSupplement',
};

type DetailField = 'regionalCode' | 'standardOccupancy' | 'minimumOccupancy' | 'lateArrivalUntil' | 'lateArrivalSupplementId';

const DETAIL_ERRORS: Record<string, { field: DetailField; key: string }> = {
  property_regional_code_invalid: { field: 'regionalCode', key: 'propertySheet.general.errors.regionalCode' },
  property_standard_occupancy_invalid: { field: 'standardOccupancy', key: 'propertySheet.general.errors.standardOccupancy' },
  property_minimum_occupancy_invalid: { field: 'minimumOccupancy', key: 'propertySheet.general.errors.minimumOccupancy' },
  property_late_arrival_invalid: { field: 'lateArrivalUntil', key: 'propertySheet.general.errors.lateArrival' },
  property_late_arrival_supplement_invalid: { field: 'lateArrivalSupplementId', key: 'propertySheet.general.errors.lateSupplement' },
};

const REGIONAL_CODE_MAX = 40;
const REGIONAL_CODE_PATTERN = /^[A-Z0-9][A-Z0-9./:_-]*$/;

function normalizeRegionalCode(value: string) {
  return value.replace(/\s+/g, '').toUpperCase();
}

function isRegionalCodeValid(code: string) {
  return !code || (code.length <= REGIONAL_CODE_MAX && REGIONAL_CODE_PATTERN.test(code));
}

function occupancyOf(value: string) {
  return value.trim() === '' ? null : Number(value);
}

/** 1 ≤ minimum ≤ standard ≤ maximum guests, each optional: the same rule as the server. */
function occupancyErrors(maxGuests: number, standard: number | null, minimum: number | null) {
  const standardWrong = standard !== null && !(Number.isInteger(standard) && standard >= 1 && standard <= maxGuests);
  const minimumWrong = minimum !== null
    && !(Number.isInteger(minimum) && minimum >= 1 && minimum <= maxGuests && (standard === null || minimum <= standard));
  return { standardWrong, minimumWrong };
}

const SHORT_CODE_ERRORS: Record<string, string> = {
  property_short_code_invalid: 'propertySheet.general.errors.shortCodeInvalid',
  property_short_code_taken: 'propertySheet.general.errors.shortCodeTaken',
  property_planner_name_too_long: 'propertySheet.general.errors.plannerNameTooLong',
  property_group_not_found: 'propertySheet.general.errors.groupNotFound',
};

const CHECK_IN_WINDOW_INVALID = 'property_check_in_window_invalid';

function minutesOf(time: string | null | undefined) {
  return time ? time.slice(0, 5) : null;
}

function isLateArrivalValid(checkInTo: string | null | undefined, lateArrival: string | null | undefined) {
  const latest = minutesOf(checkInTo);
  const late = minutesOf(lateArrival);
  return !latest || !late || late > latest;
}

function isCheckInWindowValid(from: string | null | undefined, to: string | null | undefined) {
  const earliest = minutesOf(from);
  const latest = minutesOf(to);
  return !earliest || !latest || latest > earliest;
}

export function SheetGeneralSection({ property, times }: { property: Property; times?: Times }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'property.write');
  const plannerIdentity = flags.plannerCompact;
  const details = flags.propertyGeneralDetails;
  const groups = usePropertyGroups(plannerIdentity);
  const supplements = useLateArrivalSupplements(property.id, details && canWrite);
  const saved = useMemo(() => formOf(property, times), [property, times]);
  const [form, setForm] = useState(saved);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [windowRefused, setWindowRefused] = useState(false);
  const [refusedField, setRefusedField] = useState<{ field: DetailField; message: string } | null>(null);
  const [addressOpen, setAddressOpen] = useState(false);
  const update = useUpdateProperty();
  const identity = useSavePlannerIdentity(property.id);
  const dirty = useSheetDirty();


  const changedKeys = (Object.keys(FIELD_LABELS) as (keyof GeneralForm)[]).filter((key) => form[key] !== saved[key]);
  const changes = changedKeys.map((key) => t(FIELD_LABELS[key]));
  const changesKey = changes.join('|');
  const { setChanges } = dirty;
  useEffect(() => {
    setChanges(changesKey ? changesKey.split('|') : []);
  }, [changesKey, setChanges]);
  useEffect(() => () => setChanges([]), [setChanges]);

  const cin = normalizeCin(form.cinCode);
  const cinError = submitted && cin && !isValidCin(cin) ? t('property.validation.cin.format') : undefined;
  const shortCode = normalizeShortCode(form.shortCode);
  const shortCodeError = submitted && shortCode && !SHORT_CODE_PATTERN.test(shortCode) ? t('propertySheet.general.errors.shortCodeInvalid') : undefined;
  const nameError = submitted && !form.name.trim() ? t('propertySheet.general.errors.nameRequired') : undefined;
  const guestsError = submitted && !(Number(form.maxGuests) >= 1) ? t('propertySheet.general.errors.maxGuests') : undefined;
  const windowChanged = form.checkInFrom !== saved.checkInFrom || form.checkInTo !== saved.checkInTo;
  const windowValid = !windowChanged || isCheckInWindowValid(
    form.checkInFrom ?? (times?.checkInFrom.source === 'Agency' ? times.checkInFrom.value : null),
    form.checkInTo ?? (times?.checkInTo.source === 'Agency' ? times.checkInTo.value : null),
  );
  const windowError = (submitted && !windowValid) || windowRefused ? t('propertySheet.general.errors.checkInWindow') : undefined;
  const regionalCode = normalizeRegionalCode(form.regionalCode);
  const standardOccupancy = occupancyOf(form.standardOccupancy);
  const minimumOccupancy = occupancyOf(form.minimumOccupancy);
  const { standardWrong, minimumWrong } = occupancyErrors(Number(form.maxGuests), standardOccupancy, minimumOccupancy);
  const effectiveCheckInTo = form.checkInTo ?? (times?.checkInTo.source === 'Agency' ? times.checkInTo.value : null);
  const lateArrivalValid = (form.lateArrivalUntil === saved.lateArrivalUntil && form.checkInTo === saved.checkInTo)
    || isLateArrivalValid(effectiveCheckInTo, form.lateArrivalUntil);
  const detailsValid = !details || (isRegionalCodeValid(regionalCode) && !standardWrong && !minimumWrong && lateArrivalValid);
  const detailError = (field: DetailField, wrong: boolean, key: string) =>
    refusedField?.field === field ? refusedField.message : submitted && wrong ? t(key) : undefined;
  const regionalCodeError = detailError('regionalCode', !isRegionalCodeValid(regionalCode), 'propertySheet.general.errors.regionalCode');
  const standardError = detailError('standardOccupancy', standardWrong, 'propertySheet.general.errors.standardOccupancy');
  const minimumError = detailError('minimumOccupancy', minimumWrong, 'propertySheet.general.errors.minimumOccupancy');
  const lateArrivalError = detailError('lateArrivalUntil', !lateArrivalValid, 'propertySheet.general.errors.lateArrival');
  const supplementError = detailError('lateArrivalSupplementId', false, 'propertySheet.general.errors.lateSupplement');
  const set = <K extends keyof GeneralForm>(key: K, value: GeneralForm[K]) => {
    if (key === 'checkInFrom' || key === 'checkInTo') setWindowRefused(false);
    setRefusedField(null);
    setForm((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    setSubmitted(true);
    setSaveError(null);
    setWindowRefused(false);
    setRefusedField(null);
    if ((cin && !isValidCin(cin)) || (shortCode && !SHORT_CODE_PATTERN.test(shortCode)) || !form.name.trim() || !(Number(form.maxGuests) >= 1) || !windowValid || !detailsValid) return;
    try {
      const propertyKeys: (keyof GeneralForm)[] = [
        'name', 'accommodationType', 'cinCode', 'maxGuests', 'checkInFrom', 'checkInTo', 'checkOutBy',
        ...(details ? ['regionalCode', 'standardOccupancy', 'minimumOccupancy', 'lateArrivalUntil', 'lateArrivalSupplementId'] as const : []),
      ];
      if (changedKeys.some((key) => propertyKeys.includes(key))) {
        await update.mutateAsync({
          id: property.id,
          data: {
            ...(form.name !== saved.name && { name: form.name.trim() }),
            ...(form.accommodationType !== saved.accommodationType && { accommodationType: form.accommodationType || null }),
            ...(form.cinCode !== saved.cinCode && { cinCode: cin }),
            ...(form.maxGuests !== saved.maxGuests && { maxGuests: Number(form.maxGuests) }),
            ...(form.checkInFrom !== saved.checkInFrom && { checkInFrom: form.checkInFrom }),
            ...(form.checkInTo !== saved.checkInTo && { checkInTo: form.checkInTo }),
            ...(form.checkOutBy !== saved.checkOutBy && { checkOutBy: form.checkOutBy }),
            ...(details && form.regionalCode !== saved.regionalCode && { regionalCode: regionalCode || null }),
            ...(details && form.standardOccupancy !== saved.standardOccupancy && { standardOccupancy }),
            ...(details && form.minimumOccupancy !== saved.minimumOccupancy && { minimumOccupancy }),
            ...(details && form.lateArrivalUntil !== saved.lateArrivalUntil && { lateArrivalUntil: form.lateArrivalUntil }),
            ...(details && form.lateArrivalSupplementId !== saved.lateArrivalSupplementId && { lateArrivalSupplementId: form.lateArrivalSupplementId || null }),
          },
        });
      }
      if (plannerIdentity && changedKeys.some((key) => key === 'shortCode' || key === 'plannerName' || key === 'groupId')) {
        await identity.mutateAsync({ shortCode: shortCode || null, plannerName: form.plannerName.trim() || null, groupId: form.groupId || null });
      }
      setSubmitted(false);
    } catch (error) {
      const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
      if (code === CHECK_IN_WINDOW_INVALID) {
        setWindowRefused(true);
        return;
      }
      if (code && DETAIL_ERRORS[code]) {
        setRefusedField({ field: DETAIL_ERRORS[code].field, message: t(DETAIL_ERRORS[code].key) });
        return;
      }
      setSaveError(code && SHORT_CODE_ERRORS[code] ? t(SHORT_CODE_ERRORS[code]) : getProblemMessage(error, t) ?? t('propertySheet.save.failed'));
    }
  };

  return (
    <div className="space-y-4" data-testid="sheet-general">
      <fieldset disabled={!canWrite} className="space-y-4">
        <Card title={t('propertySheet.general.identityTitle')}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t('propertySheet.general.name')} error={nameError}>
              <Input value={form.name} onChange={(event) => set('name', event.target.value)} required maxLength={120} />
            </Field>
            <Field label={t('propertySheet.general.type')}>
              <select
                className="min-h-11 w-full rounded-md border border-input bg-background px-3"
                value={form.accommodationType}
                onChange={(event) => set('accommodationType', event.target.value as AccommodationType | '')}
                data-testid="sheet-accommodation-type"
              >
                <option value="">{t('propertySheet.general.typeNone')}</option>
                {ACCOMMODATION_TYPES.map((type) => <option key={type} value={type}>{t(`propertyWizard.base.type.options.${type}`)}</option>)}
              </select>
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t('propertySheet.general.state')}</span>
              <span><StatusBadge kind="property" status={propertyStatus({ complianceStatus: property.complianceStatus, isPaused: property.isPaused })} /></span>
            </div>
            {plannerIdentity && (
              <>
                <Field label={t('propertySheet.shortCode')} hint={t('propertySheet.general.shortCodeHint')} error={shortCodeError}>
                  <Input
                    value={form.shortCode}
                    onChange={(event) => set('shortCode', event.target.value.toUpperCase())}
                    maxLength={4}
                    className="font-mono uppercase"
                    autoCapitalize="characters"
                    data-testid="sheet-short-code"
                  />
                </Field>
                <Field label={t('propertySheet.general.plannerName')} hint={t('propertySheet.general.plannerNameHint')} optional
                  counter={`${form.plannerName.length}/${PLANNER_NAME_MAX}`}>
                  <Input value={form.plannerName} maxLength={PLANNER_NAME_MAX} onChange={(event) => set('plannerName', event.target.value)} />
                </Field>
                <Field label={t('propertySheet.general.group')} optional hint={<>
                  {t('propertySheet.general.groupHint')}{' '}
                  <Link to={`${SETTINGS_ROOT}/properties`} className="font-medium text-primary-text underline">{t('propertySheet.general.manageGroups')}</Link>
                </>}>
                  <select className="min-h-11 w-full rounded-md border border-input bg-background px-3" value={form.groupId} onChange={(event) => set('groupId', event.target.value)}>
                    <option value="">{t('propertySheet.general.noGroup')}</option>
                    {(groups.data ?? []).map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                  </select>
                </Field>
              </>
            )}
          </div>
        </Card>

        {property.country === 'IT' && (
          <Card title={t('propertySheet.general.cinTitle')}>
            <Field
              label={t('propertySheet.general.cin')}
              error={cinError}
              hint={t('propertySheet.general.cinHint')}
              success={cin && isValidCin(cin) && !cinError ? (
                <span className="inline-flex items-center gap-1">
                  <Check aria-hidden="true" className="size-4" />
                  {t(property.cinIstatMismatch ? 'propertySheet.general.cinMismatch' : 'propertySheet.general.cinOk')}
                </span>
              ) : undefined}
            >
              <Input value={form.cinCode} onChange={(event) => set('cinCode', event.target.value)} className="font-mono uppercase" data-testid="sheet-cin" />
            </Field>
            {details && (
              <Field label={t('propertySheet.general.regionalCode')} optional hint={t('propertySheet.general.regionalCodeHint')} error={regionalCodeError} className="mt-4">
                <Input
                  value={form.regionalCode}
                  onChange={(event) => set('regionalCode', event.target.value)}
                  maxLength={80}
                  className="font-mono uppercase"
                  autoCapitalize="characters"
                  data-testid="sheet-regional-code"
                />
              </Field>
            )}
          </Card>
        )}

        <Card title={t('propertySheet.general.guestsTitle')}>
          {details ? (
            <div className="grid gap-4 sm:grid-cols-3" data-testid="sheet-occupancy">
              <Field label={t('propertySheet.general.standardOccupancy')} hint={t('propertySheet.general.standardOccupancyHint')} error={standardError}>
                <Input type="number" inputMode="numeric" min={1} max={100} value={form.standardOccupancy} onChange={(event) => set('standardOccupancy', event.target.value)} />
              </Field>
              <Field label={t('propertySheet.general.minimumOccupancy')} error={minimumError}>
                <Input type="number" inputMode="numeric" min={1} max={100} value={form.minimumOccupancy} onChange={(event) => set('minimumOccupancy', event.target.value)} />
              </Field>
              <Field label={t('propertySheet.general.maximumOccupancy')} error={guestsError}>
                <Input type="number" inputMode="numeric" min={1} max={100} value={form.maxGuests} onChange={(event) => set('maxGuests', event.target.value)} />
              </Field>
            </div>
          ) : (
            <Field label={t('propertySheet.general.maxGuests')} error={guestsError} className="max-w-48">
              <Input type="number" min={1} max={100} value={form.maxGuests} onChange={(event) => set('maxGuests', event.target.value)} />
            </Field>
          )}
        </Card>

        <Card title={t('propertySheet.general.timesTitle')}>
          <div className="grid gap-4 md:grid-cols-2">
            <InheritedTime
              label={t('propertySheet.general.checkInFrom')}
              value={form.checkInFrom}
              agency={times?.checkInFrom.source === 'Agency' ? times.checkInFrom.value : times ? null : undefined}
              onChange={(value) => set('checkInFrom', value)}
            />
            <div data-testid="sheet-check-in-to">
              <InheritedTime
                label={t('propertySheet.general.checkInTo')}
                value={form.checkInTo}
                agency={times?.checkInTo.source === 'Agency' ? times.checkInTo.value : times ? null : undefined}
                fallback="20:00"
                error={windowError}
                onChange={(value) => set('checkInTo', value)}
              />
            </div>
            {details && (
              <div data-testid="sheet-late-arrival">
                <InheritedTime
                  label={t('propertySheet.general.lateArrival')}
                  value={form.lateArrivalUntil}
                  agency={property.lateArrivalEffective?.source === 'Agency' ? minutesOf(property.lateArrivalEffective.value) : null}
                  agencyNote={t('propertySheet.general.agencyDefault')}
                  fallback="22:00"
                  error={lateArrivalError}
                  onChange={(value) => set('lateArrivalUntil', value)}
                />
              </div>
            )}
            <InheritedTime
              label={t('propertySheet.general.checkOutBy')}
              value={form.checkOutBy}
              agency={times?.checkOutBy.source === 'Agency' ? times.checkOutBy.value : times ? null : undefined}
              onChange={(value) => set('checkOutBy', value)}
            />
          </div>
          {details && (
            <LateArrivalSupplementField
              property={property}
              value={form.lateArrivalSupplementId}
              options={supplements.data}
              after={minutesOf(effectiveCheckInTo)}
              error={supplementError}
              onChange={(value) => set('lateArrivalSupplementId', value)}
            />
          )}
        </Card>

        <Card title={t('propertySheet.general.positionTitle')}>
          <dl className="grid gap-3 text-sm md:grid-cols-3">
            <div><dt className="text-muted-foreground">{t('propertySheet.general.address')}</dt><dd className="font-medium">{[property.address, property.postalCode, property.city].filter(Boolean).join(', ')}</dd></div>
            <div><dt className="text-muted-foreground">{t('propertySheet.general.comune')}</dt><dd className="font-medium">{property.comuneIstatCode ?? property.swissMunicipalityName ?? '—'}</dd></div>
            <div><dt className="text-muted-foreground">{t('propertySheet.general.timezone')}</dt><dd className="font-medium">{property.timezone}</dd></div>
          </dl>
          {canWrite && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" onClick={() => setAddressOpen(true)} data-testid="sheet-edit-address">
                <MapPin aria-hidden="true" />{t('propertySheet.general.editAddress')}
              </Button>
              <p className="text-sm text-muted-foreground">{t('propertySheet.general.editAddressHint')}</p>
            </div>
          )}
        </Card>
      </fieldset>

      {canWrite && (
        <SheetSaveBar
          changes={changes}
          saving={update.isPending || identity.isPending}
          onCancel={() => { setForm(saved); setSubmitted(false); setSaveError(null); setWindowRefused(false); setRefusedField(null); }}
          onSave={() => void save()}
          error={saveError}
        />
      )}
      {addressOpen && <AddressChangeDialog property={property} onClose={() => setAddressOpen(false)} />}
    </div>
  );
}

function useLateArrivalSupplements(propertyId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['host-extras', propertyId],
    queryFn: () => ApiClient.get<Extra[]>(`/properties/${encodeURIComponent(propertyId)}/guest-host-extras`),
    enabled,
  });
}

/**
 * The late arrival fee is one of the agency's supplements offered on this property: the sheet only picks it, the supplement itself is
 * configured in Settings › Ospiti › Supplementi.
 */
function LateArrivalSupplementField({ property, value, options, after, error, onChange }: {
  property: Property;
  value: string;
  options: Extra[] | undefined;
  after: string | null;
  error?: string;
  onChange: (value: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const offered = (options ?? []).filter((extra) => extra.published);
  const saved = property.lateArrivalSupplement;
  const priceOf = (price: number) => formatExtraPrice(i18n.language, price, property.currency);
  const chosen = offered.find((extra) => extra.id === value) ?? (saved?.id === value ? saved : undefined);
  const known = offered.some((extra) => extra.id === value);
  const configure = (
    <Link to={`${SETTINGS_ROOT}/guests/extras?propertyId=${encodeURIComponent(property.id)}`} className="font-medium text-primary-text underline" data-testid="sheet-late-supplement-configure">
      {t('propertySheet.general.configureSupplements')}
    </Link>
  );
  return (
    <div className="mt-4" data-testid="sheet-late-supplement">
      <Field
        label={t('propertySheet.general.lateSupplement')}
        optional
        error={error}
        hint={(
          <>
            {chosen
              ? t(after ? 'propertySheet.general.lateSupplementSummary' : 'propertySheet.general.lateSupplementSummaryNoTime', { price: priceOf(chosen.price), time: after })
              : options && offered.length === 0 ? t('propertySheet.general.noSupplements') : null}
            {' '}{configure}
          </>
        )}
      >
        <select className="min-h-11 w-full max-w-md rounded-md border border-input bg-background px-3" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{t('propertySheet.general.noSupplement')}</option>
          {saved && !known && saved.id === value && (
            <option value={saved.id}>{t('propertySheet.general.supplementOption', { name: saved.name, price: priceOf(saved.price) })}</option>
          )}
          {offered.map((extra) => (
            <option key={extra.id} value={extra.id}>{t('propertySheet.general.supplementOption', { name: extra.name, price: priceOf(extra.price) })}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 md:p-5">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/**
 * A time the property may take from the agency: `agency` is the value it inherits (`null` when there is none), `undefined` when the
 * API did not say where the value comes from. Clearing the property's own value goes back to the agency's.
 */
function InheritedTime({ label, value, agency, agencyNote, fallback = '15:00', error, onChange }: {
  label: string;
  value: string | null;
  agency: string | null | undefined;
  /** Said next to the inherited value, as «(predefinito dell'agenzia)». */
  agencyNote?: string;
  fallback?: string;
  error?: string;
  onChange: (value: string | null) => void;
}) {
  const { t } = useTranslation();
  const own = value !== null;
  if (!own && agency !== undefined) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm" data-testid={agencyNote ? 'inherited-time-value' : undefined}>
          {agency ?? '—'}
          {agency && agencyNote ? <span className="text-muted-foreground"> {agencyNote}</span> : null}
        </span>
        <span className="text-xs text-muted-foreground">
          {t('propertySheet.general.agencyValue')} ·{' '}
          <button type="button" className="min-h-11 font-semibold text-primary-text underline pointer-coarse:min-h-11" onClick={() => onChange(agency ?? fallback)}>
            {t('propertySheet.general.customize')}
          </button>
        </span>
      </div>
    );
  }
  return (
    <Field label={label} error={error} hint={agency !== undefined ? (
      <span>
        <StatusPill tone="info" icon={Check} className="me-1">{t('propertySheet.general.customized')}</StatusPill>
        <button type="button" className="font-semibold text-primary-text underline" onClick={() => onChange(null)}>{t('propertySheet.general.backToAgency')}</button>
      </span>
    ) : undefined}>
      <Input type="time" value={value?.slice(0, 5) ?? ''} onChange={(event) => onChange(event.target.value || null)} className="max-w-40" />
    </Field>
  );
}

/** «Modifica indirizzo» says what moves with the address before anything is saved: the comune, the tourist tax and the check of the CIN. */
function AddressChangeDialog({ property, onClose }: { property: Property; onClose: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateProperty();
  const [address, setAddress] = useState(property.address);
  const [postalCode, setPostalCode] = useState(property.postalCode);
  const [city, setCity] = useState(property.city);
  const [reviewing, setReviewing] = useState(false);
  const cityChanged = city.trim().toLowerCase() !== property.city.trim().toLowerCase();
  const changed = address !== property.address || postalCode !== property.postalCode || cityChanged;
  const consequences = [
    ...(cityChanged ? [t('propertySheet.address.comuneCleared'), t('propertySheet.address.touristTax')] : []),
    ...(cityChanged && property.cinCode ? [t('propertySheet.address.cinCheck')] : []),
    ...(!cityChanged && changed ? [t('propertySheet.address.sameComune')] : []),
  ];
  const confirm = () => {
    update.mutate({ id: property.id, data: { address: address.trim(), postalCode: postalCode.trim(), city: city.trim(), ...(cityChanged && { comuneIstatCode: null }) } }, { onSuccess: onClose });
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('propertySheet.address.title')}</DialogTitle>
          <DialogDescription>{t('propertySheet.general.editAddressHint')}</DialogDescription>
        </DialogHeader>
        {!reviewing ? (
          <div className="grid gap-3">
            <Field label={t('propertySheet.general.address')}><Input value={address} onChange={(event) => setAddress(event.target.value)} /></Field>
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
              <Field label={t('propertySheet.address.postalCode')}><Input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} /></Field>
              <Field label={t('propertySheet.address.city')}><Input value={city} onChange={(event) => setCity(event.target.value)} /></Field>
            </div>
          </div>
        ) : (
          <div className="space-y-2" data-testid="address-consequences">
            <p className="text-sm font-semibold">{t('propertySheet.address.whatChanges')}</p>
            <ul className="space-y-1.5 text-sm">
              {consequences.map((item) => (
                <li key={item} className="flex gap-2"><AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />{item}</li>
              ))}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={reviewing ? () => setReviewing(false) : onClose}>{t(reviewing ? 'propertySheet.address.back' : 'common.cancel')}</Button>
          {reviewing ? (
            <Button type="button" onClick={confirm} disabled={update.isPending}>{t('propertySheet.address.confirm')}</Button>
          ) : (
            <Button type="button" onClick={() => setReviewing(true)} disabled={!changed || !address.trim() || !city.trim()}>{t('propertySheet.address.review')}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
