import { useTranslation } from 'react-i18next';
import { Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ServiceDisputeRedoAnswer } from '@/types/service-dispute';

interface RedoOfferProps {
  answer: ServiceDisputeRedoAnswer | null | undefined;
  canAnswer: boolean;
  open: boolean;
  busy: boolean;
  onAnswer: (accept: boolean) => void;
  skin?: 'app' | 'site';
}

// The supplier offered to come back. Accepting does not close the dispute: the payer withdraws it once the work is fine, or CasaZen decides.
export function RedoOffer({ answer, canAnswer, open, busy, onAnswer, skin = 'app' }: RedoOfferProps) {
  const { t } = useTranslation();
  const site = skin === 'site';
  const answered = answer === 'accepted' || answer === 'declined' ? answer : null;

  return (
    <div className={site ? 'vf-redo' : 'space-y-2'} data-testid="dispute-redo" data-answer={answered ?? 'none'}>
      <p className={site ? 'vf-redo__offer' : 'flex items-start gap-2 font-medium'} data-testid="host-guarantee-problem-redo">
        <Wrench aria-hidden="true" className={site ? undefined : 'mt-0.5 size-4 shrink-0'} />
        <span>{t('serviceDispute.redo.offer')}</span>
      </p>
      {answered ? (
        <p data-testid="dispute-redo-answer">
          {t(`serviceDispute.redo.${answered}`)}
          {answered === 'accepted' && open ? ` ${t('serviceDispute.redo.withdrawWhenFine')}` : ''}
        </p>
      ) : canAnswer ? (
        <div className={site ? 'vf-panel__a' : 'flex flex-col gap-2 sm:flex-row sm:flex-wrap'}>
          {site ? (
            <>
              <button type="button" className="vz-btn vz-btn--primary" disabled={busy} onClick={() => onAnswer(true)} data-testid="dispute-redo-accept">
                {t('serviceDispute.redo.accept')}
              </button>
              <button type="button" className="vz-btn vz-btn--secondary" disabled={busy} onClick={() => onAnswer(false)} data-testid="dispute-redo-decline">
                {t('serviceDispute.redo.decline')}
              </button>
            </>
          ) : (
            <>
              <Button type="button" className="min-h-11" disabled={busy} onClick={() => onAnswer(true)} data-testid="dispute-redo-accept">
                {t('serviceDispute.redo.accept')}
              </Button>
              <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => onAnswer(false)} data-testid="dispute-redo-decline">
                {t('serviceDispute.redo.decline')}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
