import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Plug, RefreshCw } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { WorkspaceSdiApi, type WorkspaceSdiSettings, type WorkspaceSdiResult } from '@/api/workspace-sdi.api';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getHttpStatus } from '@/lib/api-errors';
import { PlatformEnvironmentPill } from './components/platform-environment-pill';
import { SecretSetAt } from './components/secret-set-at';
import { ServiceIssuers } from './components/service-issuers';
import { SettingsNotice } from './components/settings-notice';
import { SettingsSaveBar } from './components/settings-save-bar';

const settingsKey = ['admin', 'workspace-sdi', 'settings'] as const;
const metrics = ['activeIssuers', 'used', 'estimatedRevenue', 'estimatedCost', 'estimatedMargin'] as const;
const supplierTiers = [
  { title: 'business', price: 'supplierBusinessPrice', quota: 'supplierBusinessDocuments', priceId: 'supplierBusinessPriceId' },
  { title: 'pro', price: 'supplierProPrice', quota: 'supplierProDocuments', priceId: 'supplierProPriceId' },
] as const;
const hostAndTopUpIds = ['monthlyPriceId', 'topUpPriceId'] as const;
const priceIds = [...hostAndTopUpIds, ...supplierTiers.map(tier => tier.priceId)] as const;
const amounts = ['monthlyPrice', 'monthlyDocuments', 'topUpPrice', 'topUpDocuments', 'operationCost', 'annualCost'] as const;
const checkbox = 'size-4.5 shrink-0 accent-(--ink-700)';
const fieldGrid = 'grid gap-3.5 md:grid-cols-2';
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
    <PanelSection level={2} title={t('admin.sdiService.overview')}>
      <dl className="grid gap-3 max-md:gap-1.5 md:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
        {metrics.map(key => (
          <div key={key} className="min-w-0 text-sm max-md:flex max-md:justify-between max-md:gap-3 md:rounded-lg md:border md:px-4 md:py-3">
            <dt className="text-muted-foreground md:text-xs md:font-semibold md:uppercase md:tracking-wide">{t(`admin.sdiService.${key}`)}</dt>
            <dd className="break-words tabular-nums md:text-[22px] md:font-bold md:leading-7">
              {key.startsWith('estimated') ? money.format(settings[key]) : settings[key]}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">{t('admin.sdiService.estimates')}</p>
    </PanelSection>
  );
}

function ServiceForm({ settings, refresh, issuers }: { settings: WorkspaceSdiSettings; refresh: () => Promise<WorkspaceSdiSettings>; issuers: ReactNode }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('it') ? 'it-IT' : 'en-GB';
  const client = useQueryClient();
  const { flags } = useFeatureFlags();
  const serviceOn = flags.fiscalDocumentIssuance && flags.sdiChannelChoice;
  const form = useForm({ defaultValues: initialValues(settings, locale) });
  const { register, control, formState: { errors, isDirty, isSubmitting } } = form;
  const [token, clearToken, preservation, enabled] = useWatch({ control, name: ['token', 'clearToken', 'preservationExternal', 'enabled'] });
  const [notice, setNotice] = useState<'saved' | 'conflict' | 'saveError' | 'reloadError' | null>(null);
  const [replacing, setReplacing] = useState(false);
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
      setReplacing(false);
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
      setReplacing(false);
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
    <form noValidate onSubmit={event => void save(event)} className="space-y-5 max-md:space-y-3">
      <fieldset disabled={busy || needsReload} className="min-w-0 space-y-5 max-md:space-y-3 [&_input:not([type=checkbox])]:min-h-11">
        <PanelSection level={2} title={t('admin.fiscalSettings.connection')}>
          {!serviceOn && <SettingsNotice tone="warning" title={t('admin.sdiService.disabledTitle')}>{t('admin.sdiService.disabled')}</SettingsNotice>}
          {!settings.platformIssuerReady && (
            <SettingsNotice tone="warning" title={t('admin.sdiService.issuerMissingTitle')}
              action={<Button asChild variant="outline" size="sm" className="text-primary-text pointer-coarse:min-h-11"><Link to="/app/admin/settings/invoicing">{t('nav.adminFiscalSettings')}</Link></Button>}>
              {t('admin.sdiService.issuerMissing')}
            </SettingsNotice>
          )}
          {settings.hasToken && !replacing && !clearToken ? (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">{t('admin.sdiService.token')}</p>
              <SecretSetAt label="token" setAt={settings.tokenSetAt} onReplace={() => setReplacing(true)} testId="admin-sdi-token-set" />
            </div>
          ) : (
            <Field label={t('admin.sdiService.token')} error={errors.token} hint={t(settings.hasToken ? 'admin.fiscalSettings.hasToken' : 'admin.fiscalSettings.tokenHint')}>
              <Input type="password" autoComplete="off" maxLength={8192} spellCheck={false} readOnly={clearToken} autoFocus={replacing}
                {...register('token', { pattern: { value: /^[a-zA-Z0-9._~+/-]+=*$/, message: 'admin.fiscalSettings.invalidToken' } })} />
            </Field>
          )}
          {settings.hasToken && <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm pointer-coarse:min-h-11">
            <input type="checkbox" className={checkbox} {...register('clearToken', {
              onChange: () => form.setValue('token', '', { shouldDirty: true, shouldValidate: true }),
            })} />
            {t('admin.fiscalSettings.clearToken')}
          </label>}
          <div className="flex flex-wrap items-center gap-3">
            <Button className="min-h-11 max-md:min-h-12 max-md:w-full" type="button" variant="outline" loading={running === 'check'} disabled={busy || !canCheck} onClick={() => void check('check')}>
              <Plug className="size-4" aria-hidden="true" />{t('admin.fiscalSettings.test')}
            </Button>
            <p className="text-[13px] text-muted-foreground">{t(isDirty ? 'admin.fiscalSettings.saveBeforeTest' : settings.checked ? 'admin.sdiService.checked' : 'admin.fiscalSettings.testRequired')}</p>
          </div>
          {result && !isDirty && <SettingsNotice tone={result.ok ? 'success' : 'warning'}>
            {result.ok ? t('admin.sdiService.checked') : t(`admin.fiscalSettings.results.${result.code}`, { defaultValue: t('admin.sdiService.checkFailed') })}
          </SettingsNotice>}
          <label className="flex min-h-11 cursor-pointer items-start gap-3 border-t pt-3 text-sm">
            <input type="checkbox" className={`mt-0.5 ${checkbox}`} {...register('preservationExternal')} />
            {t('admin.sdiService.preservation')}
          </label>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="service-enabled" className="flex min-h-9 flex-1 cursor-pointer items-center text-sm font-semibold max-md:font-normal pointer-coarse:min-h-11">{t(settings.sandbox ? 'admin.sdiService.enableTest' : 'admin.sdiService.enableLive')}</label>
            <Switch id="service-enabled" checked={enabled && canEnable} disabled={!canEnable || busy || needsReload} aria-describedby="service-help"
              onCheckedChange={value => form.setValue('enabled', value, { shouldDirty: true })} />
          </div>
          <p id="service-help" className="text-xs text-muted-foreground">
            {t(tokenChanged ? 'admin.sdiService.retest' : !settings.sandbox && !preservation ? 'admin.fiscalSettings.preservationRequired' : 'admin.sdiService.enableHint')}{' '}
            {t(settings.sandbox ? 'admin.fiscalSettings.sandboxHint' : 'admin.sdiService.liveHint')}
          </p>
        </PanelSection>
        <PanelSection level={2} title={t('admin.sdiService.pricing')}>
          <p className="text-[13px] text-muted-foreground">{t('admin.sdiService.pricingHint')}</p>
          <div className={fieldGrid}>{amounts.map(amountField)}</div>
          <p className="text-[13px] text-muted-foreground">{t('admin.sdiService.stripe')}</p>
          <div className={fieldGrid}>{hostAndTopUpIds.map(idField)}</div>
        </PanelSection>
        <PanelSection level={2} title={t('admin.sdiService.supplierPlans')}>
          <p className="text-[13px] text-muted-foreground">{t('admin.sdiService.supplierHint')}</p>
          <div className={fieldGrid}>
            {supplierTiers.flatMap(tier => [amountField(tier.price), amountField(tier.quota)])}
            {supplierTiers.map(tier => idField(tier.priceId))}
          </div>
        </PanelSection>
      </fieldset>
      {issuers}
      {notice && (notice !== 'saved' || !isDirty) && (
        <SettingsNotice tone={notice === 'saved' ? 'success' : 'danger'} title={notice === 'conflict' ? t('admin.sdiService.conflictTitle') : undefined} action={needsReload && (
          <Button type="button" size="sm" variant="outline" className="text-foreground pointer-coarse:min-h-11" loading={running === 'reload'} onClick={() => void check('reload')}>
            <RefreshCw className="size-4" aria-hidden="true" />{t('admin.fiscalSettings.reload')}
          </Button>
        )}>{t(`admin.fiscalSettings.${notice}`)}</SettingsNotice>
      )}
      <SettingsSaveBar dirty={isDirty} blocked={busy || needsReload} saving={isSubmitting} saveLabel={t('common.save')}
        lastChange={{ at: settings.updatedAt, by: settings.updatedByName }}
        onCancel={() => { form.reset(initialValues(settings, locale)); setReplacing(false); setNotice(null); }} />
    </form>
  );
}

export function AdminSdiServicePage() {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: settingsKey, queryFn: WorkspaceSdiApi.settings, gcTime: 0, refetchOnWindowFocus: false });
  const settings = query.data;
  const isPhone = useMediaQuery(PHONE_QUERY);
  return (
    <div className="space-y-5 max-md:space-y-3">
      <PageHeader title={t('nav.adminSdiService')} description={t('admin.sdiService.description')} crumbs="auto"
        status={isPhone && settings ? <PlatformEnvironmentPill sandbox={settings.sandbox} /> : undefined}
        action={!isPhone && settings ? <PlatformEnvironmentPill sandbox={settings.sandbox} /> : undefined} />
      {query.isLoading ? <SkeletonLine lines={8} label={t('admin.fiscalSettings.loading')} />
        : !settings ? <ErrorState title={t('admin.fiscalSettings.loadError')} onRetry={() => void query.refetch()} />
        : <>
          <ServiceOverview settings={settings} />
          <ServiceForm settings={settings} refresh={async () => (await query.refetch({ throwOnError: true })).data!}
            issuers={<ServiceIssuers onChange={() => void query.refetch()} />} />
        </>}
    </div>
  );
}
