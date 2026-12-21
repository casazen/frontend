import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { AdminApi, type DemoEnvironmentStatus, type DemoVerificationResult } from '@/api/admin.api';
import { formatStayDate, parseStayDate } from '@/lib/stay-dates';

const DEMO_KEY = ['admin', 'demo'] as const;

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
  const [resetOpen, setResetOpen] = useState(false);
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
      setResetOpen(false);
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
  function clearFeedback() {
    setNotice(null);
    setActionError(null);
    setConfirmation('');
    setRemoveUnpublished(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.demo.title')} description={t('admin.demo.description')} />

      {status.isError ? (
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-destructive">{t('admin.demo.loadError')}</p>
            <Button variant="outline" size="sm" onClick={() => status.refetch()}>
              {t('admin.demo.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {data && !data.available ? (
        <Card>
          <CardContent className="space-y-2 py-6">
            <h2 className="text-lg font-semibold">{t('admin.demo.unavailableTitle')}</h2>
            <p className="text-muted-foreground">{t('admin.demo.unavailable')}</p>
          </CardContent>
        </Card>
      ) : null}

      {data?.available ? (
        <Card>
          <CardContent className="space-y-3 py-4">
            <h2 className="text-sm font-semibold">{t('admin.staff.scope')}</h2>
            <label className="flex min-h-11 items-center gap-3 font-medium">
              <input
                type="checkbox"
                checked={data.enabled}
                disabled={busy}
                onChange={(event) => { clearFeedback(); enable.mutate(event.target.checked); }}
              />
              <span>{data.enabled ? t('admin.demo.enabled') : t('admin.demo.disabled')}</span>
            </label>

            <p className="text-sm text-muted-foreground">
              {t('admin.demo.template', { version: data.templateVersion })}
              {' · '}
              {data.lastResetAt
                ? t('admin.demo.lastReset', {
                    when: new Date(data.lastResetAt).toLocaleString(i18n.language),
                  })
                : t('admin.demo.neverReset')}
              {' · '}
              {t('admin.demo.showcaseCount', { count: data.showcaseProperties })}
            </p>

            <div className="space-y-2 border-t pt-4">
              <label className="text-sm font-medium" htmlFor="demo-org">
                {t('admin.demo.orgLabel')}
              </label>
              <select
                id="demo-org"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={orgId}
                disabled={busy || orgs.isPending || orgs.isError}
                onChange={(event) => { clearFeedback(); setOrgId(event.target.value); }}
              >
                <option value="">{t('admin.demo.orgPlaceholder')}</option>
                {(orgs.data ?? []).map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.slug})
                  </option>
                ))}
              </select>
            </div>

            {orgs.isError && <p role="alert">{t('admin.staff.orgError')} <Button variant="outline" onClick={() => void orgs.refetch()}>{t('admin.dashboard.refresh')}</Button></p>}
            <details open>
              <summary className="min-h-11 cursor-pointer text-sm font-medium">{t('admin.demo.scenariosTitle')} · {data.scenarios.length}</summary>
              <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                {data.scenarios.map((scenario) => (
                  <li key={scenario} className="min-w-0 wrap-anywhere">{scenario}</li>
                ))}
              </ul>
            </details>
            {!selectedOrg && !orgs.isError && <p className="text-sm text-muted-foreground">{t('admin.staff.onlyOrg')}</p>}
            {selectedOrg && <>
              <div className="flex flex-wrap gap-3">
                <Button disabled={!canAct} loading={apply.isPending} onClick={() => { clearFeedback(); apply.mutate(); }}>
                  {apply.isPending ? t('admin.demo.applying') : t('admin.demo.apply')}
                </Button>
                <Button variant="outline" disabled={!canAct} loading={verification.isPending} onClick={() => { clearFeedback(); verification.mutate(); }}>
                  {verification.isPending ? t('admin.demo.verificationCreating') : t('admin.demo.verification')}
                </Button>
                <Button variant="outline" disabled={!canAct} onClick={() => { clearFeedback(); setResetOpen(true); }}>
                  {t('admin.demo.reset')}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">{t('admin.demo.applyHelp')}</p>
              <p className="text-sm text-muted-foreground">{t('admin.demo.verificationHelp')}</p>
              <p className="text-sm text-muted-foreground">{t('admin.demo.resetHelp')}</p>
            </>}

            {notice ? <p role="status" className="rounded-lg bg-success-soft p-3 text-sm text-success-foreground">{notice}</p> : null}
            {actionError && !resetOpen ? <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-foreground">{actionError}</p> : null}
          </CardContent>
        </Card>
      ) : null}

      {resetOpen ? (
        <Dialog open onOpenChange={(open) => !open && !reset.isPending && setResetOpen(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.demo.reset')}</DialogTitle>
              <DialogDescription>{t('admin.demo.resetHelp')}</DialogDescription>
            </DialogHeader>
            <p className="text-sm font-medium">{t('admin.staff.target')} · {selectedOrg?.name} ({selectedOrg?.slug})</p>
            {actionError && <p role="alert" className="text-sm text-danger-foreground">{actionError}</p>}
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={removeUnpublished}
                onChange={(event) => setRemoveUnpublished(event.target.checked)}
              />
              {t('admin.demo.removeUnpublished')}
            </label>
            <label className="space-y-2 text-sm">
              <span>{t('admin.demo.confirmLabel')}</span>
              <Input
                value={confirmation}
                placeholder={t('admin.demo.confirmPlaceholder')}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </label>
            <DialogFooter>
              <Button variant="outline" disabled={reset.isPending} onClick={() => setResetOpen(false)}>
                {t('admin.demo.cancel')}
              </Button>
              <Button
                variant="destructive"
                data-testid="demo-reset-confirm"
                loading={reset.isPending}
                disabled={confirmation !== 'RESET' || !canAct}
                onClick={() => reset.mutate()}
              >
                {reset.isPending ? t('admin.demo.resetting') : t('admin.demo.reset')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
