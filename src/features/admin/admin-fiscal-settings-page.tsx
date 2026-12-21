import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Building2, CircleCheck, CircleDashed, FileDigit, FlaskConical, PlugZap, Receipt, Save, Send } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PlatformIssuanceApi, type PlatformConnection, type PlatformSettings, type PlatformSetup } from '@/api/platform-issuance.api';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { getHttpStatus } from '@/lib/api-errors';
import { isValidFiscalCode, isValidNumericFiscalCode, normalizeFiscalCode } from '@/lib/fiscal-code';
import { cn } from '@/lib/utils';
import { OpenapiActivationDialog } from './components/openapi-activation-dialog';
import { OpenapiStoragePanel } from './components/openapi-storage-panel';
import { SecretSetAt } from './components/secret-set-at';

const setupKey = ['platform-issuance', 'settings'] as const;
const selectClass = 'min-h-11 w-full rounded-md border bg-card px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm';
const activatable = ['openapi_issuer_missing', 'openapi_customer_invoice_disabled'];
type Action = 'test' | 'activate' | 'storageTest' | 'storageActivate' | 'reload';

type Values = Omit<PlatformSettings, 'commissionVatPercent' | 'commissionIncludesVat' | 'lastNumber'> & {
  lastNumber: string;
  commissionVatPercent: string;
  commissionIncludesVat: string;
  token: string;
  clearToken: boolean;
};

function formValues(settings: PlatformSettings): Values {
  return {
    ...settings,
    lastNumber: String(settings.lastNumber),
    commissionVatPercent: settings.commissionVatPercent?.toString() ?? '',
    commissionIncludesVat: settings.commissionIncludesVat?.toString() ?? '',
    token: '',
    clearToken: false,
  };
}

function normalizedVat(value: string) {
  return normalizeFiscalCode(value).replace(/^IT/, '');
}

function issueField(error: unknown, values: Values): keyof Values | null {
  const field = isAxiosError(error) && error.response?.status === 422 ? error.response.data?.field : undefined;
  return typeof field === 'string' && Object.hasOwn(values, field) ? field as keyof Values : null;
}

function SetupStatus({ setup }: { setup: PlatformSetup }) {
  const { t } = useTranslation();
  const sending = setup.settings.enabled && setup.channelReady && (setup.sandbox || setup.preservationReady);
  const checks = [
    { label: t('admin.fiscalSettings.issuer'), ready: setup.issuerReady, target: 'issuer' },
    { label: t('admin.fiscalSettings.connection'), ready: setup.channelReady, target: 'connection' },
    { label: t('admin.fiscalSettings.preservation'), ready: setup.preservationReady, target: 'dispatch' },
    { label: t('admin.fiscalSettings.sending'), ready: sending, target: 'platform-enable-description',
      status: t(sending ? 'admin.fiscalSettings.enabled' : 'admin.fiscalSettings.paused') },
  ];
  return (
    <ul className="grid gap-2 rounded-xl border bg-card p-3 text-sm sm:grid-cols-2 xl:grid-cols-4" aria-label={t('admin.fiscalSettings.savedStatus')}>
      {checks.map(({ label, ready, target, status }) => {
        const Icon = ready ? CircleCheck : CircleDashed;
        return (
          <li key={label}>
            <a href={`#${target}`} className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <Icon className={cn('size-5 shrink-0', ready ? 'text-success-foreground' : 'text-muted-foreground')} aria-hidden="true" />
              <span className="font-medium">{label}
                <span className={cn('block text-xs font-normal', ready ? 'text-success-foreground' : 'text-muted-foreground')}>
                  {status ?? t(ready ? 'admin.fiscalSettings.complete' : 'admin.fiscalSettings.pending')}
                </span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function FiscalSettingsForm({ setup, refresh }: { setup: PlatformSetup; refresh: () => Promise<PlatformSetup> }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const form = useForm<Values>({ defaultValues: formValues(setup.settings) });
  const { register, control, formState: { errors, isDirty, isSubmitting } } = form;
  const [vat, token, clearToken, preservation, enabled, version] = useWatch({
    control, name: ['vatNumber', 'token', 'clearToken', 'preservation', 'enabled', 'version'],
  });
  const issuerIncomplete = useWatch({ control, name: ['legalName', 'vatNumber', 'regime', 'street', 'postal', 'city', 'province'] })
    .some(field => !field.trim());
  const [result, setResult] = useState<PlatformConnection | null>(null);
  const [storageResult, setStorageResult] = useState<(PlatformConnection & { tested: boolean }) | null>(null);
  const [activating, setActivating] = useState<'activate' | 'storageActivate' | null>(null);
  const [running, setRunning] = useState<Action | null>(null);
  const [replacingToken, setReplacingToken] = useState(false);
  const [feedback, setNotice] = useState<'saveError' | 'conflict' | 'reloadError' | 'saved' | null>(null);
  const notice = version !== setup.settings.version && !running ? 'conflict' : feedback;
  const busy = !!running || isSubmitting;
  const identityChanged = !!token.trim() || clearToken || normalizedVat(vat) !== normalizedVat(setup.settings.vatNumber);
  const channelDisabled = setup.problems.includes('channel_disabled');
  const preservationReady = preservation === 'external' ||
    (preservation === 'openapi' && setup.settings.preservation === 'openapi' && setup.preservationReady);
  const canSend = !identityChanged && !issuerIncomplete && setup.issuerReady && setup.channelReady && (setup.sandbox || preservationReady);
  const canTest = !channelDisabled && setup.hasToken && setup.issuerReady && !isDirty && !setup.problems.includes('environment_changed');
  const canTestStorage = canTest && setup.channelReady && setup.settings.preservation === 'openapi';
  const stale = notice === 'conflict' || notice === 'reloadError';

  function accept(next: PlatformSetup) {
    form.reset(formValues(next.settings));
    setReplacingToken(false);
    client.setQueryData(setupKey, next);
    for (const queryKey of [['admin', 'platform-health'], ['admin', 'platform-invoices'], ['admin', 'workspace-sdi', 'settings'], ['platform-fiscal']]) {
      void client.invalidateQueries({ queryKey });
    }
    void client.invalidateQueries({ queryKey: ['platform-issuance'], predicate: query => query.queryKey[1] !== 'settings' });
  }

  async function check(action: Action, email = '') {
    const storage = action === 'storageTest' || action === 'storageActivate';
    if (busy || (action !== 'reload' && (stale || !(storage ? canTestStorage : canTest)))) return;
    setRunning(action);
    setResult(null);
    setStorageResult(null);
    setNotice(null);
    let response: PlatformConnection | undefined;
    try {
      switch (action) {
        case 'test': response = await PlatformIssuanceApi.testConnection(); break;
        case 'activate': response = await PlatformIssuanceApi.activate({ email, version, confirm: true }); break;
        case 'storageTest': response = await PlatformIssuanceApi.testStorage({ version }); break;
        case 'storageActivate': response = await PlatformIssuanceApi.activateStorage({ email, version, confirm: true }); break;
      }
    } catch (error) {
      if (getHttpStatus(error) === 409) setNotice('conflict');
      else {
        const invalidEmail = getHttpStatus(error) === 422 && !!email;
        const failure = storage ? action === 'storageActivate' ? 'storage_uncertain' : 'storage_unavailable' : 'openapi_unavailable';
        response = { ok: false, code: invalidEmail ? 'invalidEmail' : failure };
      }
    } finally {
      try {
        accept(await refresh());
        if (response && storage) setStorageResult({ ...response, tested: action === 'storageTest' });
        else if (response) setResult(response.ok && action === 'activate' ? { ok: true, code: 'activated' } : response);
      } catch {
        setNotice('reloadError');
      }
      setRunning(null);
      setActivating(null);
    }
  }

  const save = form.handleSubmit(async (values) => {
    if (busy || stale) return;
    setResult(null);
    setStorageResult(null);
    setNotice(null);
    const { token, clearToken, ...fields } = values;
    const settings: PlatformSettings = {
      ...fields,
      legalName: fields.legalName.trim(),
      vatNumber: normalizedVat(fields.vatNumber),
      fiscalCode: normalizeFiscalCode(fields.fiscalCode),
      street: fields.street.trim(),
      civic: fields.civic.trim(),
      postal: fields.postal.trim(),
      city: fields.city.trim(),
      province: fields.province.trim().toUpperCase(),
      series: fields.series.trim().toUpperCase(),
      lastNumber: Number(fields.lastNumber),
      commissionVatPercent: fields.commissionVatPercent ? Number(fields.commissionVatPercent.replace(',', '.')) : null,
      commissionIncludesVat: fields.commissionIncludesVat ? fields.commissionIncludesVat === 'true' : null,
      enabled: canSend && fields.enabled,
    };
    try {
      // The write-only token must never pass through the mutation cache, even on a failed request.
      const saved = await PlatformIssuanceApi.saveSettings({
        settings,
        ...(clearToken ? { clearToken: true } : token.trim() ? { token: token.trim() } : {}),
      });
      accept(saved);
      setNotice('saved');
    } catch (error) {
      const field = issueField(error, values);
      if (field) {
        form.setError(field, { message: 'admin.fiscalSettings.invalid' });
        requestAnimationFrame(() => form.setFocus(field));
      }
      setNotice(getHttpStatus(error) === 409 ? 'conflict' : 'saveError');
    }
  });

  return (
    <>
      <SetupStatus setup={setup} />
      <form noValidate autoComplete="off" onSubmit={save} className="space-y-5">
        <fieldset disabled={busy || stale} className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(21rem,1fr)]">
          <div className="min-w-0 space-y-5">
            <Card id="issuer" tabIndex={-1} className="scroll-mt-24 space-y-4 p-4 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Building2 aria-hidden="true" className="size-5 text-primary-text" />{t('admin.fiscalSettings.issuer')}</h2>
              <p className="text-sm text-muted-foreground">{t('admin.fiscalSettings.issuerHint')}</p>
              <div className="grid gap-4 sm:grid-cols-2 [&_input]:min-h-11">
                <Field className="sm:col-span-2" label={t('admin.fiscalSettings.legalName')} error={errors.legalName}>
                  <Input {...register('legalName')} maxLength={80} />
                </Field>
                <Field label={t('admin.fiscalSettings.vatNumber')} error={errors.vatNumber}>
                  <Input {...register('vatNumber', {
                    validate: value => !value || normalizedVat(value) !== '00000000000' && isValidNumericFiscalCode(normalizedVat(value)) || 'admin.fiscalSettings.invalidVat',
                  })} inputMode="numeric" maxLength={13} />
                </Field>
                <Field label={t('admin.fiscalSettings.fiscalCode')} optional error={errors.fiscalCode}>
                  <Input {...register('fiscalCode', {
                    validate: value => !value || normalizeFiscalCode(value) !== '00000000000' && isValidFiscalCode(value) || 'admin.fiscalSettings.invalidCode',
                  })} maxLength={16} />
                </Field>
                <Field className="sm:col-span-2" label={t('admin.fiscalSettings.regime')} error={errors.regime}>
                  <select className={selectClass} {...register('regime')}>
                    <option value="">{t('admin.fiscalSettings.select')}</option>
                    <option value="RF01">{t('admin.fiscalSettings.ordinary')}</option>
                    <option value="RF19">{t('admin.fiscalSettings.flat')}</option>
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-4 [&_input]:min-h-11">
                <Field className="sm:col-span-3" label={t('admin.fiscalSettings.street')} error={errors.street}>
                  <Input {...register('street')} maxLength={60} />
                </Field>
                <Field label={t('admin.fiscalSettings.civic')} optional error={errors.civic}>
                  <Input {...register('civic')} maxLength={8} />
                </Field>
                <Field label={t('admin.fiscalSettings.postal')} error={errors.postal}>
                  <Input {...register('postal', { pattern: { value: /^\d{5}$/, message: 'admin.fiscalSettings.invalidPostal' } })} inputMode="numeric" maxLength={5} />
                </Field>
                <Field className="sm:col-span-2" label={t('admin.fiscalSettings.city')} error={errors.city}>
                  <Input {...register('city')} maxLength={60} />
                </Field>
                <Field label={t('admin.fiscalSettings.province')} error={errors.province}>
                  <Input {...register('province', { pattern: { value: /^[A-Za-z]{2}$/, message: 'admin.fiscalSettings.invalidProvince' } })} maxLength={2} />
                </Field>
              </div>
            </Card>
            <Card className="space-y-4 p-4 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><FileDigit aria-hidden="true" className="size-5 text-primary-text" />{t('admin.fiscalSettings.numbering')}</h2>
              <p className="text-sm text-muted-foreground">{t('admin.fiscalSettings.numberingHint')}</p>
              <div className="grid gap-4 sm:grid-cols-2 [&_input]:min-h-11">
                <Field label={t('admin.fiscalSettings.series')} error={errors.series}>
                  <Input {...register('series', { required: 'admin.fiscalSettings.invalidSeries', pattern: { value: /^[A-Za-z0-9]{1,6}$/, message: 'admin.fiscalSettings.invalidSeries' } })} maxLength={6} />
                </Field>
                <Field label={t('admin.fiscalSettings.lastNumber')} error={errors.lastNumber}>
                  <Input {...register('lastNumber', {
                    validate: value => /^\d{1,6}$/.test(value) && Number(value) >= setup.settings.lastNumber || 'admin.fiscalSettings.invalidNumber',
                  })} inputMode="numeric" maxLength={6} />
                </Field>
                <Field label={t('admin.fiscalSettings.rate')} error={errors.commissionVatPercent}>
                  <Input {...register('commissionVatPercent', {
                    validate: value => !value || /^\d{1,3}([.,]\d{1,2})?$/.test(value) && Number(value.replace(',', '.')) > 0 && Number(value.replace(',', '.')) <= 100 || 'admin.fiscalSettings.invalidRate',
                  })} inputMode="decimal" maxLength={6} />
                </Field>
                <Field label={t('admin.fiscalSettings.includesVat')} error={errors.commissionIncludesVat}>
                  <select className={selectClass} {...register('commissionIncludesVat')}>
                    <option value="">{t('admin.fiscalSettings.select')}</option>
                    <option value="true">{t('admin.fiscalSettings.included')}</option>
                    <option value="false">{t('admin.fiscalSettings.excluded')}</option>
                  </select>
                </Field>
              </div>
              {setup.problems.includes('commission_incomplete') && <p className="text-sm text-muted-foreground">{t('admin.fiscalSettings.commissionHint')}</p>}
            </Card>
          </div>
          <div className="min-w-0 space-y-5">
            <Card id="connection" tabIndex={-1} className="scroll-mt-24 space-y-4 p-4 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><PlugZap aria-hidden="true" className="size-5 text-primary-text" />{t('admin.fiscalSettings.connection')}</h2>
              {setup.hasToken && setup.tokenSetAt && !replacingToken && !clearToken ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t('admin.fiscalSettings.token')}</p>
                  <SecretSetAt label="token" setAt={setup.tokenSetAt} onReplace={() => setReplacingToken(true)} testId="admin-fiscal-token-set" />
                </div>
              ) : (
                <Field label={t('admin.fiscalSettings.token')} error={errors.token} hint={t(setup.hasToken ? 'admin.fiscalSettings.hasToken' : 'admin.fiscalSettings.tokenHint')}>
                  <Input type="password" autoComplete="off" spellCheck={false} readOnly={clearToken} className="min-h-11 read-only:opacity-50" autoFocus={replacingToken}
                    {...register('token', { validate: value => clearToken || !value || /^[a-zA-Z0-9._~+/-]+=*$/.test(value) || 'admin.fiscalSettings.invalidToken' })} maxLength={8192} />
                </Field>
              )}
              {setup.hasToken && (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" {...register('clearToken', {
                    onChange: () => form.setValue('token', '', { shouldDirty: true, shouldValidate: true }),
                  })} />
                  {t('admin.fiscalSettings.clearToken')}
                </label>
              )}
              {setup.problems.includes('environment_changed') && <Alert variant="warning">{t('admin.fiscalSettings.environmentChanged')}</Alert>}
              {channelDisabled && <Alert variant="warning">{t('admin.fiscalSettings.results.channel_disabled')}</Alert>}
              {!channelDisabled && !canTest && <p className="text-sm text-muted-foreground">{t(isDirty ? 'admin.fiscalSettings.saveBeforeTest' : 'admin.fiscalSettings.completeBeforeTest')}</p>}
              <Button type="button" className="min-h-11 w-full" variant="outline" loading={running === 'test'} disabled={!canTest || busy} onClick={() => void check('test')}>
                {t('admin.fiscalSettings.test')}
              </Button>
              {result && !isDirty && (
                <Alert variant={result.ok ? 'success' : 'warning'} action={!result.ok && activatable.includes(result.code) && (
                  <Button type="button" variant="outline" className="min-h-11" disabled={!canTest} onClick={() => setActivating('activate')}>{t('admin.fiscalSettings.activate')}</Button>
                )}>
                  {t(`admin.fiscalSettings.results.${result.code}`, { defaultValue: t('admin.fiscalSettings.results.openapi_unavailable') })}
                </Alert>
              )}
            </Card>
            <Card id="dispatch" tabIndex={-1} className="scroll-mt-24 space-y-4 p-4 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Send aria-hidden="true" className="size-5 text-primary-text" />{t('admin.fiscalSettings.dispatch')}</h2>
              <Field label={t('admin.fiscalSettings.preservation')} error={errors.preservation}
                hint={t(preservation === 'external' ? 'admin.fiscalSettings.externalHint' : 'admin.fiscalSettings.preservationHint')}>
                <select className={selectClass} {...register('preservation')}>
                  <option value="none">{t('admin.fiscalSettings.noPreservation')}</option>
                  <option value="external">{t('admin.fiscalSettings.external')}</option>
                  <option value="openapi">{t('admin.fiscalSettings.storage.option')}</option>
                </select>
              </Field>
              {preservation === 'openapi' ? (
                <OpenapiStoragePanel setup={setup} dirty={isDirty} canTest={canTestStorage} result={storageResult}
                  testing={running === 'storageTest'} onTest={() => void check('storageTest')}
                  onActivate={() => setActivating('storageActivate')} />
              ) : setup.settings.preservation === 'openapi' && (
                <Alert variant="warning">{t('admin.fiscalSettings.storage.renewal')}</Alert>
              )}
              <div className="space-y-2 border-t pt-3">
                <div className="flex min-h-11 items-center justify-between gap-4">
                  <label htmlFor="platform-enable" className="flex min-h-11 flex-1 cursor-pointer items-center text-sm font-medium">
                    {t(setup.sandbox ? 'admin.fiscalSettings.enableTest' : 'admin.fiscalSettings.enableLive')}
                  </label>
                  <Switch id="platform-enable" checked={canSend && enabled} disabled={!canSend || busy || stale} aria-describedby="platform-enable-description"
                    onCheckedChange={value => form.setValue('enabled', value, { shouldDirty: true })} />
                </div>
                <p id="platform-enable-description" tabIndex={-1} className="scroll-mt-40 text-sm text-muted-foreground">
                  {t(identityChanged ? 'admin.fiscalSettings.retest' : !setup.sandbox && !preservationReady ? 'admin.fiscalSettings.preservationRequired'
                    : !canSend ? 'admin.fiscalSettings.testRequired' : 'admin.fiscalSettings.enableHint')}
                </p>
              </div>
            </Card>
          </div>
        </fieldset>
        {notice && (notice !== 'saved' || !isDirty) && (
          <Alert variant={notice === 'saved' ? 'success' : 'danger'} action={stale && (
            <Button type="button" variant="outline" loading={running === 'reload'} onClick={() => void check('reload')}>{t('admin.fiscalSettings.reload')}</Button>
          )}>{t(`admin.fiscalSettings.${notice}`)}</Alert>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {isDirty && <span className="mr-auto text-sm text-muted-foreground">{t('admin.fiscalSettings.unsaved')}</span>}
          <Button type="button" className="min-h-11" variant="outline" disabled={!isDirty || busy || stale} onClick={() => { form.reset(formValues(setup.settings)); setNotice(null); }}>
            {t('admin.fiscalSettings.cancel')}
          </Button>
          <Button type="submit" className="min-h-11" disabled={!isDirty || busy || stale} loading={isSubmitting}>
            <Save aria-hidden="true" className="size-4" />{t('admin.fiscalSettings.save')}
          </Button>
        </div>
      </form>
      {activating && !stale && <OpenapiActivationDialog setup={setup} storage={activating === 'storageActivate'}
        busy={busy} onClose={() => setActivating(null)} onConfirm={email => void check(activating, email)} />}
    </>
  );
}

export function AdminFiscalSettingsPage() {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: setupKey,
    queryFn: PlatformIssuanceApi.setup,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const setup = query.data;
  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.adminFiscalSettings')}
        description={t('admin.fiscalSettings.description')}
        crumbs="auto"
        action={<Button asChild variant="outline" className="min-h-11">
          <Link to="/app/admin/billing"><Receipt className="size-4" aria-hidden="true" />{t('admin.fiscalSettings.invoices')}</Link>
        </Button>}
      />
      {query.isLoading ? <SkeletonLine lines={8} label={t('admin.fiscalSettings.loading')} />
        : !setup ? <ErrorState title={t('admin.fiscalSettings.loadError')} onRetry={() => void query.refetch()} />
        : <>
          <Alert variant={setup.sandbox ? 'info' : 'warning'} icon={setup.sandbox ? FlaskConical : undefined}
            title={t(setup.sandbox ? 'admin.fiscalSettings.sandbox' : 'admin.fiscalSettings.live')}>
            {t(setup.sandbox ? 'admin.fiscalSettings.sandboxHint' : 'admin.fiscalSettings.liveHint')}
          </Alert>
          <FiscalSettingsForm setup={setup} refresh={async () => (await query.refetch({ throwOnError: true })).data!} />
        </>}
    </div>
  );
}
