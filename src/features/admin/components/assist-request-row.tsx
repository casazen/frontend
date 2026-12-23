import { ChartColumn, ClipboardList, Plug, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import { formatRelative } from '@/components/shared/timeline/timeline-time';
import { Button } from '@/components/ui/button';
import { isOnboardingPartKey, partTitleKey } from '@/lib/onboarding-parts';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { AdminAssistRequest } from '@/types/onboarding.types';
import { assistStatusView } from '../lib/assist-request-status';
import { assistRequestTitle } from '../lib/assist-request-title';

const CONTEXT_ICONS: Record<string, LucideIcon> = {
  panelPolice: ShieldCheck,
  panelIstat: ChartColumn,
  panelChannelAccess: Plug,
};

interface AssistRequestRowProps {
  request: AdminAssistRequest;
  now: number;
  primary: boolean;
  onOpen: (request: AdminAssistRequest, opener: HTMLElement) => void;
}

/**
 * One «Do it for me» request in the staff queue (E10/F03/US03/T03, NF-107, NF-15, UX-15): what help is asked with, in words, when, where it stands and the notes. The
 * identifiers, what to check and the actions are in its panel. On a phone the whole row opens it.
 */
export function AssistRequestRow({ request, now, primary, onOpen }: AssistRequestRowProps) {
  const { t, i18n } = useTranslation();
  const view = assistStatusView(request.status);
  const title = assistRequestTitle(request, t);
  const ContextIcon = CONTEXT_ICONS[request.context] ?? ClipboardList;
  const requestedAt = new Date(request.requestedAt);
  const valid = !Number.isNaN(requestedAt.getTime());
  const when = valid ? t('onboardingPlan.assist.row.requested', { date: formatRomeDateTime(request.requestedAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' }) }) : '';

  return (
    <li className="relative flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-5 py-3.5 last:border-b-0 max-md:px-3" data-testid={`assist-row-${request.id}`} data-status={request.status}>
      <div className="min-w-0 flex-1 space-y-0.5 text-[13px] text-muted-foreground">
        <p className="flex min-w-0 items-start gap-2 text-sm font-semibold text-foreground max-md:text-primary-text" data-testid="assist-row-title">
          <ContextIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" data-assist-context={request.context} />
          <span className="min-w-0 break-words">{title}</span>
        </p>
        <p data-testid="assist-row-when">
          {[request.propertyName, when, valid ? formatRelative(requestedAt, new Date(now), i18n.language) : null].filter(Boolean).join(' · ')}
        </p>
        {request.orgName || request.assignedToName ? (
          <p className="break-words" data-testid="assist-row-org">
            {[request.orgName, request.assignedToName ? t('onboardingPlan.assist.row.assignedTo', { name: request.assignedToName }) : null].filter(Boolean).join(' · ')}
          </p>
        ) : null}
        <p className="break-words" data-testid="assist-row-part">
          {isOnboardingPartKey(request.part) ? t('onboardingPlan.assist.row.part', { part: t(partTitleKey(request.part)) }) : t('onboardingPlan.assist.row.partUnknown')}
        </p>
        {request.status === 'Done' && (request.outcome === 'verified' || request.outcome === 'declared') ? (
          <p data-testid="assist-row-outcome" data-outcome={request.outcome}>{t(`onboardingPlan.assist.row.outcome.${request.outcome}`)}</p>
        ) : null}
        {request.staffNote ? <p className="break-words" data-testid="assist-row-note">{t('onboardingPlan.assist.row.note')} {request.staffNote}</p> : null}
        {request.hostNote ? <p className="break-words" data-testid="assist-row-host-note">{t('onboardingPlan.assist.row.hostNote')} {request.hostNote}</p> : null}
      </div>
      <StatusPill tone={view.tone} icon={view.Icon} className="shrink-0" data-testid="assist-row-status" data-state={view.key}>
        {view.key === 'requested' ? (
          <><span className="max-md:hidden">{t('onboardingPlan.assist.status.requested')}</span><span className="md:hidden">{t('onboardingPlan.assist.status.requestedShort')}</span></>
        ) : t(`onboardingPlan.assist.status.${view.key}`)}
      </StatusPill>
      <Button
        type="button"
        variant={primary ? 'ink' : 'outline'}
        size="sm"
        className="pointer-coarse:min-h-11 max-md:absolute max-md:inset-0 max-md:size-full max-md:border-0 max-md:bg-transparent max-md:text-transparent max-md:shadow-none max-md:hover:bg-transparent max-md:hover:text-transparent"
        aria-label={`${t('onboardingPlan.assist.row.open')}: ${title}`}
        onClick={(event) => onOpen(request, event.currentTarget)}
        data-testid="assist-row-open"
      >
        {t('onboardingPlan.assist.row.open')}
      </Button>
    </li>
  );
}
