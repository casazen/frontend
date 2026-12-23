import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings } from 'lucide-react';
import { DeskTabs } from '@/components/shared/desk/desk-header';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { canManageSettings } from '@/features/settings-center/settings-access';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useTrustedSuppliers } from '@/queries/trustedSuppliers';
import { INTERVENTIONS_PATH } from './paths';

export const FIND_SUPPLIER_PATH = '/app/short-rent/marketplace/search';

/** Board 31: the two sections under the title and, on the right, who the requests go to first, configured only in Impostazioni › Operatività › Fornitori fidati. */
export function InterventionsSections() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const admin = flags.unifiedNavigation && canManageSettings(hasPermission);
  const suppliers = useTrustedSuppliers(admin);
  const trusted = admin && Array.isArray(suppliers.data) ? suppliers.data.length : null;
  if (!flags.unifiedNavigation) return null;

  const items = [{ label: t('interventions.sections.interventions'), href: INTERVENTIONS_PATH, current: true }];
  if (hasPermission('short-rent', 'booking.read')) items.push({ label: t('interventions.sections.findSupplier'), href: FIND_SUPPLIER_PATH, current: false });
  return (
    <DeskTabs
      label={t('interventions.sections.label')}
      selectLabel={t('desk.section')}
      items={items}
      selectTestId="interventions-sections-select"
      aside={
        trusted === null ? null : (
          <Link
            to={`${SETTINGS_ROOT}/operations/suppliers`}
            className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-primary-text hover:underline max-md:min-h-10 max-md:w-full max-md:rounded-lg max-md:border max-md:border-dashed max-md:border-border-strong max-md:px-3"
            data-testid="interventions-trusted-suppliers"
          >
            <Settings aria-hidden="true" className="size-3.5 max-md:text-foreground" />
            <span className="max-md:flex-1 max-md:font-normal max-md:text-foreground">{t('interventions.trustedSuppliers', { count: trusted })}</span>
            <span aria-hidden="true" className="max-md:hidden">·</span>
            <span>{t('settingsCenter.configure')}</span>
          </Link>
        )
      }
    />
  );
}
