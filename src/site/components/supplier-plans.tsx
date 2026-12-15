import { useTranslation } from 'react-i18next';
import { formatEuro, SUPPLIER_PLANS } from '../site-pricing';

export function SupplierPlans({ publicSite = false }: { publicSite?: boolean }) {
  const { t, i18n } = useTranslation();
  const Heading = publicSite ? 'h3' : 'h4';
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SUPPLIER_PLANS.map(plan => (
        <li key={plan.id} className={publicSite
          ? 'space-y-3 rounded-[var(--cz-radius-panel)] border border-ink-700/15 bg-white p-5 text-ink-800'
          : 'space-y-2 rounded-xl border bg-background p-4'}>
          <Heading className="text-base font-semibold">{t('site.suppliers.plans.' + plan.id)}</Heading>
          <p className="text-xl font-semibold tabular-nums">{formatEuro(plan.monthly, i18n.language)}</p>
          <p className="text-sm leading-relaxed">{plan.invoices
            ? t('site.suppliers.quota', { invoices: plan.invoices }) : t('site.suppliers.xml')}</p>
          {plan.id === 'smart' && <p className="text-sm leading-relaxed">{t('site.suppliers.smartPlanned')}</p>}
        </li>
      ))}
    </ul>
  );
}

export function SupplierPlanSummary() {
  const { t, i18n } = useTranslation();
  const [, smart, business, pro] = SUPPLIER_PLANS;
  return (
    <span className="block text-sm leading-relaxed">{t('supplierInvoices.shortOffer', {
      smart: formatEuro(smart.monthly, i18n.language), business: formatEuro(business.monthly, i18n.language),
      pro: formatEuro(pro.monthly, i18n.language), businessQuota: business.invoices, proQuota: pro.invoices,
    })}</span>
  );
}
