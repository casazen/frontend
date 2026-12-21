import { useTranslation } from 'react-i18next';
import { formatEuro, SUPPLIER_PLANS, MODULES } from '../site-pricing';

export function SupplierPlans({ publicSite = false }: { publicSite?: boolean }) {
  const { t, i18n } = useTranslation();
  const Heading = publicSite ? 'h3' : 'h4';
  return (
    <div className="space-y-4">
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SUPPLIER_PLANS.map(plan => (
        <li key={plan.id} className={publicSite
          ? 'space-y-3 rounded-[var(--cz-radius-panel)] border border-ink-700/15 bg-white p-5 text-ink-800'
          : 'space-y-2 rounded-xl border bg-background p-4'}>
          <Heading className="text-base font-semibold">{t('site.suppliers.plans.' + plan.id)}</Heading>
          <p className="text-xl font-semibold tabular-nums">{formatEuro(plan.monthly, i18n.language)}</p>
          <p className="text-sm leading-relaxed">{plan.invoices
            ? t('site.suppliers.quota', { invoices: plan.invoices }) : t('site.suppliers.xml')}</p>
          <p className="text-sm leading-relaxed">{t('site.suppliers.planDetails.' + plan.id[0].toUpperCase() + plan.id.slice(1))}</p>
          {plan.id !== 'free' && <p className="text-sm font-semibold">{t('site.suppliers.planDetails.withAI', { price: formatEuro(plan.monthly + MODULES.ai.monthly, i18n.language) })}</p>}
        </li>
      ))}
    </ul>
    <p className="text-sm leading-relaxed">{t('site.suppliers.planDetails.terms')}</p>
    <p className="text-sm leading-relaxed">{t('site.suppliers.planDetails.usage', { ai: formatEuro(MODULES.ai.monthly, i18n.language), refill: formatEuro(MODULES.ai.refill, i18n.language), sdi: formatEuro(MODULES.sdi.refill, i18n.language) })}</p>
    </div>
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
