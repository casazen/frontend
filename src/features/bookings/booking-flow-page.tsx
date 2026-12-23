import { useState } from 'react';
import { Lock, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { SheetSaveBar } from '@/features/settings-center/property-sheet/sheet-save-bar';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import type { BookingFlowMode, BookingFlowSettings, PropertyReadyTrigger } from '@/types/booking-flow.types';
import { useBookingFlowSettings, useUpdateBookingFlowSettings } from './use-booking-flow-settings';

type SwitchableStep = 'checkInLink' | 'arrival' | 'departure' | 'propertyReady';

const MODE_OF: Record<SwitchableStep, keyof Pick<BookingFlowSettings, 'checkInLinkMode' | 'arrivalMode' | 'departureMode' | 'propertyReadyMode'>> = {
  checkInLink: 'checkInLinkMode',
  arrival: 'arrivalMode',
  departure: 'departureMode',
  propertyReady: 'propertyReadyMode',
};

/**
 * Every step of a booking, in the order a stay goes through them: the ones CasaZen can do by itself carry a choice (and the parameter the step needs), the others say who
 * does them and why. The legal steps (the guest data, Alloggiati Web) are never CasaZen's to do in the host's place.
 */
const STEPS: readonly { key: string; switchable?: SwitchableStep }[] = [
  { key: 'confirmation' },
  { key: 'checkInLink', switchable: 'checkInLink' },
  { key: 'guestData' },
  { key: 'arrival', switchable: 'arrival' },
  { key: 'alloggiati' },
  { key: 'departure', switchable: 'departure' },
  { key: 'cleaning' },
  { key: 'propertyReady', switchable: 'propertyReady' },
];

type Form = Omit<BookingFlowSettings, 'maxCheckInLinkDaysBefore' | 'isDefault'>;

function formOf(settings: BookingFlowSettings): Form {
  return {
    checkInLinkMode: settings.checkInLinkMode,
    checkInLinkDaysBefore: settings.checkInLinkDaysBefore,
    arrivalMode: settings.arrivalMode,
    departureMode: settings.departureMode,
    propertyReadyMode: settings.propertyReadyMode,
    propertyReadyTrigger: settings.propertyReadyTrigger,
  };
}

const FIELDS_OF: Partial<Record<string, readonly (keyof Form)[]>> = {
  checkInLink: ['checkInLinkMode', 'checkInLinkDaysBefore'],
  arrival: ['arrivalMode'],
  departure: ['departureMode'],
  propertyReady: ['propertyReadyMode', 'propertyReadyTrigger'],
};

export function BookingFlowPage() {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const canEdit = isOrgBillingAdmin(contexts);
  const settings = useBookingFlowSettings();

  return (
    <div className="space-y-4">
      <PageHeader title={t('bookingFlow.title')} description={t('bookingFlow.intro')} crumbs="auto" />
      {settings.isLoading ? (
        <div className="max-w-3xl space-y-3" data-testid="booking-flow-loading">
          <SkeletonLine />
          <SkeletonLine />
          <SkeletonLine />
        </div>
      ) : settings.data ? (
        <BookingFlowForm key={JSON.stringify(settings.data)} settings={settings.data} canEdit={canEdit} />
      ) : (
        <Alert variant="warning" data-testid="booking-flow-error">
          {t('bookingFlow.loadFailed')}
        </Alert>
      )}
    </div>
  );
}

function BookingFlowForm({ settings, canEdit }: { settings: BookingFlowSettings; canEdit: boolean }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const update = useUpdateBookingFlowSettings();
  const [form, setForm] = useState<Form>(() => formOf(settings));
  const edit = (patch: Partial<Form>) => setForm((current) => ({ ...current, ...patch }));
  const disabled = !canEdit || update.isPending;
  const max = settings.maxCheckInLinkDaysBefore;
  const daysInvalid = !Number.isInteger(form.checkInLinkDaysBefore) || form.checkInLinkDaysBefore < 0 || form.checkInLinkDaysBefore > max;

  const save = () => {
    if (!canEdit || daysInvalid) return;
    update.mutate(form);
  };

  const automatic = (step: SwitchableStep) => form[MODE_OF[step]] === 'Automatic';
  const explanation = (step: SwitchableStep) => {
    if (!automatic(step)) return t(`bookingFlow.steps.${step}.manual`);
    if (flags.bookingFlowAgreedTimes && (step === 'arrival' || step === 'departure')) {
      return t(`bookingFlow.steps.${step}.agreed`);
    }
    return t(`bookingFlow.steps.${step}.automatic`);
  };
  const setMode = (step: SwitchableStep, mode: BookingFlowMode) => edit({ [MODE_OF[step]]: mode });

  const parameterOf = (step: SwitchableStep) => {
    if (step === 'checkInLink' && automatic('checkInLink')) {
      return (
        <Field
          label={t('bookingFlow.steps.checkInLink.days.label')}
          hint={t('bookingFlow.steps.checkInLink.days.hint', { max })}
          error={daysInvalid ? t('bookingFlow.errors.days', { max }) : undefined}
          className="max-w-xs"
        >
          <Input
            data-testid="booking-flow-days"
            type="number"
            inputMode="numeric"
            min={0}
            max={max}
            step={1}
            value={Number.isNaN(form.checkInLinkDaysBefore) ? '' : form.checkInLinkDaysBefore}
            disabled={disabled}
            onChange={(event) => edit({ checkInLinkDaysBefore: event.target.value === '' ? Number.NaN : Number(event.target.value) })}
          />
        </Field>
      );
    }
    if (step === 'propertyReady' && automatic('propertyReady')) {
      return (
        <Field label={t('bookingFlow.steps.propertyReady.trigger.label')} hint={t(`bookingFlow.steps.propertyReady.trigger.hint.${form.propertyReadyTrigger}`)} className="max-w-sm">
          <Select
            data-testid="booking-flow-trigger"
            value={form.propertyReadyTrigger}
            disabled={disabled}
            onChange={(event) => edit({ propertyReadyTrigger: event.target.value as PropertyReadyTrigger })}
          >
            <option value="CleaningDone">{t('bookingFlow.steps.propertyReady.trigger.CleaningDone')}</option>
            <option value="CheckOut">{t('bookingFlow.steps.propertyReady.trigger.CheckOut')}</option>
          </Select>
        </Field>
      );
    }
    return null;
  };

  const saved = formOf(settings);
  const changes = STEPS.filter(({ key }) =>
    (FIELDS_OF[key] ?? []).some((field) => form[field] !== saved[field]),
  ).map(({ key }) => t(`bookingFlow.steps.${key}.title`));

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(); }} data-testid="booking-flow-form">
      <SettingsCard title={t('bookingFlow.stepsTitle')} bodyClassName="py-0 sm:py-0">
        <ol className="divide-y">
          {STEPS.map(({ key, switchable }, index) => (
            <li key={key} id={`flow-${key}`} tabIndex={-1} className="flex scroll-mt-20 gap-3 py-4" data-testid={`booking-flow-step-${key}`}>
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ink-700)] text-xs font-semibold tabular-nums text-white">{index + 1}</span>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold">{t(`bookingFlow.steps.${key}.title`)}</h3>
                  {!switchable && (
                    <Badge variant="outline" className="gap-1">
                      <Lock aria-hidden="true" className="size-3" />
                      {t(key === 'cleaning' ? 'bookingFlow.steps.cleaning.who' : 'bookingFlow.fixed')}
                    </Badge>
                  )}
                  {key === 'alloggiati' && <Badge variant="warning">{t('bookingFlow.steps.alloggiati.who')}</Badge>}
                </div>
                {switchable && (
                  <div className="flex flex-wrap items-start gap-3">
                    <Segmented<BookingFlowMode>
                      label={t(`bookingFlow.steps.${key}.title`)}
                      testId={`booking-flow-mode-${key}`}
                      value={form[MODE_OF[switchable]]}
                      onValueChange={(mode) => setMode(switchable, mode)}
                      options={(['Automatic', 'Manual'] as const).map((mode) => ({
                        value: mode,
                        label: t(`bookingFlow.mode.${mode}`),
                        disabled,
                        testId: `booking-flow-${key}-${mode}`,
                      }))}
                    />
                    {parameterOf(switchable)}
                  </div>
                )}
                <p className="break-words text-sm text-muted-foreground">
                  {switchable ? explanation(switchable) : t(`bookingFlow.steps.${key}.fixed`)}
                </p>
                {switchable === 'arrival' && automatic(switchable) && (
                  <p className="text-sm text-muted-foreground">{t('bookingFlow.noShowHelp')}</p>
                )}
                {key === 'arrival' && flags.scheduledArrivalAccess && (
                  <p className="text-sm text-muted-foreground">{t('bookingFlow.scheduledCode')}</p>
                )}
                {key === 'cleaning' && (
                  <Link to={`${SETTINGS_ROOT}/operations/cleaning`} className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline">
                    <Settings aria-hidden="true" className="size-4" />
                    {t('bookingFlow.setCleaning')}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </SettingsCard>

      {canEdit ? (
        <SheetSaveBar
          changes={changes}
          saving={update.isPending}
          onCancel={() => { update.reset(); setForm(saved); }}
          onSave={save}
          saveLabel={t('bookingFlow.save')}
          saveBlocked={daysInvalid}
          error={update.isError ? getProblemMessage(update.error, t) ?? t('bookingFlow.saveFailed') : null}
        />
      ) : (
        <p className="flex items-center gap-2 rounded-lg border bg-muted/60 px-4 py-3 text-sm" data-testid="booking-flow-read-only">
          <Lock aria-hidden="true" className="size-4 shrink-0" />
          {t('bookingFlow.readOnly')}
        </p>
      )}
    </form>
  );
}
