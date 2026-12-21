import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { Coins, Globe, Inbox, Receipt, Settings2, Star } from 'lucide-react';
import { useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getNavChildren, type AppContextKey } from '@/config/route-manifest';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { groupSettingsEntries } from '@/features/settings/settings-groups';
import { SettingsLinkGroups } from '@/features/settings/settings-link-groups';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { FOCUS_COLUMN } from '@/components/layout/page-columns';
import { Tabs, type TabItem } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { SupplierPaymentsPanel } from '../payments/supplier-payments-page';
import { PAYMENTS_TAB, stripeMarkOf } from '../payments/payments-model';
import { SupplierInvoicingPanel } from '../invoicing/supplier-invoicing-panel';
import { SupplierSitePanel } from '../showcase/supplier-site-panel';
import { SupplierPlanPanel } from './supplier-plan-panel';
import { AutoAcceptSection } from './auto-accept-section';
import { requestedSupplierSettingsTab, type SupplierSettingsTab } from './supplier-settings-sections';

const SETTINGS_PATH = '/app/supplier/settings';
const ANSWERS_TAB = 'risposte';
const INVOICING_TAB = 'fatturazione';
type SettingsTab = 'piano' | 'sito' | typeof ANSWERS_TAB | typeof PAYMENTS_TAB | typeof INVOICING_TAB;

/**
 * The settings of the supplier (SP-16c-c), the one place where the supplier area is configured: the pages that hang from it in the route
 * manifest (the profile of the business, the calendars, the earnings while online payments are on) under their headings, then "Risposte"
 * (the automatic acceptance of the regular customers) and "Pagamenti" (the account on Stripe, SP-16c-b). The tab is in the address
 * (`?tab=pagamenti`); Stripe sends the supplier back here with `?stripe_return=1` or `?stripe_refresh=1` and no tab, and those marks alone
 * open the payments.
 */
export function SupplierSettingsPage() {
  const { flags } = useFeatureFlags();
  return flags.supplierPortalLayout ? <SupplierSettingsSectionPage /> : <SupplierSettingsTabsPage />;
}

const SECTION_ICONS: Record<SupplierSettingsTab, typeof Settings2> = {
  risposte: Inbox,
  [PAYMENTS_TAB]: Coins,
  fatturazione: Receipt,
  piano: Star,
  sito: Globe,
};

/**
 * One section of the settings in the menu of board 67 (`SupplierSettingsFrame` draws the menu): the section in the address, the payments
 * when Stripe sends the supplier back, the answers otherwise. The sections keep their own saving: «Risposte alle richieste» has the save
 * bar of the mockup.
 */
function SupplierSettingsSectionPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const active = requestedSupplierSettingsTab(searchParams) ?? ANSWERS_TAB;
  const description = active === ANSWERS_TAB ? t('supplier.settingsFrame.sections.risposte.description') : undefined;
  return (
    <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="supplier-settings-page" data-section={active}>
      <ServicePageHeader icon={SECTION_ICONS[active]} title={t(`supplier.settingsFrame.sections.${active}.title`)} description={description} crumbs="auto" />
      <div data-testid="supplier-settings-panel">
        {active === 'piano' ? <SupplierPlanPanel /> : active === 'sito' ? <SupplierSitePanel /> : active === INVOICING_TAB ? <SupplierInvoicingPanel /> : active === PAYMENTS_TAB ? <SupplierPaymentsPanel /> : <AutoAcceptSection withSaveBar />}
      </div>
    </div>
  );
}

function SupplierSettingsTabsPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const workspace = useContext(WorkspaceContext);
  const { flags } = useFeatureFlags();
  const canOpen = useCommercialRouteAccess();
  const pages = getNavChildren(
    SETTINGS_PATH,
    workspace ? (contextKey: AppContextKey, permission: string) => workspace.hasPermission(contextKey, permission) : undefined,
    flags,
    canOpen,
  );
  const active: SettingsTab =
    requested === 'piano' || requested === 'sito' || requested === ANSWERS_TAB || requested === PAYMENTS_TAB || requested === INVOICING_TAB ? requested : stripeMarkOf(searchParams) !== null ? PAYMENTS_TAB : ANSWERS_TAB;

  const items: TabItem<SettingsTab>[] = [
    { value: ANSWERS_TAB, label: t('supplier.settings.tabs.answers'), testId: 'supplier-settings-tab-answers' },
    { value: PAYMENTS_TAB, label: t('supplier.settings.tabs.payments'), testId: 'supplier-settings-tab-payments' },
    { value: 'piano', label: t('supplierPlan.tab'), testId: 'supplier-settings-tab-plan' },
    { value: 'sito', label: t('supplierPlan.site'), testId: 'supplier-settings-tab-site' },
    { value: INVOICING_TAB, label: t('eInvoice.tab'), testId: 'supplier-settings-tab-invoicing' },
  ];

  return (
    <div className={cn(FOCUS_COLUMN, 'space-y-6')} data-testid="supplier-settings-page">
      <ServicePageHeader
        icon={Settings2}
        title={t('supplier.settings.title')}
        description={t('supplier.settings.description')}
        crumbs="auto"
      />
      <SettingsLinkGroups groups={groupSettingsEntries(pages, '', t)} />
      <Tabs
        label={t('supplier.settings.tabsLabel')}
        items={items}
        value={active}
        panelTestId="supplier-settings-panel"
        selectTestId="supplier-settings-tab-select"
        className="space-y-6"
      >
        {active === 'piano' ? <SupplierPlanPanel /> : active === 'sito' ? <SupplierSitePanel /> : active === INVOICING_TAB ? <SupplierInvoicingPanel /> : active === PAYMENTS_TAB ? <SupplierPaymentsPanel /> : <AutoAcceptSection />}
      </Tabs>
    </div>
  );
}
