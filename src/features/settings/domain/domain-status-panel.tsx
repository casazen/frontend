import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Clock, Info } from 'lucide-react';
import { DnsInstructionsPanel } from './dns-instructions-panel';
import { Button } from '@/components/ui/button';
import type { OrgDomainConfig } from '@/types/domain.types';
import { DomainStatusBadge } from './domain-status-badge';
import { describeDomainIssue, getDomainState, type DomainState } from './domain-state';

interface DomainStatusPanelProps {
  config: OrgDomainConfig;
  verifying: boolean;
  onVerify: () => void;
}

const ICONS: Record<DomainState, typeof Clock> = {
  verified: CheckCircle2,
  waitingDns: Clock,
  activating: Info,
  failed: AlertCircle,
};

const TONES: Record<DomainState, string> = {
  verified: 'border-green-600/40 bg-green-50 text-green-900 dark:bg-green-950/30 dark:text-green-200',
  waitingDns: 'border-amber-600 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
  activating: 'border-border bg-muted/40',
  failed: 'border-destructive/50 bg-destructive/5 text-destructive',
};

function formatDateTime(value: string | null | undefined, locale: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

export function DomainStatusPanel({ config, verifying, onVerify }: DomainStatusPanelProps) {
  const { t, i18n } = useTranslation();
  const status = config.status;
  const state = getDomainState(config.domainVerificationStatus, status?.detail);
  const Icon = ICONS[state];
  const explanation = describeDomainIssue(status?.detail, status?.message, t);
  const checkedAt = formatDateTime(status?.checkedAt, i18n.language);
  const verifiedAt = formatDateTime(status?.verifiedAt, i18n.language);

  return (
    <section
      aria-labelledby="domain-dns-title"
      className="min-w-0 overflow-hidden rounded-lg border bg-card"
      data-testid="domain-status-panel"
      data-state={state}
    >
      <h2 id="domain-dns-title" className="border-b border-border/60 px-4 py-4 text-base font-semibold sm:px-5">
        {t('domain.dns.title')}
      </h2>
      {config.dnsInstructions && <DnsInstructionsPanel instructions={config.dnsInstructions} detail={status?.detail} />}
      <div className="space-y-3 border-t px-4 py-4 sm:px-5">
      <div className={`flex items-start gap-3 rounded-md border p-3 ${TONES[state]}`} role={state === 'failed' ? 'alert' : 'status'}>
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className={state === 'waitingDns' && explanation ? 'sr-only' : 'font-medium'} data-testid="domain-state-title">
            {t(`domain.stateTitle.${state}`)}
          </p>
          <p className="text-sm" data-testid="domain-state-description">
            {state === 'verified' ? t('domain.stateDescription.verified') : (explanation ?? t(`domain.stateDescription.${state}`))}
          </p>
          {state === 'verified' && explanation && (
            <p className="text-xs opacity-80" data-testid="domain-verified-note">
              {explanation}
            </p>
          )}
        </div>
      </div>

      {status && !status.activationAvailable && (
        <p
          className="rounded-md border border-dashed p-3 text-sm text-muted-foreground"
          data-testid="domain-activation-unavailable"
        >
          {t('domain.activationUnavailable')}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <DomainStatusBadge status={config.domainVerificationStatus} detail={status?.detail} />
        {state !== 'verified' && (
          <Button
            type="button"
            variant="outline"
            className="order-last min-h-11"
            data-testid="verify-domain-button"
            disabled={verifying}
            onClick={onVerify}
          >
            {verifying ? t('domain.settings.verifying') : t('domain.settings.verify')}
          </Button>
        )}
        <dl className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">
          <div data-testid="domain-last-check">
            <dt className="inline font-medium">{t('domain.lastCheck')}: </dt>
            <dd className="inline">{checkedAt ?? t('domain.neverChecked')}</dd>
          </div>
          {state === 'verified' && verifiedAt && (
            <div data-testid="domain-verified-at">
              <dt className="inline font-medium">{t('domain.verifiedAt')}: </dt>
              <dd className="inline">{verifiedAt}</dd>
            </div>
          )}
          {status && (
            <div className="sm:col-span-2" data-testid="domain-auto-check">
              {status.autoCheckActive ? t('domain.autoCheck.active') : t('domain.autoCheck.stopped')}
            </div>
          )}
        </dl>
      </div>
      </div>
    </section>
  );
}
