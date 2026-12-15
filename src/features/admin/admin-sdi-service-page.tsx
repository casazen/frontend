import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Euro, FlaskConical, PlugZap, Save, Store } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { WorkspaceSdiApi, type WorkspaceSdiSettings, type WorkspaceSdiResult } from '@/api/workspace-sdi.api';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { ServiceIssuers } from './components/service-issuers';

const settingsKey = ['admin', 'workspace-sdi', 'settings'] as const;
const metrics = ['activeIssuers', 'used', 'estimatedRevenue', 'estimatedCost', 'estimatedMargin'] as const;
const supplierTiers = [
  { title: 'business', price: 'supplierBusinessPrice', quota: 'supplierBusinessDocuments', priceId: 'supplierBusinessPriceId' },
  { title: 'pro', price: 'supplierProPrice', quota: 'supplierProDocuments', priceId: 'supplierProPriceId' },
] as const;
const hostAndTopUpIds = ['monthlyPriceId', 'topUpPriceId'] as const;
const priceIds = [...hostAndTopUpIds, ...supplierTiers.map(tier => tier.priceId)] as const;
const amounts = ['monthlyPrice', 'monthlyDocuments', 'topUpPrice', 'topUpDocuments', 'operationCost', 'annualCost'] as const;
type Amount = typeof amounts[number] | typeof supplierTiers[number]['price' | 'quota'];
const decimal = (input: string) => Number(input.replace(',', '.'));

function validAmount(key: Amount, value: string, values: ReturnType<typeof initialValues>) {
  if (key === 'supplierProDocuments' && decimal(value) <= decimal(values.supplierBusinessDocuments)) return 'admin.sdiService.proQuota';
  if (key === 'supplierProPrice' && decimal(value) <= decimal(values.supplierBusinessPrice)) return 'admin.sdiService.proPrice';
  if (key.endsWith('Documents')) return /^[1-9]\d{0,5}$/.test(value) && decimal(value) <= 100000 || 'admin.sdiService.invalidDocuments';
  const valid = key === 'operationCost' ? /^\d{1,7}([.,]\d{1,4})?$/.test(value) : /^\d{1,7}([.,]\d{1,2})?$/.test(value);
  return valid && decimal(value) <= 100000 && (key.endsWith('Cost') || decimal(value) > 0) || 'admin.sdiService.invalidAmount';
}

function initialValues(settings: WorkspaceSdiSettings, locale: string) {
  const price = (amount: number, precision = 2) => Number.isFinite(amount) ? amount.toLocaleString(locale, {
    minimumFractionDigits: 2, maximumFractionDigits: precision, useGrouping: false,
  }) : '';
  return {
    version: settings.version, token: '', clearToken: false,
    preservationExternal: settings.preservationExternal, enabled: settings.enabled,
    monthlyPrice: price(settings.monthlyPrice), monthlyDocuments: String(settings.monthlyDocuments),
    supplierBusinessPrice: price(settings.supplierBusinessPrice), supplierBusinessDocuments: String(settings.supplierBusinessDocuments ?? ''),
    supplierProPrice: price(settings.supplierProPrice), supplierProDocuments: String(settings.supplierProDocuments ?? ''),
    supplierBusinessPriceId: settings.supplierBusinessPriceId ?? '', supplierProPriceId: settings.supplierProPriceId ?? '',
    topUpPrice: price(settings.topUpPrice), topUpDocuments: String(settings.topUpDocuments),
    operationCost: price(settings.operationCost, 4), annualCost: price(settings.annualCost),
    monthlyPriceId: settings.monthlyPriceId ?? '', topUpPriceId: settings.topUpPriceId ?? '',
  };
}

function ServiceOverview({ settings }: { settings: WorkspaceSdiSettings }) {
  const { t, i18n } = useTranslation();
  const money = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{t('admin.sdiService.overview')}</h2>
      <dl className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-4 lg:grid-cols-5">
        {metrics.map(key => (
          <div key={key} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{t(`admin.sdiService.${key}`)}</dt>
            <dd className="break-words text-xl font-semibold tabular-nums">
              {key.startsWith('estimated') ? money.format(settings[key]) : settings[key]}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">{t('admin.sdiService.estimates')}</p>
    </section>
  );
}

function ServiceForm({ settings, refresh }: { settings: WorkspaceSdiSettings; refresh: () => Promise<WorkspaceSdiSettings> }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('it') ? 'it-IT' : 'en-GB';
  const client = useQueryClient();
  const { flags } = useFeatureFlags();
  const serviceOn = flags.fiscalDocumentIssuance && flags.sdiChannelChoice;
  const form = useForm({ defaultValues: initialValues(settings, locale) });
  const { register, control, formState: { errors, isDirty, isSubmitting } } = form;
  const [token, clearToken, preservation, enabled] = useWatch({ control, name: ['token', 'clearToken', 'preservationExternal', 'enabled'] });
  const [notice, setNotice] = useState<'saved' | 'conflict' | 'saveError' | 'reloadError' | null>(null);
  const [running, setRunning] = useState<'check' | 'reload' | null>(null);
  const [result, setResult] = useState<WorkspaceSdiResult | null>(null);
  const needsReload = notice === 'conflict' || notice === 'reloadError';
  const busy = !!running || isSubmitting;
  const tokenChanged = !!token || clearToken;
  const canCheck = settings.hasToken && !isDirty;
  const canEnable = serviceOn && !tokenChanged && settings.checked && settings.hasToken && settings.platformIssuerReady && (settings.sandbox || preservation);

  async function check(action: 'check' | 'reload') {
    if (busy) return;
    setRunning(action);
    setResult(null);
    setNotice(null);
    try {
      if (action === 'check') setResult(await WorkspaceSdiApi.check());
      form.reset(initialValues(await refresh(), locale));
    } catch {
      setNotice('reloadError');
    } finally {
      setRunning(null);
    }
  }

  const save = form.handleSubmit(async values => {
    if (busy || needsReload || !isDirty) return;
    setResult(null);
    setNotice(null);
    try {
      const updated = await WorkspaceSdiApi.saveSettings({
        version: values.version, enabled: canEnable && values.enabled,
        preservationExternal: values.preservationExternal,
        monthlyDocuments: decimal(values.monthlyDocuments), monthlyPrice: decimal(values.monthlyPrice),
        supplierBusinessPrice: decimal(values.supplierBusinessPrice), supplierBusinessDocuments: decimal(values.supplierBusinessDocuments),
        supplierProPrice: decimal(values.supplierProPrice), supplierProDocuments: decimal(values.supplierProDocuments),
        supplierBusinessPriceId: values.supplierBusinessPriceId.trim(), supplierProPriceId: values.supplierProPriceId.trim(),
        topUpDocuments: decimal(values.topUpDocuments), topUpPrice: decimal(values.topUpPrice),
        monthlyPriceId: values.monthlyPriceId.trim(), topUpPriceId: values.topUpPriceId.trim(),
        operationCost: decimal(values.operationCost), annualCost: decimal(values.annualCost),
        ...(values.clearToken ? { clearToken: true } : values.token ? { token: values.token } : {}),
      });
      form.reset(initialValues(updated, locale));
      client.setQueryData(settingsKey, updated);
      void client.invalidateQueries({ queryKey: ['billing', 'sdi-module'] });
      void client.invalidateQueries({ queryKey: ['workspace-sdi'] });
      setNotice('saved');
    } catch (error) {
      const field = isAxiosError(error) ? error.response?.data?.field : undefined;
      if (typeof field === 'string' && Object.hasOwn(values, field)) {
        form.setError(field as keyof typeof values, { message: 'admin.fiscalSettings.invalid' }, { shouldFocus: true });
      }
      setNotice(getHttpStatus(error) === 409 ? 'conflict' : 'saveError');
    }
  });

  const amountField = (key: Amount) => (
    <Field key={key} label={t(`admin.sdiService.${key}`)} error={errors[key]}>
      <Input inputMode={key.endsWith('Documents') ? 'numeric' : 'decimal'} {...register(key, { validate: (value, all) => validAmount(key, value, all) })} />
    </Field>
  );
  const idField = (key: typeof priceIds[number]) => (
    <Field key={key} label={t(`admin.sdiService.${key}`)} error={errors[key]}>
      <Input maxLength={255} autoComplete="off" spellCheck={false} {...register(key, {
        pattern: { value: /^price_[a-zA-Z0-9]+$/, message: 'admin.sdiService.invalidPriceId' },
        validate: (value, all) => !value || !priceIds.slice(0, priceIds.indexOf(key)).some(other => all[other] === value)
          || 'admin.sdiService.distinctPrices',
      })} />
    </Field>
  );

  return (
    <form noValidate onSubmit={event => void save(event)} className="space-y-4">
      <fieldset disabled={busy || needsReload} className="grid min-w-0 gap-4 xl:grid-cols-2 [&_input:not([type=checkbox])]:min-h-11">
        <Card className="min-w-0 space-y-4 p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><PlugZap aria-hidden="true" className="size-5 text-primary-text" />{t('admin.fiscalSettings.connection')}</h2>
          {!serviceOn && <Alert variant="warning">{t('admin.sdiService.disabled')}</Alert>}
          {!settings.platformIssuerReady && <Alert variant="warning" action={<Button asChild variant="outline"><Link to="/app/admin/settings/invoicing">{t('nav.adminFiscalSettings')}</Link></Button>}>{t('admin.sdiService.issuerMissing')}</Alert>}
          <Field label={t('admin.sdiService.token')} error={errors.token} hint={t(settings.hasToken ? 'admin.fiscalSettings.hasToken' : 'admin.fiscalSettings.tokenHint')}>
            <Input type="password" autoComplete="off" maxLength={8192} spellCheck={false} readOnly={clearToken}
              {...register('token', { pattern: { value: /^[a-zA-Z0-9._~+/-]+=*$/, message: 'admin.fiscalSettings.invalidToken' } })} />
          </Field>
          {settings.hasToken && <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-4 shrink-0 accent-primary" {...register('clearToken', {
              onChange: () => form.setValue('token', '', { shouldDirty: true, shouldValidate: true }),
            })} />
            {t('admin.fiscalSettings.clearToken')}
          </label>}
          <div className="flex flex-wrap items-center gap-3">
            <Button className="min-h-11" type="button" variant="outline" loading={running === 'check'} disabled={busy || !canCheck} onClick={() => void check('check')}>
              {t('admin.fiscalSettings.test')}
            </Button>
            <p className="text-sm text-muted-foreground">{t(isDirty ? 'admin.fiscalSettings.saveBeforeTest' : settings.checked ? 'admin.sdiService.checked' : 'admin.fiscalSettings.testRequired')}</p>
          </div>
          {result && !isDirty && <Alert variant={result.ok ? 'success' : 'warning'}>
            {result.ok ? t('admin.sdiService.checked') : t(`admin.fiscalSettings.results.${result.code}`, { defaultValue: t('admin.sdiService.checkFailed') })}
          </Alert>}
          <label className="flex min-h-11 cursor-pointer items-start gap-3 border-t pt-4 text-sm">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" {...register('preservationExternal')} />
            {t('admin.sdiService.preservation')}
          </label>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="service-enabled" className="flex min-h-11 flex-1 cursor-pointer items-center text-sm font-medium">{t(settings.sandbox ? 'admin.sdiService.enableTest' : 'admin.sdiService.enableLive')}</label>
            <Switch id="service-enabled" checked={enabled && canEnable} disabled={!canEnable || busy || needsReload} aria-describedby="service-help"
              onCheckedChange={value => form.setValue('enabled', value, { shouldDirty: true })} />
          </div>
          <p id="service-help" className="text-sm text-muted-foreground">
            {t(tokenChanged ? 'admin.sdiService.retest' : !settings.sandbox && !preservation ? 'admin.fiscalSettings.preservationRequired' : 'admin.sdiService.enableHint')}
          </p>
        </Card>
        <Card className="min-w-0 space-y-4 p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Euro aria-hidden="true" className="size-5 text-primary-text" />{t('admin.sdiService.pricing')}</h2>
          <p className="text-sm text-muted-foreground">{t('admin.sdiService.pricingHint')}</p>
          <p className="text-sm font-semibold">{t('admin.sdiService.hostPlan')}</p>
          <div className="grid gap-4 sm:grid-cols-2">{amounts.map(amountField)}</div>
          <p className="border-t pt-4 text-sm text-muted-foreground">{t('admin.sdiService.stripe')}</p>
          {hostAndTopUpIds.map(idField)}
        </Card>
        <Card className="min-w-0 space-y-4 p-4 sm:p-6 xl:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Store aria-hidden="true" className="size-5 text-primary-text" />{t('admin.sdiService.supplierPlans')}</h2>
          <p className="text-sm text-muted-foreground">{t('admin.sdiService.supplierHint')}</p>
          <div className="grid gap-5 lg:grid-cols-2">
            {supplierTiers.map(tier => (
              <fieldset key={tier.title} className="min-w-0 space-y-4 rounded-lg border p-4">
                <legend className="px-2 font-semibold">{t(`fiscalAddon.plan.${tier.title}`)}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {amountField(tier.price)}
                  {amountField(tier.quota)}
                </div>
                {idField(tier.priceId)}
              </fieldset>
            ))}
          </div>
        </Card>
      </fieldset>
      {notice && (notice !== 'saved' || !isDirty) && (
        <Alert variant={notice === 'saved' ? 'success' : 'danger'} action={needsReload && (
          <Button type="button" variant="outline" loading={running === 'reload'} onClick={() => void check('reload')}>{t('admin.fiscalSettings.reload')}</Button>
        )}>{t(`admin.fiscalSettings.${notice}`)}</Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {isDirty && <span className="mr-auto text-sm text-muted-foreground">{t('admin.fiscalSettings.unsaved')}</span>}
        <Button type="button" className="min-h-11" variant="outline" disabled={!isDirty || busy || needsReload} onClick={() => { form.reset(initialValues(settings, locale)); setNotice(null); }}>
          {t('admin.fiscalSettings.cancel')}
        </Button>
        <Button type="submit" className="min-h-11" disabled={!isDirty || busy || needsReload} loading={isSubmitting}>
          <Save aria-hidden="true" className="size-4" />{t('admin.fiscalSettings.save')}
        </Button>
      </div>
    </form>
  );
}

export function AdminSdiServicePage() {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: settingsKey, queryFn: WorkspaceSdiApi.settings, gcTime: 0, refetchOnWindowFocus: false });
  const settings = query.data;
  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.adminSdiService')} description={t('admin.sdiService.description')} crumbs="auto" />
      {query.isLoading ? <SkeletonLine lines={8} label={t('admin.fiscalSettings.loading')} />
        : !settings ? <ErrorState title={t('admin.fiscalSettings.loadError')} onRetry={() => void query.refetch()} />
        : <>
          <Alert variant={settings.sandbox ? 'info' : 'warning'} icon={settings.sandbox ? FlaskConical : undefined}
            title={t(settings.sandbox ? 'admin.fiscalSettings.sandbox' : 'admin.fiscalSettings.live')}>
            {t(settings.sandbox ? 'admin.fiscalSettings.sandboxHint' : 'admin.sdiService.liveHint')}
          </Alert>
          <ServiceOverview settings={settings} />
          <ServiceForm settings={settings} refresh={async () => (await query.refetch({ throwOnError: true })).data!} />
          <ServiceIssuers onChange={() => void query.refetch()} />
        </>}
    </div>
  );
}
