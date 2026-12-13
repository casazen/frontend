import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { getProblemMessage } from '@/lib/api-errors';
import axios from '@/lib/axios';
import type { ServiceRequest, ServiceRequestQuote } from '@/types/service-request';
import { HostPriceBreakdown } from './host-price-breakdown';
import { priceText, whenText } from './long-rent/long-rent-request-model';

interface Props {
  request: ServiceRequest;
  quote: ServiceRequestQuote;
  canManage: boolean;
  longRent?: boolean;
}

export function HostQuote({ request, quote, canManage, longRent = false }: Props) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const answer = useMutation({
    mutationFn: async (choice: 'accept' | 'reject') => {
      const path = (longRent ? '/long-rent' : '') + '/service-requests/' + encodeURIComponent(request.id);
      const response = await axios.post<ServiceRequest>(path + '/quote/' + choice, { quoteSentAt: quote.sentAt });
      return response.data;
    },
    onSuccess: updated => {
      client.setQueryData(['service-requests', longRent ? 'long-rent' : 'host', 'detail', request.id], updated);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['service-requests'] }),
  });
  const when = whenText(quote.scheduledStart ? quote : request, i18n.language, t, true);
  return (
    <PlainSection title={t('hostQuote.title', { price: priceText(request, i18n.language) })}>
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
          <p>{t('hostQuote.payment')}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={answer.isPending} onClick={() => answer.mutate('accept')}>{t('hostQuote.accept')}</Button>
            <Button type="button" variant="outline" disabled={answer.isPending} onClick={() => answer.mutate('reject')}>{t('hostQuote.reject')}</Button>
          </div>
          {answer.isError && <p role="alert">{getProblemMessage(answer.error, t) ?? t('serviceRequest.actionFailed')}</p>}
        </>
      )}
    </PlainSection>
  );
}
