import { useTranslation } from 'react-i18next';
import { MODULES, formatEuro } from '../site-pricing';
import { SUPPLIER_PLANS, monthlySupplierPrice } from '../supplier-pricing';

export function SupplierPlans() {
  const { t, i18n } = useTranslation();
  const money = (value: number) => formatEuro(value, i18n.language);
  return (
    <div className="space-y-5">
      <p>{t('site.suppliers.plans.vat')}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SUPPLIER_PLANS.map(plan => (
          <article key={plan.id} className="space-y-3 rounded-2xl border border-current/15 bg-white p-5">
            <h3 className="text-xl font-semibold">{plan.id}</h3>
            <p className="text-lg font-semibold tabular-nums">{t('site.suppliers.plans.monthly', { price: money(monthlySupplierPrice(plan, false)) })}</p>
            {plan.id !== 'Free' && <p className="text-sm">{t('site.suppliers.plans.withAI', { price: money(monthlySupplierPrice(plan, true)) })}</p>}
            <p className="text-sm leading-relaxed">{t(`site.suppliers.plans.${plan.id}`)}</p>
          </article>
        ))}
      </div>
      <p className="text-sm leading-relaxed">{t('site.suppliers.plans.terms')}</p>
      <p className="text-sm leading-relaxed">{t('site.suppliers.plans.usage', { ai: money(MODULES.ai.monthly), refill: money(MODULES.ai.refill), sdi: money(MODULES.sdi.refill) })}</p>
    </div>
  );
}
