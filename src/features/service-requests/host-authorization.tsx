import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import type { ServiceRequest } from '@/types/service-request';
import { HostPriceBreakdown } from './host-price-breakdown';
import { priceText, whenText } from './long-rent/long-rent-request-model';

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
  return (
    <PlainSection title={t('serviceAuthorization.title')} data-testid="host-authorization">
      {proposed && <p>{t('longRentRequests.next.proposal.body', { when: [proposed.day, proposed.time].filter(Boolean).join(', ') })}</p>}
      {proposal?.message && <p>{proposal.message}</p>}
      <p>{t(proposal ? 'serviceAuthorization.proposal' : 'serviceAuthorization.fixed')}</p>
      <HostPriceBreakdown request={request} />
      {canManage && <div className="flex flex-wrap gap-2">
        {amount && <Button disabled={disabled} onClick={onPay}>{t('serviceAuthorization.authorize', { amount })}</Button>}
        {proposal && <Button disabled={disabled} variant="outline" onClick={onReject}>{t('longRentRequests.next.proposal.reject')}</Button>}
      </div>}
    </PlainSection>
  );
}
