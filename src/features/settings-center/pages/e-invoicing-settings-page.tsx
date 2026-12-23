import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SettingsCard } from '@/components/shared/settings-card';
import { Button } from '@/components/ui/button';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { useSeePlanPath } from '../use-see-plan-path';

/**
 * With the module the SDI service of each VAT number is activated where the module is bought, in Amministrazione › Abbonamento CasaZen:
 * this page points there rather than drawing a second copy of the same panel.
 */
export function EInvoicingSettingsPage() {
  const { t } = useTranslation();
  const billing = useSeePlanPath();
  const link = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-4';
  return (
    <div className="space-y-4" data-testid="settings-e-invoicing">
      <SettingsCard title={t('settingsCenter.eInvoicing.serviceTitle')}>
        <p className="text-sm">{t('settingsCenter.eInvoicing.service')}</p>
        <p className="text-sm text-muted-foreground">{t('settingsCenter.eInvoicing.included')}</p>
        <Button asChild><Link to={billing}>{t('settingsCenter.eInvoicing.openService')}</Link></Button>
      </SettingsCard>
      <SettingsCard title={t('settingsCenter.eInvoicing.linkedTitle')}>
        <ul>
          <li><Link to={`${SETTINGS_ROOT}/payments/invoicing`} className={link}>{t('settingsCenter.pages.payments_invoicing.title')}</Link></li>
          <li><Link to={`${SETTINGS_ROOT}/owners/companies`} className={link}>{t('settingsCenter.pages.owners_companies.title')}</Link></li>
        </ul>
      </SettingsCard>
    </div>
  );
}
