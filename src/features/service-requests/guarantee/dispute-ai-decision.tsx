import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceDisputeAi, ServiceDisputeSide } from '@/types/service-dispute';
import { aiReadText } from './dispute-ai-text';

interface DisputeAiDecisionProps {
  ai: ServiceDisputeAi;
  perspective: ServiceDisputeSide;
  money: (cents: number) => string;
  canRequestReview: boolean;
  busy: boolean;
  onRequestReview: () => void;
}

export function DisputeAiDecision({ ai, perspective, money, canRequestReview, busy, onRequestReview }: DisputeAiDecisionProps) {
  const { t, i18n } = useTranslation();
  const base = `serviceDispute.ai.${perspective}`;
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const refund = ai.refundCents && ai.refundCents > 0 ? money(ai.refundCents) : null;
  const outcome =
    ai.outcome === 'for_customer'
      ? t(refund ? `${base}.forCustomerRefund` : `${base}.forCustomer`, { amount: refund })
      : ai.outcome === 'for_supplier'
        ? t(`${base}.forSupplier`)
        : t('serviceDispute.ai.noOutcome');
  const reviewBy = ai.humanReviewRequestedBy === perspective ? 'you' : 'other';

  return (
    <section className="space-y-2 rounded-xl bg-[color:var(--color-info-soft,#ecf2fd)] p-3 ring-1 ring-inset ring-[color:var(--color-info-border,#b9cdf3)]" data-testid="dispute-ai" aria-label={t('serviceDispute.ai.title')}>
      <p className="flex items-center gap-2 font-semibold">
        <Sparkles aria-hidden="true" className="size-4 shrink-0 text-[color:var(--color-info-foreground,#1f4fa8)]" />
        {t(ai.decidedByAi ? 'serviceDispute.ai.decidedTitle' : 'serviceDispute.ai.title')}
      </p>
      <p className="break-words" data-testid="dispute-ai-outcome">
        {outcome}
      </p>
      {ai.reasons.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="dispute-ai-reasons">
          {ai.reasons.map((reason, index) => (
            <li key={`${index}-${reason}`} className="break-words">
              {reason}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-sm text-foreground/80">{aiReadText(ai, t)}</p>
      {ai.humanReviewRequestedAt ? (
        <p className="font-medium" data-testid="dispute-ai-review-requested">
          {t(`serviceDispute.ai.reviewRequested.${reviewBy}.${perspective}`, { when: when(ai.humanReviewRequestedAt) })}
        </p>
      ) : ai.decidedByAi ? (
        <p className="text-sm" data-testid="dispute-ai-final">
          {ai.assessedAt ? t('serviceDispute.ai.decidedAt', { when: when(ai.assessedAt) }) : t('serviceDispute.ai.decided')}
        </p>
      ) : ai.appliesAt ? (
        <p className="text-sm font-medium" data-testid="dispute-ai-applies">
          {t('serviceDispute.ai.appliesAt', { when: when(ai.appliesAt) })}
        </p>
      ) : null}
      {canRequestReview && !ai.humanReviewRequestedAt ? (
        <div className="space-y-1">
          <Button type="button" variant="outline" className="min-h-11" onClick={onRequestReview} loading={busy} disabled={busy} data-testid="dispute-ai-review">
            {t('serviceDispute.ai.review')}
          </Button>
          <p className="text-sm text-foreground/70">{t('serviceDispute.ai.reviewHint')}</p>
        </div>
      ) : null}
    </section>
  );
}
