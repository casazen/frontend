import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { PlatformHealthApi, type PlatformHealthCheck } from '@/api/platform-health.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

interface Props {
  check: PlatformHealthCheck;
  label: string;
  onCheck: () => Promise<PlatformHealthCheck | undefined>;
}

export function HealthGuidanceDialog({ check, label, onCheck }: Props) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const [open, setOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  const [snapshot, setSnapshot] = useState(check);
  const recheck = useMutation({ mutationFn: onCheck, retry: false });
  const advice = useMutation({
    mutationFn: (signal: AbortSignal) =>
      PlatformHealthApi.guidance(check.name, i18n.language.startsWith('en') ? 'en' : 'it', signal),
    retry: false,
    onSuccess: (result) => {
      if (result.outcome === 'resolved') recheck.mutate();
    },
  });
  useEffect(() => () => request.current?.abort(), []);

  function generate() {
    request.current?.abort();
    request.current = new AbortController();
    setSnapshot(check);
    recheck.reset();
    advice.mutate(request.current.signal);
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) generate();
    else {
      request.current?.abort();
      advice.reset();
      recheck.reset();
    }
  }

  if (!open && check.status === 'healthy') return null;
  const result = advice.data;
  const resolved = check.status === 'healthy' || result?.outcome === 'resolved' || recheck.data?.status === 'healthy';
  const changed = check.status !== snapshot.status || check.description !== snapshot.description;
  const unavailable = isAxiosError(advice.error) && advice.error.response?.status === 429
    ? 'rateLimited' : result?.outcome === 'notConfigured' || result?.outcome === 'budgetExceeded'
      ? result.outcome : 'unavailable';
  const configureAi = !resolved && unavailable === 'notConfigured';
  const showBilling = !resolved && check.name === 'einvoicing' && flags.platformFiscalAutomation;

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="min-h-11" aria-label={t('admin.integrations.guidance.forService', { service: label })}>
          <Sparkles className="size-4" aria-hidden />
          {t('admin.integrations.guidance.action')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl sm:max-h-[90dvh] sm:overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6">{t('admin.integrations.guidance.title', { service: label })}</DialogTitle>
          <DialogDescription>{t('admin.integrations.guidance.note')}</DialogDescription>
        </DialogHeader>
        <div aria-live="polite" className="space-y-4 text-sm leading-relaxed [overflow-wrap:anywhere]">
          {resolved ? (
            <Alert variant="success" title={t('admin.integrations.guidance.resolved')} />
          ) : changed ? (
            <Alert variant="warning" title={t('admin.integrations.guidance.changed')} />
          ) : advice.isPending ? (
            <div role="status" className="space-y-3">
              <p>{t('admin.integrations.guidance.loading')}</p>
              <SkeletonLine lines={3} label={t('admin.integrations.guidance.loading')} />
            </div>
          ) : result?.outcome === 'generated' ? (
            <>
              <p className="font-medium">{result.summary}</p>
              <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary-text">
                {result.steps.map((step, index) => <li key={index} className="pl-1">{step}</li>)}
              </ol>
              <div className="space-y-1 rounded-lg bg-muted/60 p-3">
                <h3 className="font-semibold">{t('admin.integrations.guidance.verify')}</h3>
                <p>{result.verification}</p>
              </div>
            </>
          ) : (
            <Alert variant="warning" title={t(`admin.integrations.guidance.${unavailable}`)} />
          )}
          {!resolved && (changed || (!advice.isPending && result?.outcome !== 'generated' && unavailable === 'unavailable')) && (
            <Button type="button" variant="outline" disabled={advice.isPending} onClick={generate}>{t('admin.integrations.guidance.retry')}</Button>
          )}
          {configureAi || showBilling ? (
            <Link to={configureAi ? '/app/admin/ai' : '/app/admin/settings/invoicing'} className="inline-flex min-h-11 items-center gap-2 rounded font-medium text-primary-text hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {configureAi ? t('admin.integrations.guidance.configure') : t('nav.adminFiscalSettings')}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : null}
          {recheck.isError || (recheck.isSuccess && !recheck.data) ? (
            <p role="alert">{t('admin.integrations.health.loadError')}</p>
          ) : recheck.isSuccess && !resolved && !changed ? (
            <p role="status">{t('admin.integrations.guidance.persists')}</p>
          ) : null}
        </div>
        <DialogFooter className="gap-y-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => changeOpen(false)}>{t('shared.close')}</Button>
          {!resolved && (
            <Button type="button" className="min-h-11" onClick={() => recheck.mutate()} disabled={recheck.isPending || advice.isPending}>
              <RefreshCw className="size-4" aria-hidden />
              {t('admin.integrations.guidance.recheck')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
