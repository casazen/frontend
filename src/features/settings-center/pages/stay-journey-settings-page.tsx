import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { getProblemCode } from '@/lib/api-errors';
import { useSaveStayJourneySettings, useStayJourneySettings } from '@/queries/use-stay-journey';
import type { StayGuestReminders, StayJourneySettings, StayStepKey } from '@/types/stay-journey.types';

const REMINDERS: (keyof StayGuestReminders)[] = ['sevenDaysBefore', 'twoDaysBefore', 'arrivalDayAt10'];

/** Impostazioni › Ospiti e soggiorno › Percorso del soggiorno: steps of the agency, «arrivo bloccato» threshold and guest reminders. */
export function StayJourneySettingsPage() {
  const { t } = useTranslation();
  const settings = useStayJourneySettings();
  if (settings.isLoading) return <Skeleton className="h-64 w-full" />;
  if (settings.isError || !settings.data) return <ErrorState title={t('stayJourney.settings.loadError')} error={settings.error} onRetry={() => void settings.refetch()} />;
  return <StayJourneyForm key={settings.data.updatedAt ?? 'new'} settings={settings.data} />;
}

function StayJourneyForm({ settings }: { settings: StayJourneySettings }) {
  const { t } = useTranslation();
  const save = useSaveStayJourneySettings();
  const [threshold, setThreshold] = useState(String(settings.blockedThresholdHours));
  const [disabled, setDisabled] = useState<StayStepKey[]>(settings.steps.filter((step) => !step.enabled).map((step) => step.key));
  const [reminders, setReminders] = useState(settings.guestReminders);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({ blockedThresholdHours: Number(threshold), disabledSteps: disabled, guestReminders: reminders });
      toast.success(t('stayJourney.settings.saved'));
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      setError(t(code === 'stay_journey_step_required' ? 'stayJourney.settings.errors.required' : code === 'stay_journey_threshold_invalid' ? 'stayJourney.settings.errors.threshold' : 'stayJourney.settings.errors.generic'));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6" data-testid="stay-journey-settings">
      <div>
        <h1 className="font-display text-xl font-semibold">{t('stayJourney.settings.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('stayJourney.settings.description')}</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-base font-semibold">{t('stayJourney.settings.stepsTitle')}</legend>
        <p className="text-sm text-muted-foreground">{t('stayJourney.settings.stepsHelp')}</p>
        <ul className="divide-y rounded-lg border">
          {settings.steps.filter((step) => step.available).map((step) => {
            const id = `journey-step-${step.key}`;
            return (
              <li key={step.key} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
                <label htmlFor={id} className="text-sm">
                  <span className="font-medium">{t(`stayJourney.steps.${step.key}`)}</span>
                  {!step.optional && <span className="block text-xs text-muted-foreground">{t('stayJourney.settings.required')}</span>}
                </label>
                <Switch
                  id={id}
                  checked={!disabled.includes(step.key)}
                  disabled={!step.optional}
                  onCheckedChange={(on) => setDisabled((current) => (on ? current.filter((key) => key !== step.key) : [...current, step.key]))}
                />
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div className="space-y-2">
        <h2 className="text-base font-semibold">{t('stayJourney.settings.thresholdTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('stayJourney.settings.thresholdHelp')}</p>
        <Segmented
          label={t('stayJourney.settings.thresholdTitle')}
          value={threshold}
          onValueChange={setThreshold}
          options={settings.allowedThresholds.map((hours) => ({ value: String(hours), label: t('stayJourney.settings.hours', { count: hours }) }))}
          testId="journey-threshold"
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-base font-semibold">{t('stayJourney.settings.remindersTitle')}</legend>
        <p className="text-sm text-muted-foreground" data-testid="journey-reminders-help">{t('stayJourney.settings.remindersHelp')}</p>
        <ul className="divide-y rounded-lg border">
          {REMINDERS.map((key) => {
            const id = `journey-reminder-${key}`;
            return (
              <li key={key} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
                <label htmlFor={id} className="text-sm">{t(`stayJourney.settings.reminders.${key}`)}</label>
                <Switch id={id} checked={reminders[key]} onCheckedChange={(on) => setReminders((current) => ({ ...current, [key]: on }))} />
              </li>
            );
          })}
        </ul>
      </fieldset>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={save.isPending}>{t('stayJourney.settings.save')}</Button>
    </form>
  );
}
