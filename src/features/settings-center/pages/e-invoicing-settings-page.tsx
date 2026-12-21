import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSeePlanPath } from '../use-see-plan-path';

/**
 * With the module the SDI service of each VAT number is activated where the module is bought, in Amministrazione › Abbonamento CasaZen:
 * this page points there rather than drawing a second copy of the same panel.
 */
export function EInvoicingSettingsPage() {
  const { t } = useTranslation();
  const billing = useSeePlanPath();
  return (
    <div className="space-y-3" data-testid="settings-e-invoicing">
      <h1 className="font-display text-xl font-semibold">{t('settingsCenter.pages.payments_e_invoicing.title')}</h1>
      <p className="text-sm text-muted-foreground">{t('settingsCenter.eInvoicing.included')}</p>
      <Link to={billing} className="inline-flex min-h-11 items-center font-semibold text-primary-text hover:underline">
        {t('settingsCenter.eInvoicing.openService')}
      </Link>
    </div>
  );
}
