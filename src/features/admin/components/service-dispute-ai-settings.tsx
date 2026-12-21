import { useId, useState } from 'react';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import type { ServiceDisputeAiSettings } from '@/api/admin-service-disputes.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { centsToInput, parseEuros } from '@/features/supplier/services/lib/service-money';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useSaveServiceDisputeAiSettings, useServiceDisputeAiSettings } from '@/queries/use-admin-service-disputes';

export function ServiceDisputeAiSettingsPanel() {
  const { t } = useTranslation();
  const settings = useServiceDisputeAiSettings(true);
  const titleId = useId();

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <section aria-labelledby={titleId} className="space-y-4" data-testid="service-dispute-ai-settings">
          <h2 id={titleId} className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles aria-hidden="true" className="size-5 shrink-0 text-[color:var(--color-info-foreground,#1f4fa8)]" />
            {t('admin.serviceDisputes.ai.settings.title')}
          </h2>
          {settings.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : settings.isError || !settings.data ? (
            <div className="space-y-2">
              <p role="alert" className="text-destructive">
                {t('admin.serviceDisputes.ai.settings.loadError')}
              </p>
              <Button variant="outline" size="sm" onClick={() => void settings.refetch()}>
                {t('admin.serviceDisputes.retry')}
              </Button>
            </div>
          ) : (
            <SettingsForm settings={settings.data} />
          )}
        </section>
      </CardContent>
    </Card>
  );
}

function SettingsForm({ settings }: { settings: ServiceDisputeAiSettings }) {
  const { t, i18n } = useTranslation();
  const save = useSaveServiceDisputeAiSettings();
  const autoId = useId();
  const thresholdId = useId();
  const thresholdHintId = useId();
  const maxId = useId();
  const maxHintId = useId();
  const separator = i18n.language.startsWith('en') ? '.' : ',';
  const [autoDecide, setAutoDecide] = useState(settings.autoDecide);
  const [threshold, setThreshold] = useState(String(settings.confidenceThresholdPercent));
  const [max, setMax] = useState(centsToInput(settings.maxAutoRefundCents, separator));
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);

  const thresholdValue = /^\d{1,3}$/.test(threshold.trim()) ? Number(threshold.trim()) : null;
  const thresholdProblem = thresholdValue === null || thresholdValue < settings.minThresholdPercent || thresholdValue > settings.maxThresholdPercent;
  const parsedMax = parseEuros(max);
  const maxProblem = max.trim() !== '' && (parsedMax.cents === null || parsedMax.cents < 1);
  const serverCode = isAxiosError(save.error) ? getProblemCode(save.error.response?.data) : undefined;
  const serverProblem = save.error ? (serverCode === 'service_dispute_ai_settings_invalid' ? t('admin.serviceDisputes.ai.settings.invalid') : (getProblemMessage(save.error, t) ?? t('admin.serviceDisputes.ai.settings.saveError'))) : null;
  const range = { min: settings.minThresholdPercent, max: settings.maxThresholdPercent };

  const submit = () => {
    setTried(true);
    setSaved(false);
    if (thresholdProblem || maxProblem || thresholdValue === null) return;
    save.mutate(
      { autoDecide, confidenceThresholdPercent: thresholdValue, maxAutoRefundCents: max.trim() === '' ? null : parsedMax.cents },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <form
      className="space-y-4 text-sm"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-2">
          <p>{t('admin.serviceDisputes.ai.settings.explain')}</p>
          <p>{t('admin.serviceDisputes.ai.settings.review', { count: settings.reviewHours })}</p>
          <p className="font-medium">{t('admin.serviceDisputes.ai.settings.transparency')}</p>
          {settings.providerConfigured ? null : (
            <Alert variant="warning" data-testid="service-dispute-ai-provider-missing">
              {t('admin.serviceDisputes.ai.settings.providerMissing')}
            </Alert>
          )}
        </div>
        <div className="space-y-4 rounded-xl border border-border p-4">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <label htmlFor={autoId} className="font-medium">
              {t('admin.serviceDisputes.ai.settings.autoDecide')}
            </label>
            <Switch id={autoId} checked={autoDecide} onCheckedChange={setAutoDecide} data-testid="service-dispute-ai-auto" />
          </div>
          <div className="space-y-1">
            <label htmlFor={thresholdId} className="font-medium">
              {t('admin.serviceDisputes.ai.settings.threshold')}
            </label>
            <div className="flex items-center gap-2">
              <Input
                id={thresholdId}
                inputMode="numeric"
                className="max-w-24"
                value={threshold}
                aria-describedby={thresholdHintId}
                aria-invalid={tried && thresholdProblem ? true : undefined}
                onChange={(event) => setThreshold(event.target.value)}
                data-testid="service-dispute-ai-threshold"
              />
              <span aria-hidden="true">%</span>
            </div>
            <p id={thresholdHintId} className="text-xs text-muted-foreground">
              {t('admin.serviceDisputes.ai.settings.thresholdHint', range)}
            </p>
            {tried && thresholdProblem ? (
              <p role="alert" className="text-destructive">
                {t('admin.serviceDisputes.ai.settings.thresholdProblem', range)}
              </p>
            ) : null}
          </div>
          <div className="space-y-1">
            <label htmlFor={maxId} className="font-medium">
              {t('admin.serviceDisputes.ai.settings.maxRefund')}
            </label>
            <div className="flex items-center gap-2">
              <Input
                id={maxId}
                inputMode="decimal"
                className="max-w-32"
                value={max}
                aria-describedby={maxHintId}
                aria-invalid={tried && maxProblem ? true : undefined}
                onChange={(event) => setMax(event.target.value)}
                data-testid="service-dispute-ai-max"
              />
              <span aria-hidden="true">€</span>
            </div>
            <p id={maxHintId} className="text-xs text-muted-foreground">
              {t('admin.serviceDisputes.ai.settings.maxRefundHint')}
            </p>
            {tried && maxProblem ? (
              <p role="alert" className="text-destructive">
                {t('admin.serviceDisputes.ai.settings.maxRefundProblem')}
              </p>
            ) : null}
          </div>
          <p className="text-muted-foreground">{t('admin.serviceDisputes.ai.settings.never')}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={save.isPending} disabled={save.isPending} data-testid="service-dispute-ai-save">
              {t('admin.serviceDisputes.ai.settings.save')}
            </Button>
            <span aria-live="polite" className="text-muted-foreground" data-testid="service-dispute-ai-saved">
              {saved && !save.isPending ? t('admin.serviceDisputes.ai.settings.savedAt', { when: formatRomeDateTime(new Date().toISOString(), i18n.language, { hour: '2-digit', minute: '2-digit' }) }) : settings.updatedAt ? t('admin.serviceDisputes.ai.settings.updatedAt', { when: formatRomeDateTime(settings.updatedAt, i18n.language) }) : null}
            </span>
          </div>
          {serverProblem ? (
            <p role="alert" className="text-destructive" data-testid="service-dispute-ai-error">
              {serverProblem}
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
