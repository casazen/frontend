import { Trans, useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { useServicePaymentTerms } from '@/queries/use-service-payment-terms';
import type { ServiceRequest } from '@/types/service-request';
import { HostPriceBreakdown } from './host-price-breakdown';
import { priceText, whenText } from './long-rent/long-rent-request-model';

const MONEY_STEPS = ['now', 'accept', 'done', 'paid'] as const;

interface Props {
  request: ServiceRequest;
  canManage: boolean;
  onPay: () => void;
  busy: boolean;
  onReject: () => void;
}

export function HostAuthorization({ request, canManage, onPay, busy, onReject }: Props) {
  const { t, i18n } = useTranslation();
  const amount = priceText(request, i18n.language);
  const proposal = request.proposal;
  const proposed = proposal && whenText({ scheduledStart: proposal.startUtc, scheduledEnd: proposal.endUtc }, i18n.language, t, true);
  const disabled = busy || request.paymentStatus === 'Processing';
  const terms = useServicePaymentTerms();
  return (
    <div className="space-y-4">
      <PlainSection title={t('serviceAuthorization.title')} data-testid="host-authorization">
        {proposed && <p>{t('longRentRequests.next.proposal.body', { when: [proposed.day, proposed.time].filter(Boolean).join(', ') })}</p>}
        {proposal?.message && <p>{proposal.message}</p>}
        <p>{t(proposal ? 'serviceAuthorization.proposal' : 'serviceAuthorization.hold')}</p>
        <HostPriceBreakdown request={request} />
        {canManage && <div className="flex flex-wrap gap-2">
          {amount && (
            <Button disabled={disabled} onClick={onPay}>
              <Lock aria-hidden="true" />
              {t('serviceAuthorization.authorize', { amount })}
            </Button>
          )}
          {proposal && <Button disabled={disabled} variant="outline" onClick={onReject}>{t('longRentRequests.next.proposal.reject')}</Button>}
        </div>}
        <p className="text-sm text-foreground/70" data-testid="host-authorization-validity">
          {t('serviceAuthorization.validity', { validity: terms.authorization })}
        </p>
      </PlainSection>
      <PlainSection title={t('serviceAuthorization.money.title')} className="rounded-xl border border-border bg-card p-4" data-testid="host-authorization-money">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {MONEY_STEPS.map((step) => (
            <li key={step}>
              <Trans i18nKey={`serviceAuthorization.money.steps.${step}`} values={{ window: terms.guarantee }} components={{ strong: <strong /> }} />
            </li>
          ))}
        </ol>
      </PlainSection>
      <p className="text-sm text-foreground/70">{t('serviceAuthorization.ownSupplier')}</p>
    </div>
  );
}
