import type { ReactNode } from 'react';
import { CalendarClock, CirclePause, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreviewCondition, usePreviewCount } from '@/queries/campaigns';
import type { ConditionDefinition, SegmentPreviewResult } from '@/types/campaign.types';

// The server counts only the guests an e-mail would reach now; "matching" adds those the rules select without consent or a confirmed
// address, so a group of such guests reads "0 of 12" rather than looking empty.
function CountText({ result }: { result: SegmentPreviewResult }) {
  const { t } = useTranslation();
  const matching = result.matching ?? result.count;
  if (matching <= result.count) {
    return (
      <span className="inline-flex items-center gap-1.5 text-foreground/80">
        <Users aria-hidden="true" className="size-4 shrink-0" />
        {t('marketingHub.count.guests', { count: result.count })}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col gap-0.5 text-foreground/80" data-testid="audience-reach">
      <span className="inline-flex items-center gap-1.5">
        <Users aria-hidden="true" className="size-4 shrink-0" />
        {t('marketingHub.count.reachableOf', { count: result.count, total: matching })}
      </span>
      <span className="text-xs text-foreground/70">{t('marketingHub.count.consentShort')}</span>
    </span>
  );
}

export function ConditionCount({ condition, propertyId }: { condition: ConditionDefinition; propertyId?: string }) {
  const preview = usePreviewCondition(condition, propertyId);
  if (preview.isPending) return <Skeleton className="h-4 w-16" />;
  if (!preview.data) return null;
  return <CountText result={preview.data} />;
}

export function SegmentCount({ segmentId, propertyId }: { segmentId: string; propertyId?: string }) {
  const preview = usePreviewCount(segmentId, propertyId);
  if (preview.isPending) return <Skeleton className="h-4 w-16" />;
  if (!preview.data) return null;
  return <CountText result={preview.data} />;
}

export function MonthlyCapNotice({ testId }: { testId: string }) {
  const { t } = useTranslation();
  return (
    <Alert variant="warning" icon={CalendarClock} data-testid={testId}>
      {t('marketingStudio.wizardAudience.capped')}
    </Alert>
  );
}

export function PausedNotice({ testId, action }: { testId: string; action?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Alert variant="warning" icon={CirclePause} title={t('marketingHub.campaignWizard.confirm.pausedTitle')} action={action} data-testid={testId}>
      {t('marketingHub.campaignWizard.confirm.paused')}
    </Alert>
  );
}
