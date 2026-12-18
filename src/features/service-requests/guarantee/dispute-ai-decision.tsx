import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceDisputeAi, ServiceDisputeSide } from '@/types/service-dispute';
import { aiReadText, aiReasons, aiReviewDueText } from './dispute-ai-text';

// The vitrine draws the same block with its own buttons and colours: `site` swaps the classes, the words stay the same.
type Skin = 'app' | 'site';

interface DisputeReviewRequestProps {
  busy: boolean;
  onRequestReview: () => void;
  skin?: Skin;
}

// Asking a person to look again is open whenever the server says so, with or without an AI decision to look at.
export function DisputeReviewRequest({ busy, onRequestReview, skin = 'app' }: DisputeReviewRequestProps) {
  const { t } = useTranslation();
  return (
    <div className={skin === 'site' ? 'vf-dispute__review' : 'space-y-1'}>
      {skin === 'site' ? (
        <button type="button" className="vz-btn vz-btn--secondary" onClick={onRequestReview} disabled={busy} data-testid="dispute-ai-review">
          {t('serviceDispute.ai.review')}
        </button>
      ) : (
        <Button type="button" variant="outline" className="min-h-11" onClick={onRequestReview} loading={busy} disabled={busy} data-testid="dispute-ai-review">
          {t('serviceDispute.ai.review')}
        </Button>
      )}
      <p className={skin === 'site' ? undefined : 'text-sm text-foreground/70'}>{t('serviceDispute.ai.reviewHint')}</p>
    </div>
  );
}

interface DisputeAiDecisionProps {
  ai: ServiceDisputeAi;
  perspective: ServiceDisputeSide;
  money: (cents: number) => string;
  canRequestReview: boolean;
  busy: boolean;
  onRequestReview: () => void;
  skin?: Skin;
}

export function DisputeAiDecision({ ai, perspective, money, canRequestReview, busy, onRequestReview, skin = 'app' }: DisputeAiDecisionProps) {
  const { t, i18n } = useTranslation();
  const base = `serviceDispute.ai.${perspective}`;
  const site = skin === 'site';
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const refund = ai.refundCents && ai.refundCents > 0 ? money(ai.refundCents) : null;
  const outcome =
    ai.outcome === 'for_customer'
      ? t(refund ? `${base}.forCustomerRefund` : `${base}.forCustomer`, { amount: refund })
      : ai.outcome === 'for_supplier'
        ? t(`${base}.forSupplier`)
        : t('serviceDispute.ai.noOutcome');
  const reviewBy = ai.humanReviewRequestedBy === perspective ? 'you' : 'other';
  const reasons = aiReasons(ai, i18n.language);
  const reviewDue = aiReviewDueText(ai, perspective, t, when);

  return (
    <section
      className={site ? 'vf-ai' : 'space-y-2 rounded-xl bg-[color:var(--color-info-soft,#ecf2fd)] p-3 ring-1 ring-inset ring-[color:var(--color-info-border,#b9cdf3)]'}
      data-testid="dispute-ai"
      aria-label={t('serviceDispute.ai.title')}
    >
      <p className={site ? 'vf-ai__title' : 'flex items-center gap-2 font-semibold'}>
        <Sparkles aria-hidden="true" className={site ? undefined : 'size-4 shrink-0 text-[color:var(--color-info-foreground,#1f4fa8)]'} />
        {t(ai.decidedByAi ? 'serviceDispute.ai.decidedTitle' : 'serviceDispute.ai.title')}
      </p>
      <p className="break-words" data-testid="dispute-ai-outcome">
        {outcome}
      </p>
      {reasons.length > 0 ? (
        <ul className={site ? undefined : 'list-disc space-y-1 pl-5 text-sm'} data-testid="dispute-ai-reasons">
          {reasons.map((reason, index) => (
            <li key={`${index}-${reason}`} className="break-words">
              {reason}
            </li>
          ))}
        </ul>
      ) : null}
      <p className={site ? undefined : 'text-sm text-foreground/80'}>{aiReadText(ai, t)}</p>
      {ai.humanReviewRequestedAt ? (
        <>
          <p className="font-medium" data-testid="dispute-ai-review-requested">
            {t(`serviceDispute.ai.reviewRequested.${reviewBy}.${perspective}`, { when: when(ai.humanReviewRequestedAt) })}
          </p>
          {reviewDue ? (
            <p className={site ? undefined : 'text-sm'} data-testid="dispute-ai-review-due">
              {reviewDue}
            </p>
          ) : null}
        </>
      ) : ai.decidedByAi ? (
        <p className={site ? undefined : 'text-sm'} data-testid="dispute-ai-final">
          {ai.assessedAt ? t('serviceDispute.ai.decidedAt', { when: when(ai.assessedAt) }) : t('serviceDispute.ai.decided')}
        </p>
      ) : ai.appliesAt ? (
        <p className={site ? 'font-medium' : 'text-sm font-medium'} data-testid="dispute-ai-applies">
          {t('serviceDispute.ai.appliesAt', { when: when(ai.appliesAt) })}
        </p>
      ) : null}
      {canRequestReview && !ai.humanReviewRequestedAt ? <DisputeReviewRequest busy={busy} onRequestReview={onRequestReview} skin={skin} /> : null}
    </section>
  );
}
