import type { ReactNode } from 'react';
import { Archive, CheckCircle2, CircleHelp, Globe, Hand, History, RefreshCw, XCircle, type LucideIcon } from 'lucide-react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { IconFact, IconFacts } from '@/components/shared/calm';
import { ManualHint } from '@/components/shared/manual-hint';
import { OverviewActions, OverviewCard, OverviewFact } from '@/components/shared/overview-card';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/shared/error-state';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { useConnectionHealth } from '@/queries/compliance-health';
import { useIstatCoverage } from '@/queries/use-istat-regions';
import type { ConnectionHealthLine, ConnectionHealthSender, ConnectionHealthState } from '@/types';
import type { ComplianceHandoffTopic } from '@/types/compliance-handoff.types';
import { ComplianceDrawerButton } from '../compliance-drawer/compliance-drawer-button';
import { CONNECTION_HEALTH_SECTION, describeHealthLine, formatRunTime, healthInstructionsKey, senderWizardPath } from '../lib/connection-health-model';
import { deadlineShown, regionShown } from '../lib/istat-coverage-model';
import { useIstatClaim } from '../lib/use-istat-claim';
import { IstatCoverageNotice } from './istat-coverage-notice';

const STATE_LOOK: Record<ConnectionHealthState, { icon: LucideIcon; tone: StatusTone }> = {
  Active: { icon: CheckCircle2, tone: 'success' },
  Inactive: { icon: XCircle, tone: 'danger' },
  Unknown: { icon: CircleHelp, tone: 'warning' },
  Manual: { icon: Hand, tone: 'neutral' },
};

function StatePill({ topic, state }: { topic: ComplianceHandoffTopic; state: ConnectionHealthState }) {
  const { t } = useTranslation();
  const { icon, tone } = STATE_LOOK[state];

  return (
    <StatusPill tone={tone} icon={state === 'Active' ? undefined : icon} data-testid={`connection-health-${topic}-state`}>
      {t(`connectionHealth.state.${state}`)}
    </StatusPill>
  );
}

/** Who sends, in the words of the row on a computer and in the few of the line on a phone. */
function senderText(sender: ConnectionHealthSender | null, short: boolean, t: TFunction): string {
  if (sender === null) return t('connectionHealth.sender.unknown');
  if (short) return t(`connectionHealth.card.senderShort.${sender}`);
  return t(sender === 'CasaZen' ? 'connectionHealth.card.direct' : `connectionHealth.sender.${sender}`);
}

interface HealthRowProps {
  topic: ComplianceHandoffTopic;
  title: string;
  line: ConnectionHealthLine;
  applies: boolean;
  propertyId: string;
  timeZone: string | undefined;
  wizardPath: string | null;
  detail?: string;
  cadence?: string;
  action?: ReactNode;
}

function HealthRow({ topic, title, line, applies, propertyId, timeZone, wizardPath, detail, cadence, action }: HealthRowProps) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const view = describeHealthLine(line, applies);
  const lastRun = view.lastRunAt ? formatRunTime(view.lastRunAt, i18n.language, timeZone) : '';
  const instructions = healthInstructionsKey(view);
  const failing = view.state === 'Inactive' || view.state === 'Unknown';
  const says = [cadence ?? (view.state === 'Manual' ? null : senderText(view.sender, false, t)), detail].filter(Boolean).join(' · ');
  // The action at the right of the row stands where the state would: only «Attivo» can go, the line already says who sends.
  const pill = view.state !== 'Active' || !action ? <StatePill topic={topic} state={view.state} /> : null;

  return (
    <li className="min-w-0 space-y-1.5 border-b border-border/70 py-1 max-md:border-b-0 max-md:py-0" data-testid={`connection-health-${topic}`} data-state={view.state}>
      {phone ? (
        <OverviewFact label={title}>{failing ? pill : topic === 'Istat' ? t(`connectionHealth.state.${view.state}`) : senderText(view.sender, true, t)}</OverviewFact>
      ) : (
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="break-words text-sm font-semibold">{title}</h3>
            {says ? <p className="break-words text-[0.8125rem] text-foreground/70" data-testid={`connection-health-${topic}-sender`}>{says}</p> : null}
          </div>
          {pill}
          {action}
        </div>
      )}
      {view.reasonCode ? <p className="text-[0.8125rem] text-foreground/70">{t(`connectionHealth.reason.${view.reasonCode}`)}</p> : null}
      {lastRun ? (
        <IconFacts>
          <IconFact icon={History} data-testid={`connection-health-${topic}-last-run`}>
            {t('connectionHealth.lastRun', { when: lastRun })}
          </IconFact>
        </IconFacts>
      ) : null}

      {view.needsAction ? (
        <div className="flex flex-wrap items-start gap-2" data-testid={`connection-health-${topic}-actions`}>
          {wizardPath ? (
            <Button asChild size="sm" variant="outline" className="max-md:w-full">
              <Link to={wizardPath} data-testid={`connection-health-${topic}-activate`}>
                {t('connectionHealth.activate')}
              </Link>
            </Button>
          ) : instructions ? (
            <p className="text-sm" data-testid={`connection-health-${topic}-instructions`}>
              {t(instructions)}
            </p>
          ) : null}
          {view.checkInChannelManager ? (
            <ComplianceDrawerButton target={{ topic, propertyId }} subject={title} className="min-h-11" testId={`connection-health-${topic}-verify`} />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function IstatSeeNoticeRow({ title }: { title: string }) {
  const { t } = useTranslation();

  return (
    <li className="min-w-0 border-b border-border/70 py-1 max-md:border-b-0 max-md:py-0" data-testid="connection-health-Istat" data-state="Unknown">
      <h3 className="break-words text-sm font-semibold max-md:font-normal max-md:text-foreground/70">{title}</h3>
      <p className="text-[0.8125rem] text-foreground/70" data-testid="connection-health-Istat-detail">{t('connectionHealth.istatSeeNotice')}</p>
    </li>
  );
}

/** «ISTAT · ROSS1000» and «Invio mensile», where the table of the regions says them. */
function useIstatRow(propertyId: string, enabled: boolean): { title: string; cadence?: string } {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const coverage = useIstatCoverage(propertyId, enabled && flags.octorateOnboarding === true).data;
  const plain = t('connectionHealth.card.Istat');
  if (!coverage?.applies) return { title: plain };
  const region = regionShown(coverage);
  const { kind } = deadlineShown(coverage);
  return {
    title: region.kind === 'named' ? `${plain} · ${region.system.toUpperCase()}` : plain,
    cadence: kind === 'toVerify' ? undefined : t(`connectionHealth.card.${kind}`),
  };
}

function CredentialsLine({ usable, archivePath }: { usable: boolean; archivePath: string }) {
  const { t } = useTranslation();

  if (usable) return null;

  return (
    <IconFacts>
      <IconFact icon={Archive} data-testid="connection-health-credentials">
        <Link to={archivePath} className="font-medium text-primary-text underline underline-offset-4" data-testid="connection-health-archive-link">
          {t('connectionHealth.archiveLink')}
        </Link>
      </IconFact>
    </IconFacts>
  );
}

interface ConnectionHealthPanelProps {
  propertyId: string;
  timeZone?: string;
  policeDetail?: string;
  policeAction?: ReactNode;
  extraRow?: ReactNode;
  children?: ReactNode;
}

export function ConnectionHealthPanel({ propertyId, timeZone, policeDetail, policeAction, extraRow, children }: ConnectionHealthPanelProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'property.read');
  const health = useConnectionHealth(propertyId, canRead);
  // The row of the ISTAT is computed from the state of the police connection alone (it says «Attivo» whatever the region): it may only say that the channel manager sends the ISTAT where the table does.
  const istatClaim = useIstatClaim(propertyId, { channelManagerSends: true, enabled: canRead });
  const istatText = useIstatRow(propertyId, canRead);
  const phone = useMediaQuery(PHONE_QUERY);
  if (!canRead) return null;

  const archivePath = `/app/short-rent/alloggiati/reports?${new URLSearchParams({ property: propertyId, tab: 'proofs' }).toString()}`;
  const outside = health.data?.applies === false && !health.isError;
  let body: ReactNode;

  if (health.isError) {
    body =
      getHttpStatus(health.error) === 404 ? (
        <p className="text-sm text-foreground/70" data-testid="connection-health-not-found">
          {t('connectionHealth.notFound')}
        </p>
      ) : (
        <ErrorState testId="connection-health-error" title={t('connectionHealth.loadError')} error={health.error} onRetry={() => void health.refetch()} />
      );
  } else if (health.isLoading || !health.data) {
    body = (
      <div role="status" aria-busy="true" data-testid="connection-health-loading" className="space-y-2">
        <span className="sr-only">{t('connectionHealth.loading')}</span>
        <Skeleton className="h-5 w-1/2 motion-reduce:animate-none" />
        <Skeleton className="h-5 w-2/3 motion-reduce:animate-none" />
      </div>
    );
  } else if (!health.data.applies) {
    body = (
      <StatusPill icon={Globe} className="self-start py-1 text-sm" data-testid="connection-health-outside">
        {t('connectionHealth.outsideItalyShort')}
      </StatusPill>
    );
  } else {
    const data = health.data;
    const wizardPath = senderWizardPath(propertyId, hasPermission);
    const istatRow = istatClaim !== 'seeNotice';
    const istatWorks = istatRow && data.istat.state === 'Active';
    body = (
      <>
        <p className="text-[0.8125rem]">{t('connectionHealth.intro')}</p>
        <ul className="space-y-3.5 max-md:space-y-1.5">
          <HealthRow
            topic="Alloggiati"
            title={t('connectionHealth.card.Alloggiati')}
            line={data.alloggiati}
            applies={data.applies}
            propertyId={propertyId}
            timeZone={timeZone}
            wizardPath={wizardPath}
            detail={policeDetail}
            action={policeAction}
          />
          {istatRow ? (
            <HealthRow topic="Istat" title={istatText.title} cadence={istatText.cadence} line={data.istat} applies={data.applies} propertyId={propertyId} timeZone={timeZone} wizardPath={wizardPath} />
          ) : (
            <IstatSeeNoticeRow title={istatText.title} />
          )}
        </ul>
        {/* What the region table says of the ISTAT of this property (E21/F01/US02/T01): whether the channel manager sends it, the deadline, the one thing to do next and the upload of the proof of the month. Behind the flag of the activation. */}
        {istatWorks ? extraRow : null}
        <IstatCoverageNotice propertyId={propertyId} showProof compact proofOnly={istatWorks} />
        {istatWorks ? null : extraRow}
        <CredentialsLine usable={data.credentialsUsable} archivePath={archivePath} />
        {phone && policeAction ? <OverviewActions>{policeAction}</OverviewActions> : null}
      </>
    );
  }

  return (
    <OverviewCard
      id={CONNECTION_HEALTH_SECTION}
      tabIndex={-1}
      className="scroll-mt-6 outline-none"
      title={t('connectionHealth.title')}
      hint={
        <ManualHint page="alloggiati-istat" anchor="chi-invia-i-dati-degli-ospiti" title={t('connectionHealth.title')}>
          {t(outside ? 'connectionHealth.outsideItaly' : 'connectionHealth.description')}
        </ManualHint>
      }
      aside={
        health.data && !health.isError && health.data.applies ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11"
            onClick={() => void health.refetch()}
            disabled={health.isFetching}
            title={t('connectionHealth.refresh')}
            aria-label={t('connectionHealth.refresh')}
            data-testid="connection-health-refresh"
          >
            <RefreshCw className={cn('size-4', health.isFetching && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
          </Button>
        ) : undefined
      }
      data-testid="connection-health-panel"
    >
      {body}
      {children}
    </OverviewCard>
  );
}
