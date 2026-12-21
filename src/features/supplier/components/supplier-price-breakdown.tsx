import { useTranslation } from 'react-i18next';
import { commissionCents, grossCents } from '@/lib/supplier-pricing';
import { formatMoney } from '../services/lib/service-money';

/** Preview only. Quotes and catalog entries persist the supplier's net, even for hourly rates. */
export function SupplierPriceBreakdown({ net, showNet = false, currency, direct = false }: { direct?: boolean; net: number | null; showNet?: boolean; currency?: string }) {
  const { t, i18n } = useTranslation();
  if (net == null || !Number.isSafeInteger(net) || net <= 0) return null;
  const money = (amount: number) => formatMoney(amount, i18n.language, currency);
  return (
    <dl className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm tabular-nums" aria-live="polite" data-testid="supplier-price-breakdown">
      {showNet && <div className="flex items-baseline justify-between gap-3">
        <dt>{t('supplierChannels.directTotal')}</dt>
        <dd>{money(net)}</dd>
      </div>}
      {showNet && <div className="flex items-baseline justify-between gap-3">
        <dt>{t('supplier.requests.payment.net')}</dt>
        <dd>{money(net)}</dd>
      </div>}
      <div className="flex items-baseline justify-between gap-3">
        <dt>{t(direct ? 'supplierChannels.directFee' : 'supplierChannels.marketplaceFee')}</dt>
        <dd>{money(direct ? 0 : commissionCents(net))}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-3 font-semibold">
        <dt>{t(direct ? 'supplier.requests.payment.amount' : 'supplierChannels.marketplaceTotal')}</dt>
        <dd>{money(direct ? net : grossCents(net))}</dd>
      </div>
    </dl>
  );
}
