import { useTranslation } from 'react-i18next';
import { TONE_STYLES } from '@/components/shared/calm/calm-tone';
import { cn } from '@/lib/utils';
import { OUTCOME_LOOK, type CampaignOutcome } from './campaign-status';

export function CampaignPill({ outcome, className }: { outcome: CampaignOutcome; className?: string }) {
  const { t } = useTranslation();
  const look = OUTCOME_LOOK[outcome];
  const tone = TONE_STYLES[look.tone];
  return (
    <span
      className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium', tone.badge, tone.accent, className)}
      data-testid="campaign-pill"
      data-outcome={outcome}
    >
      <look.icon aria-hidden="true" className={cn('size-4', outcome === 'sending' && 'animate-spin motion-reduce:animate-none')} />
      {t(`marketingViewer.outcome.${outcome}`)}
    </span>
  );
}
