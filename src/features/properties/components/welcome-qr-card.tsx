import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Loader2, Printer, QrCode, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ManualHint } from '@/components/shared/manual-hint';
import { OverviewActions, OverviewCard, QUIET_ACTION } from '@/components/shared/overview-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getProblemMessage } from '@/lib/api-errors';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { openQrPrintSheet, useQrDataUrl } from '@/lib/qr-print-sheet';
import { useCreateWelcomeLink, useRotateWelcomeLink, useWelcomeLink } from '@/queries/welcome';

const COPIED_FEEDBACK_MS = 2_000;

interface WelcomeQrCardProps {
  propertyId: string;
  propertyName: string;
}

const QR_BOX = 'size-[7.5rem] shrink-0 rounded-md border border-[var(--stone-300)] bg-white p-1.5 max-md:size-24';

export function WelcomeQrCard({ propertyId, propertyName }: WelcomeQrCardProps) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const { flags } = useFeatureFlags();
  const link = useWelcomeLink(propertyId);
  const create = useCreateWelcomeLink(propertyId);
  const rotate = useRotateWelcomeLink(propertyId);
  const [copied, setCopied] = useState(false);
  const [confirmRenew, setConfirmRenew] = useState(false);

  const active = link.data?.active === true;
  const url = active ? (link.data?.url ?? '') : '';
  const image = useQrDataUrl(url);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error(t('property.detail.welcomeQr.copyFailed'));
    }
  };

  const print = () => {
    if (!image) return;
    const italian = i18n.getFixedT('it');
    const english = i18n.getFixedT('en');
    const opened = openQrPrintSheet({
      title: `${italian('property.detail.welcomeQr.signTitle')} · ${english('property.detail.welcomeQr.signTitle')}`,
      lines: [italian('property.detail.welcomeQr.signLine'), english('property.detail.welcomeQr.signLine')],
      image,
    });
    if (!opened) toast.error(t('property.detail.welcomeQr.popupBlocked'));
  };

  const openRenew = () => {
    rotate.reset();
    setConfirmRenew(true);
  };

  const renew = async () => {
    await rotate.mutateAsync();
    setCopied(false);
    toast.success(t('property.detail.welcomeQr.renewDone'));
  };

  let body: ReactNode;
  if (link.isPending) {
    body = (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status" data-testid="welcome-qr-loading">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t('property.detail.welcomeQr.loading')}
      </p>
    );
  } else if (link.isError) {
    body = (
      <Alert
        variant="danger"
        data-testid="welcome-qr-error"
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => void link.refetch()}>
            {t('property.detail.welcomeQr.retry')}
          </Button>
        }
      >
        {getProblemMessage(link.error, t) ?? t('property.detail.welcomeQr.loadError')}
      </Alert>
    );
  } else if (!active) {
    body = (
      <div className="space-y-3" data-testid="welcome-qr-none">
        <p className="flex items-center gap-2 text-sm text-foreground/70">
          <QrCode aria-hidden="true" className="size-4 shrink-0" />
          {t('property.detail.welcomeQr.none')}
        </p>
        {create.isError ? (
          <p className="text-sm text-destructive" role="alert" data-testid="welcome-qr-create-error">
            {getProblemMessage(create.error, t) ?? t('property.detail.welcomeQr.createFailed')}
          </p>
        ) : null}
        <Button type="button" variant="ink" size="sm" loading={create.isPending} onClick={() => create.mutate()} data-testid="welcome-qr-create">
          <QrCode aria-hidden="true" className="size-4" />
          {t('property.detail.welcomeQr.create')}
        </Button>
      </div>
    );
  } else if (url === '') {
    body = (
      <Alert variant="warning" data-testid="welcome-qr-no-address">
        {t('property.detail.welcomeQr.noAddress')}
      </Alert>
    );
  } else {
    const picture = image ? (
      <img src={image} alt={t('property.detail.welcomeQr.qrAlt', { name: propertyName })} className={QR_BOX} data-testid="welcome-qr-image" />
    ) : (
      <div className={cn(QR_BOX, 'bg-muted motion-safe:animate-pulse')} aria-hidden="true" />
    );
    const copyButton = (
      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => void copy()} data-testid="welcome-qr-copy">
        {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
        {copied ? t('property.detail.welcomeQr.copied') : t('property.detail.welcomeQr.copy')}
      </Button>
    );
    const printButton = (
      <Button type="button" variant="outline" size="sm" onClick={print} disabled={!image} data-testid="welcome-qr-print">
        <Printer aria-hidden="true" className="size-4" />
        {t('property.detail.welcomeQr.print')}
      </Button>
    );
    const renewButton = (
      <Button type="button" variant="ghost" size="sm" className={cn(QUIET_ACTION, 'max-md:col-span-2')} onClick={openRenew} data-testid="welcome-qr-renew">
        <RefreshCw aria-hidden="true" className="size-4" />
        {t('property.detail.welcomeQr.renew')}
      </Button>
    );
    body = phone ? (
      <div className="space-y-2" data-testid="welcome-qr-active">
        <div className="flex items-center gap-2">
          {picture}
          <p className="min-w-0 break-all text-[0.8125rem]" data-testid="welcome-qr-link">{url.replace(/^https?:\/\//, '')}</p>
        </div>
        <OverviewActions pair>
          {copyButton}
          {printButton}
          {renewButton}
        </OverviewActions>
      </div>
    ) : (
      <div className="space-y-3.5" data-testid="welcome-qr-active">
        <div className="flex items-start gap-3">
          {picture}
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[0.8125rem]">{t(flags.guestPortal ? 'property.detail.welcomeQr.introPortal' : 'property.detail.welcomeQr.intro')}</p>
            <div className="space-y-1">
              <Label htmlFor="welcome-qr-link" className="text-[0.8125rem]">{t('property.detail.welcomeQr.linkLabel')}</Label>
              <div className="flex items-center gap-2">
                <Input id="welcome-qr-link" readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="h-11 min-w-0" data-testid="welcome-qr-link" />
                {copyButton}
              </div>
            </div>
            <OverviewActions>
              {printButton}
              {renewButton}
            </OverviewActions>
          </div>
        </div>
        <p className="text-xs text-foreground/70">{t('property.detail.welcomeQr.renewNote')}</p>
      </div>
    );
  }

  return (
    <OverviewCard
      title={t('property.detail.welcomeQr.title')}
      hint={
        <ManualHint page="immobili" anchor="stampare-il-qr-di-benvenuto" title={t('property.detail.welcomeQr.title')}>
          {t('property.detail.welcomeQr.description')}
        </ManualHint>
      }
      data-testid="welcome-qr-card"
    >
      {body}
      <ConfirmationDialog
        open={confirmRenew}
        onOpenChange={setConfirmRenew}
        title={t('property.detail.welcomeQr.renewTitle')}
        description={t('property.detail.welcomeQr.renewDescription')}
        confirmLabel={t('property.detail.welcomeQr.renewConfirm')}
        variant="destructive"
        consequences={[t('property.detail.welcomeQr.renewConsequence')]}
        onConfirm={renew}
        isLoading={rotate.isPending}
      >
        {rotate.isError ? (
          <p className="text-sm text-destructive" role="alert" data-testid="welcome-qr-renew-error">
            {getProblemMessage(rotate.error, t) ?? t('property.detail.welcomeQr.renewFailed')}
          </p>
        ) : null}
      </ConfirmationDialog>
    </OverviewCard>
  );
}
