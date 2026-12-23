import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { RefreshCw, Settings2 } from 'lucide-react';
import { PlatformHealthApi, type PlatformHealthCheck } from '@/api/platform-health.api';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { SettingsActionCard } from './settings-action-card';
import { SettingsNotice } from './settings-notice';

interface Props {
  check: PlatformHealthCheck;
  label: string;
  onCheck: () => Promise<PlatformHealthCheck | undefined>;
  onClose: () => void;
}

/** What to do about a service that does not work, asked to the AI when the card opens and never again by itself: each answer is paid. */
export function HealthGuidanceCard({ check, label, onCheck, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const request = useRef<AbortController | null>(null);
  const [snapshot, setSnapshot] = useState(check);
  const recheck = useMutation({ mutationFn: onCheck, retry: false });
  const { mutate: ask, ...advice } = useMutation({
    mutationFn: (signal: AbortSignal) =>
      PlatformHealthApi.guidance(check.name, i18n.language.startsWith('en') ? 'en' : 'it', signal),
    retry: false,
    onSuccess: (result) => {
      if (result.outcome === 'resolved') recheck.mutate();
    },
  });
  useEffect(() => {
    request.current = new AbortController();
    ask(request.current.signal);
    return () => request.current?.abort();
  }, [ask]);

  function askAgain() {
    request.current?.abort();
    request.current = new AbortController();
    setSnapshot(check);
    recheck.reset();
    ask(request.current.signal);
  }

  const result = advice.data;
  const waiting = advice.isPending || advice.isIdle;
  const resolved = check.status === 'healthy' || result?.outcome === 'resolved' || recheck.data?.status === 'healthy';
  const changed = check.status !== snapshot.status || check.description !== snapshot.description;
  const unavailable = isAxiosError(advice.error) && advice.error.response?.status === 429
    ? 'rateLimited' : result?.outcome === 'notConfigured' || result?.outcome === 'budgetExceeded'
      ? result.outcome : 'unavailable';
  const mayAskAgain = !resolved && (changed || (!waiting && result?.outcome !== 'generated' && unavailable === 'unavailable'));
  const configureAi = !resolved && !waiting && unavailable === 'notConfigured';
  const showBilling = !resolved && check.name === 'einvoicing' && flags.platformFiscalAutomation;

  return (
    <SettingsActionCard title={t('admin.integrations.guidance.title', { service: label })} description={t('admin.integrations.guidance.note')} onClose={onClose}
      footer={<>
        {!resolved && (
          <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" onClick={() => recheck.mutate()} disabled={recheck.isPending || waiting}>
            {t('admin.integrations.guidance.recheck')}
          </Button>
        )}
        {mayAskAgain && (
          <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" disabled={waiting} onClick={askAgain}>
            <RefreshCw className="size-4" aria-hidden="true" />{t('admin.integrations.guidance.retry')}
          </Button>
        )}
        {(configureAi || showBilling) && (
          <Button asChild size="sm" variant="ghost" className="text-primary-text max-md:min-h-12 max-md:border max-md:border-input pointer-coarse:min-h-11">
            <Link to={configureAi ? '/app/admin/ai' : '/app/admin/settings/invoicing'}>
              <Settings2 className="size-4" aria-hidden="true" />{configureAi ? t('admin.integrations.guidance.configure') : t('nav.adminFiscalSettings')}
            </Link>
          </Button>
        )}
        <span className="flex-1 max-md:hidden" />
        <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" onClick={onClose}>{t('shared.close')}</Button>
      </>}>
      <div aria-live="polite" className="space-y-3 text-[13px] leading-relaxed [overflow-wrap:anywhere]">
        {resolved ? (
          <SettingsNotice tone="success">{t('admin.integrations.guidance.resolved')}</SettingsNotice>
        ) : changed ? (
          <SettingsNotice tone="warning">{t('admin.integrations.guidance.changed')}</SettingsNotice>
        ) : waiting ? (
          <div role="status" className="space-y-3">
            <p>{t('admin.integrations.guidance.loading')}</p>
            <SkeletonLine lines={3} label={t('admin.integrations.guidance.loading')} />
          </div>
        ) : result?.outcome === 'generated' ? (
          <>
            <p className="font-medium">{result.summary}</p>
            <ol className="list-decimal space-y-1.5 ps-5">
              {result.steps.map((step, index) => <li key={index} className="ps-1">{step}</li>)}
            </ol>
            <div className="rounded-lg bg-surface-2 px-3 py-2">
              <p className="font-semibold">{t('admin.integrations.guidance.verify')}</p>
              <p>{result.verification}</p>
            </div>
          </>
        ) : (
          <SettingsNotice tone="warning">{t(`admin.integrations.guidance.${unavailable}`)}</SettingsNotice>
        )}
        {recheck.isError || (recheck.isSuccess && !recheck.data) ? (
          <p role="alert">{t('admin.integrations.health.loadError')}</p>
        ) : recheck.isSuccess && !resolved && !changed ? (
          <p role="status">{t('admin.integrations.guidance.persists')}</p>
        ) : null}
        {check.description && !resolved ? (
          <details className="text-muted-foreground">
            <summary className="w-fit cursor-pointer rounded py-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">{t('admin.integrations.health.details')}</summary>
            <p className="pb-1">{check.description}</p>
          </details>
        ) : null}
      </div>
    </SettingsActionCard>
  );
}
