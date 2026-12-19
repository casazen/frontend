import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { getProblemCode } from '@/lib/api-errors';
import { formatDate } from '@/lib/utils';
import { useSaveStayJourneySettings, useStayJourneySettings } from '@/queries/use-stay-journey';
import type { StayGuestReminders, StayJourneySettings, StayStepKey } from '@/types/stay-journey.types';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

const REMINDERS: (keyof StayGuestReminders)[] = ['sevenDaysBefore', 'twoDaysBefore', 'arrivalDayAt10'];
const RECOMMENDED_THRESHOLD = 48;

/** Impostazioni › Ospiti e soggiorno › Percorso del soggiorno: steps of the agency, «arrivo bloccato» threshold and guest reminders. */
export function StayJourneySettingsPage() {
  const { t } = useTranslation();
  const settings = useStayJourneySettings();
  if (settings.isLoading) return <Skeleton className="h-64 w-full" />;
  if (settings.isError || !settings.data) return <ErrorState title={t('stayJourney.settings.loadError')} error={settings.error} onRetry={() => void settings.refetch()} />;
  return <StayJourneyForm key={settings.data.updatedAt ?? 'new'} settings={settings.data} />;
}

const disabledOf = (settings: StayJourneySettings) => settings.steps.filter((step) => !step.enabled).map((step) => step.key);

function StayJourneyForm({ settings }: { settings: StayJourneySettings }) {
  const { t } = useTranslation();
  const save = useSaveStayJourneySettings();
  const [threshold, setThreshold] = useState(settings.blockedThresholdHours);
  const [disabled, setDisabled] = useState<StayStepKey[]>(() => disabledOf(settings));
  const [reminders, setReminders] = useState(settings.guestReminders);
  const [error, setError] = useState<string | null>(null);

  const changes = [
    ...(threshold !== settings.blockedThresholdHours ? [t('stayJourney.settings.thresholdTitle')] : []),
    ...([...disabled].sort().join() !== disabledOf(settings).sort().join() ? [t('stayJourney.settings.stepsTitle')] : []),
    ...(REMINDERS.some((key) => reminders[key] !== settings.guestReminders[key]) ? [t('stayJourney.settings.remindersTitle')] : []),
  ];

  const reset = () => {
    setThreshold(settings.blockedThresholdHours);
    setDisabled(disabledOf(settings));
    setReminders(settings.guestReminders);
    setError(null);
  };

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({ blockedThresholdHours: threshold, disabledSteps: disabled, guestReminders: reminders });
      toast.success(t('stayJourney.settings.saved'));
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      setError(t(code === 'stay_journey_step_required' ? 'stayJourney.settings.errors.required' : code === 'stay_journey_threshold_invalid' ? 'stayJourney.settings.errors.threshold' : 'stayJourney.settings.errors.generic'));
    }
  };

  return (
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }} className="space-y-6" data-testid="stay-journey-settings">
      <div>
        <h1 className="font-display text-xl font-semibold">{t('stayJourney.settings.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('stayJourney.settings.description')}</p>
      </div>

      <section className="space-y-2" aria-labelledby="journey-steps-title">
        <h2 id="journey-steps-title" className="text-base font-semibold">{t('stayJourney.settings.stepsTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('stayJourney.settings.stepsHelp')}</p>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[40rem] text-sm" data-testid="journey-steps">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">{t('stayJourney.settings.table.step')}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{t('stayJourney.settings.table.when')}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{t('stayJourney.settings.table.actor')}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{t('stayJourney.settings.table.dependsOn')}</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">{t('stayJourney.settings.table.active')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {settings.steps.filter((step) => step.available).map((step) => {
                const id = `journey-step-${step.key}`;
                return (
                  <tr key={step.key}>
                    <th scope="row" className="px-3 py-2 text-left font-medium">
                      <label htmlFor={id}>{t(`stayJourney.steps.${step.key}`)}</label>
                      {step.key === 'alloggiati' && <span className="block text-xs font-normal text-muted-foreground">{t('stayJourney.settings.table.ticino')}</span>}
                      {!step.optional && <span className="block text-xs font-normal text-muted-foreground">{t('stayJourney.settings.required')}</span>}
                    </th>
                    <td className="px-3 py-2">{t(`stayJourney.settings.table.whenOf.${step.key}`, { count: threshold })}</td>
                    <td className="px-3 py-2">{t(`stayJourney.settings.table.actorOf.${step.key}`)}</td>
                    <td className="px-3 py-2 text-muted-foreground">{t(`stayJourney.settings.table.dependsOnOf.${step.key}`)}</td>
                    <td className="px-3 py-2 text-right">
                      <Switch
                        id={id}
                        checked={!disabled.includes(step.key)}
                        disabled={!step.optional}
                        onCheckedChange={(on) => setDisabled((current) => (on ? current.filter((key) => key !== step.key) : [...current, step.key]))}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <fieldset className="space-y-2">
        <legend className="text-base font-semibold">{t('stayJourney.settings.thresholdTitle')}</legend>
        <p className="text-sm text-muted-foreground">{t('stayJourney.settings.thresholdLead')}</p>
        <div className="space-y-1" data-testid="journey-threshold">
          {settings.allowedThresholds.map((hours) => (
            <label key={hours} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-muted">
              <input type="radio" name="journey-threshold" value={hours} checked={threshold === hours} onChange={() => setThreshold(hours)} className="size-4 accent-primary" />
              {t(hours === RECOMMENDED_THRESHOLD ? 'stayJourney.settings.thresholdRecommended' : 'stayJourney.settings.thresholdOption', { count: hours })}
            </label>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t('stayJourney.settings.thresholdHelp')}</p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-base font-semibold">{t('stayJourney.settings.remindersTitle')}</legend>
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
        <p className="text-sm text-muted-foreground" data-testid="journey-reminders-help">{t('stayJourney.settings.remindersHelp')}</p>
        <p className="text-sm text-muted-foreground" data-testid="journey-reminders-links">
          <Trans
            i18nKey="stayJourney.settings.remindersLinks"
            components={{
              templates: <Link to={`${SETTINGS_ROOT}/operations/routines`} className="font-medium text-primary-text underline-offset-4 hover:underline" />,
              notifications: <Link to={`${SETTINGS_ROOT}/me/notifications`} className="font-medium text-primary-text underline-offset-4 hover:underline" />,
            }}
          />
        </p>
      </fieldset>

      <SheetSaveBar
        changes={changes}
        saving={save.isPending}
        onCancel={reset}
        onSave={() => void submit()}
        error={error}
        lastChange={settings.updatedAt ? t('stayJourney.settings.lastChange', { date: formatDate(settings.updatedAt) }) : null}
      />
    </form>
  );
}
