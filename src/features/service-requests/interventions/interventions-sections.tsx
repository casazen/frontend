import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RouteTabs } from '@/components/ui/route-tabs';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useTrustedSuppliers } from '@/queries/trustedSuppliers';
import { INTERVENTIONS_PATH } from './paths';

export const FIND_SUPPLIER_PATH = '/app/short-rent/marketplace/search';

/** Board 31: the two sections under the title, Interventi and Trova un fornitore (the search of the Marketplace). */
export function InterventionsSections() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  if (!flags.unifiedNavigation) return null;
  const items = [{ label: t('interventions.sections.interventions'), href: INTERVENTIONS_PATH, current: true }];
  if (hasPermission('short-rent', 'booking.read')) items.push({ label: t('interventions.sections.findSupplier'), href: FIND_SUPPLIER_PATH, current: false });
  if (items.length < 2) return null;
  return <RouteTabs label={t('interventions.sections.label')} items={items} className="-mb-2" selectTestId="interventions-sections-select" />;
}

/** «N fornitori fidati · Configura»: who the requests go to first, configured only in Impostazioni › Operatività › Fornitori fidati. */
export function TrustedSuppliersLine() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const admin = flags.unifiedNavigation && canManageSettings(hasPermission);
  const suppliers = useTrustedSuppliers(admin);
  if (!admin || !Array.isArray(suppliers.data)) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground" data-testid="interventions-trusted-suppliers">
      <span>{t('interventions.trustedSuppliers', { count: suppliers.data.length })}</span>
      <span aria-hidden="true">·</span>
      <Link to={`${SETTINGS_ROOT}/operations/suppliers`} className="inline-flex min-h-11 items-center font-medium text-primary-text hover:underline">
        {t('settingsCenter.configure')}
      </Link>
    </p>
  );
}
