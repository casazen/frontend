import { useMutation, useQueryClient } from '@tanstack/react-query';
import { refreshSupplierRequests } from '@/queries/refresh-supplier-requests';
import { responseDeadline } from './interventions/response-deadline';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { getProblemMessage } from '@/lib/api-errors';
import { answerServiceRequestQuote } from '@/api/service-requests.api';
import type { ServiceRequest, ServiceRequestQuote } from '@/types/service-request';
import { needsAuthorization } from './prepayment';
import { HostPriceBreakdown } from './host-price-breakdown';
import { priceText, whenText } from './long-rent/long-rent-request-model';

interface Props {
  request: ServiceRequest;
  quote: ServiceRequestQuote;
  canManage: boolean;
  longRent?: boolean;
  onPay?: () => void;
  paying?: boolean;
}

export function HostQuote({ request, quote, canManage, longRent = false, onPay, paying = false }: Props) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const answer = useMutation({
    mutationFn: (choice: 'accept' | 'reject') => answerServiceRequestQuote(request.id, quote.sentAt, choice, longRent),
    onSuccess: updated => {
      client.setQueryData(['service-requests', longRent ? 'long-rent' : 'host', 'detail', request.id], updated);
    },
    onSettled: () => refreshSupplierRequests(client),
  });
  const deadline = quote.answerBy && responseDeadline({ ...request, quote }, i18n.language, t);
  const authorize = needsAuthorization(request);
  const busy = answer.isPending || paying || request.paymentStatus === 'Processing';
  const when = whenText(quote.scheduledStart ? quote : request, i18n.language, t, true);
  return (
    <PlainSection title={t('hostQuote.title', { price: priceText(request, i18n.language) })}>
      {deadline && <p className="font-medium">{deadline}</p>}
      <ul>
        {quote.lines.map((line, index) => (
          <li key={index} className="flex justify-between gap-3">
            <span>{line.label}</span>
            <span>{formatMoney(line.amountCents, i18n.language, request.price?.currency)}</span>
          </li>
        ))}
      </ul>
      <HostPriceBreakdown request={request} />
      {when.day && <p>{[when.day, when.time].filter(Boolean).join(' · ')}</p>}
      {quote.note && <p className="whitespace-pre-wrap">{quote.note}</p>}
      {canManage && (
        <>
          {request.requiresPrepayment && <p>{t(authorize ? 'serviceAuthorization.quote' : 'serviceAuthorization.ready')}</p>}
          <div className="flex flex-wrap gap-2">
            {authorize ? (
              <Button type="button" disabled={busy || !onPay} onClick={onPay}>{t('serviceAuthorization.authorize', { amount: priceText(request, i18n.language) })}</Button>
            ) : <Button type="button" disabled={busy} onClick={() => answer.mutate('accept')}>{t('hostQuote.accept')}</Button>}
            <Button type="button" variant="outline" disabled={busy} onClick={() => answer.mutate('reject')}>{t('hostQuote.reject')}</Button>
          </div>
          {answer.isError && <p role="alert">{getProblemMessage(answer.error, t) ?? t('serviceRequest.actionFailed')}</p>}
        </>
      )}
    </PlainSection>
  );
}
