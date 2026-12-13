import { isTrustedPrice } from './long-rent/long-rent-request-model';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { commissionCents, grossCents } from '@/lib/supplier-pricing';
import type { ServiceRequest } from '@/types/service-request';

export function HostPriceBreakdown({ request }: { request: ServiceRequest }) {
  const { t, i18n } = useTranslation();
  const net = request.quote?.totalCents ?? request.price?.amountCents;
  // Do not infer the allocation for historical payments with a different total.
  if (isTrustedPrice(request) || net == null || (request.paymentAmountCents != null && request.paymentAmountCents !== grossCents(net))) return null;
  return (
    <span className="block text-sm text-foreground/70">
      {t('requestWizard.review.priceBreakdown', {
        net: formatMoney(net, i18n.language, request.price?.currency),
        fee: formatMoney(commissionCents(net), i18n.language, request.price?.currency),
      })}
    </span>
  );
}
