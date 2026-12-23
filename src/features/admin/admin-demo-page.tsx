import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { AdminApi, type DemoEnvironmentStatus, type DemoVerificationResult } from '@/api/admin.api';
import { formatStayDate, parseStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { SettingsNotice } from './components/settings-notice';

const DEMO_KEY = ['admin', 'demo'] as const;
const fact = 'flex items-center gap-2 max-md:justify-between';
const wide = 'w-full max-md:min-h-12 pointer-coarse:min-h-11';

function problemDetail(error: unknown): string | null {
  if (!isAxiosError(error)) return null;
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === 'string' && detail.length > 0 ? detail : null;
}

export function AdminDemoPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [orgId, setOrgId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [removeUnpublished, setRemoveUnpublished] = useState(false);

  const status = useQuery({
    queryKey: DEMO_KEY,
    queryFn: () => AdminApi.getDemoStatus(),
  });
  const orgs = useQuery({
    queryKey: [...DEMO_KEY, 'orgs'],
    queryFn: () => AdminApi.listDemoOrgs(),
    enabled: status.data?.available === true,
  });

  function remember(next: DemoEnvironmentStatus) {
    queryClient.setQueryData(DEMO_KEY, next);
  }

  const enable = useMutation({
    mutationFn: (enabled: boolean) => AdminApi.setDemoEnabled(enabled),
    onSuccess: (next) => {
      setActionError(null);
      remember(next);
    },
    onError: (error) => setActionError(problemDetail(error) ?? t('admin.demo.actionError')),
  });

  const apply = useMutation({
    mutationFn: () => AdminApi.applyDemoCompliance(orgId),
    onSuccess: async (result) => {
      setActionError(null);
      setNotice(t('admin.demo.applyDone', { published: result.published, filled: result.filled }));
      await queryClient.invalidateQueries({ queryKey: DEMO_KEY });
    },
    onError: (error) => setActionError(problemDetail(error) ?? t('admin.demo.actionError')),
  });

  const verification = useMutation({
    mutationFn: () => AdminApi.addDemoVerification(orgId),
    onSuccess: (result) => {
      setActionError(null);
      if (result.status === 'created') setNotice(verificationNotice(result));
      else setActionError(t(result.status === 'no_stay' ? 'admin.demo.verificationNoStay' : 'admin.demo.verificationPhotosOff'));
    },
    onError: (error) => setActionError(problemDetail(error) ?? t('admin.demo.actionError')),
  });

  function verificationNotice(result: DemoVerificationResult): string {
    return t('admin.demo.verificationDone', {
      property: result.propertyName ?? '',
      date: formatStayDate(parseStayDate(result.checkInDate), i18n.language),
    });
  }

  const reset = useMutation({
    mutationFn: () => AdminApi.resetDemoShowcase(orgId, confirmation, removeUnpublished),
    onSuccess: async (result) => {
      setActionError(null);
      setConfirmation('');
      setRemoveUnpublished(false);
      setNotice(t('admin.demo.resetDone', { created: result.created, removed: result.removed }));
      await queryClient.invalidateQueries({ queryKey: DEMO_KEY });
    },
    onError: (error) => setActionError(problemDetail(error) ?? t('admin.demo.actionError')),
  });

  const data = status.data;
  const busy = enable.isPending || apply.isPending || verification.isPending || reset.isPending;
  const selectedOrg = orgs.data?.find(org => org.id === orgId);
  const canAct = Boolean(data?.available && data.enabled && selectedOrg && !orgs.isError) && !busy;
  function refresh() {
    void status.refetch();
    if (status.data?.available) void orgs.refetch();
  }

  function clearFeedback() {
    setNotice(null);
    setActionError(null);
    setConfirmation('');
    setRemoveUnpublished(false);
  }

  return (
    <div className="space-y-5 max-md:space-y-3">
      <PageHeader title={t('admin.demo.title')} description={t('admin.demo.description')} phoneActions={<></>}
        action={<Button type="button" variant="outline" className="min-h-11" disabled={status.isFetching} onClick={refresh}>
          <RefreshCw className="size-4" aria-hidden="true" />{t('admin.dashboard.refresh')}
        </Button>} />

      {status.isLoading ? <SkeletonLine lines={5} label={t('admin.demo.statusTitle')} /> : null}
      {status.isError ? <ErrorState title={t('admin.demo.loadError')} onRetry={() => void status.refetch()} /> : null}

      {data && !data.available ? (
        <PanelSection level={2} title={t('admin.demo.unavailableTitle')}>
          <p className="text-sm text-muted-foreground">{t('admin.demo.unavailable')}</p>
        </PanelSection>
      ) : null}

      {data?.available ? <>
        <PanelSection level={2} title={t('admin.demo.statusTitle')}>
          <dl className="grid gap-x-3.5 gap-y-1.5 text-sm md:grid-cols-2 md:gap-y-3">
            <div className={fact}>
              <dt className="max-md:text-muted-foreground">{t('admin.demo.mode')}</dt>
              <dd className="flex items-center gap-2.5">
                <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold', data.enabled ? 'border-success-border bg-success-soft text-success-foreground' : 'bg-muted')}>
                  {data.enabled && <Check className="size-3" aria-hidden="true" />}{t(data.enabled ? 'admin.demo.on' : 'admin.demo.off')}
                </span>
                <Switch checked={data.enabled} disabled={busy} aria-label={t('admin.demo.mode')} onCheckedChange={(next) => { clearFeedback(); enable.mutate(next); }} />
              </dd>
            </div>
            {([
              [t('admin.demo.templateLabel'), data.templateVersion],
              [t('admin.demo.lastResetLabel'), data.lastResetAt ? new Date(data.lastResetAt).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' }) : t('admin.demo.neverReset')],
              [t('admin.demo.showcaseLabel'), data.showcaseProperties],
            ] as const).map(([label, value]) => (
              <div key={label} className={fact}>
                <dt className="max-md:text-muted-foreground">{label}<span className="max-md:hidden">:</span></dt><dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">{t('admin.staff.scope')}</p>
          <Button type="button" variant="outline" className="min-h-12 w-full md:hidden" disabled={status.isFetching} onClick={refresh}>
            <RefreshCw className="size-4" aria-hidden="true" />{t('admin.dashboard.refresh')}
          </Button>
        </PanelSection>

        <PanelSection level={2} title={t('admin.demo.orgLabel')}>
          <Field label={t('admin.demo.orgLabel')} hint={orgs.isError ? undefined : t(selectedOrg ? 'admin.demo.orgHint' : 'admin.staff.onlyOrg')}>
            <select id="demo-org" value={orgId} disabled={busy || orgs.isPending || orgs.isError}
              className="min-h-11 w-full rounded-md border border-input bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
              onChange={(event) => { clearFeedback(); setOrgId(event.target.value); }}>
              <option value="">{t('admin.demo.orgPlaceholder')}</option>
              {(orgs.data ?? []).map((org) => <option key={org.id} value={org.id}>{org.name} ({org.slug})</option>)}
            </select>
          </Field>
          {orgs.isError && (
            <SettingsNotice tone="danger" action={<Button type="button" variant="outline" size="sm" className="text-foreground pointer-coarse:min-h-11" onClick={() => void orgs.refetch()}>{t('shared.errorState.retry')}</Button>}>
              {t('admin.staff.orgError')}
            </SettingsNotice>
          )}
          {notice ? <SettingsNotice tone="success">{notice}</SettingsNotice> : null}
          {actionError ? <SettingsNotice tone="danger">{actionError}</SettingsNotice> : null}
        </PanelSection>

        <PanelSection level={2} title={t('admin.demo.apply')}>
          <p className="text-[13px]">{t('admin.demo.applyHelp')}</p>
          <Button type="button" size="sm" variant="ink" className={wide} disabled={!canAct} loading={apply.isPending} onClick={() => { clearFeedback(); apply.mutate(); }}>
            {t(apply.isPending ? 'admin.demo.applying' : 'admin.demo.apply')}
          </Button>
        </PanelSection>

        <PanelSection level={2} title={t('admin.demo.verificationTitle')}>
          <p className="text-[13px]">{t('admin.demo.verificationHelp')}</p>
          <Button type="button" size="sm" variant="outline" className={wide} disabled={!canAct} loading={verification.isPending} onClick={() => { clearFeedback(); verification.mutate(); }}>
            {t(verification.isPending ? 'admin.demo.verificationCreating' : 'admin.demo.verification')}
          </Button>
        </PanelSection>

        <PanelSection level={2} title={t('admin.demo.reset')} testId="demo-reset">
          <p className="text-[13px]">{t('admin.demo.resetHelp')}</p>
          {selectedOrg && <p className="text-sm font-medium">{t('admin.staff.target')} · {selectedOrg.name} ({selectedOrg.slug})</p>}
          <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm pointer-coarse:min-h-11">
            <input type="checkbox" className="size-4.5 shrink-0 accent-(--ink-700)" checked={removeUnpublished} disabled={!canAct} onChange={(event) => setRemoveUnpublished(event.target.checked)} />
            {t('admin.demo.removeUnpublished')}
          </label>
          <Field label={t('admin.demo.confirmLabel')}>
            <Input value={confirmation} autoComplete="off" className="min-h-11" disabled={!canAct} placeholder={t('admin.demo.confirmPlaceholder')} onChange={(event) => setConfirmation(event.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 max-md:flex-col-reverse">
            <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={reset.isPending || (!confirmation && !removeUnpublished)} onClick={clearFeedback}>{t('admin.demo.cancel')}</Button>
            <Button type="button" size="sm" variant="danger-outline" className="max-md:min-h-12 pointer-coarse:min-h-11" data-testid="demo-reset-confirm" loading={reset.isPending}
              disabled={confirmation !== 'RESET' || !canAct} onClick={() => reset.mutate()}>
              {t(reset.isPending ? 'admin.demo.resetting' : 'admin.demo.reset')}
            </Button>
          </div>
        </PanelSection>

        <PanelSection level={2} title={t('admin.demo.scenariosTitle')}>
          <ul className="list-disc space-y-0.5 ps-5 text-[13px] wrap-anywhere">
            {data.scenarios.map((scenario) => <li key={scenario}>{scenario}</li>)}
          </ul>
        </PanelSection>
      </> : null}
    </div>
  );
}
