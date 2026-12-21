import { useSearchParams } from 'react-router-dom';
import { PropertySettingsLinks } from '@/features/settings/property-settings-links';
import { canOpenHouseGuide, propertySettingsOptions } from '@/features/settings/property-settings-options';
import { AgencyPortalsPage } from './agency-portals-page';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { FocusBlock, PlainSection } from '@/components/shared/calm';
import { ORG_NAME_FIELD_ID, isOrgProfileIncomplete } from '@/features/settings/organization/org-profile';
import { OrganizationSettings } from '@/features/settings/organization/organization-settings-page';
import { useOrgSettings } from '@/features/settings/organization/use-org-settings';
import { PaymentsBody, PaymentsFocus } from '@/features/settings/payments-page';
import { isPaymentsMissing, useConnectPayments } from '@/features/settings/use-connect-payments';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { reachableEntry, type Reach } from './account-home-model';
import { canOpenMandates } from './use-agency-settings-catalog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { AgencyMandates } from './agency-mandates';
import { AgencySettingsDirectory } from './agency-settings-directory';
import { AccountPrivacySection } from './account-privacy-section';
import { settingsSectionId, settingsSectionOf } from './settings-sections';

const PAYMENTS_PATH = '/app/short-rent/settings/payments';
const SITE_APPEARANCE_PATH = '/app/short-rent/settings/site-appearance';
const BILLING_PATH = '/app/account/billing';

export function AccountSettingsPage() {
  const [params] = useSearchParams();
  const { contexts, hasPermission } = useWorkspace();
  const canOpen = useCommercialRouteAccess();
  const { t } = useTranslation();
  const shortProperties = contexts.some(c => c.contextKey === 'short-rent') && hasPermission('short-rent', 'property.read') && canOpen('/app/short-rent/properties');
  const { flags } = useFeatureFlags();
  if (params.get('section') === 'mandates' && canOpenMandates({ contexts, hasPermission }, flags, canOpen)) {
    return <div className="space-y-5">
      <PageHeader title={t('ownerMandate.clause.settings')} crumbs="auto" />
      <AgencyMandates />
    </div>;
  }
  if (params.has('portal') && shortProperties) return <AgencyPortalsPage />;
  if (params.has('option') && shortProperties) {
    const options = propertySettingsOptions(t, '', hasPermission('short-rent', 'property.write') && canOpen('/app/short-rent/properties/create'), canOpenHouseGuide(hasPermission, flags, canOpen)).filter(option => option.key === params.get('option'));
    if (options.length) return <div className="space-y-5">
      <PageHeader title={options[0].label} crumbs="auto" />
      <PropertySettingsLinks options={options} searching fromAgency />
    </div>;
  }
  return <AccountSettingsOverview />;
}

function AccountSettingsOverview() {
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const canOpen = useCommercialRouteAccess();
  const reach: Reach = { contexts, hasPermission };

  const selected = settingsSectionOf(params.get('section'));
  const orgSettings = useOrgSettings(selected === 'company' && isOrgBillingAdmin(contexts));
  const showPayments = canOpen(PAYMENTS_PATH) && reachableEntry([PAYMENTS_PATH], reach) !== undefined;
  const payments = useConnectPayments(selected === 'payments' && showPayments);

  const focus =
    orgSettings.data && isOrgProfileIncomplete(orgSettings.data) ? 'organization' : showPayments && isPaymentsMissing(payments) ? 'payments' : null;
  const billing = reachableEntry([BILLING_PATH], reach);
  const showPrivacy = isOrgBillingAdmin(contexts);

  if (!selected || (selected === 'payments' && !showPayments) || (selected === 'billing' && !billing) || (selected === 'privacy' && !showPrivacy)) return <div className="space-y-5">
    <PageHeader title={t('accountSettings.title')} crumbs="auto" />
    <AgencySettingsDirectory />
  </div>;

  return (
    <div className="min-w-0 space-y-5">
      {selected === 'company' && focus === 'organization' ? (
        <FocusBlock
          data-testid="account-settings-focus"
          tone="warning"
          kicker={t('accountSettings.focus.kicker')}
          title={t('accountSettings.focus.organization.title')}
          body={t('accountSettings.focus.organization.body')}
          primary={{
            label: t('accountSettings.focus.organization.action'),
            onClick: () => document.getElementById(ORG_NAME_FIELD_ID)?.focus(),
          }}
        />
      ) : null}
      {selected === 'payments' && focus === 'payments' ? <PaymentsFocus payments={payments} /> : null}

      {selected === 'company' && <PlainSection id={settingsSectionId('company')} className="scroll-mt-4" title={t('nav.organization')} data-testid="account-settings-organization">
          <p className="text-sm font-medium">{t('teamView.companyNote')}</p>
          <p className="text-sm text-foreground/70">{t('orgSettings.formDescription')}</p>
          <OrganizationSettings showSiteAppearanceLink={canOpen(SITE_APPEARANCE_PATH) && reachableEntry([SITE_APPEARANCE_PATH], reach) !== undefined} />
        </PlainSection>}

          {selected === 'payments' ? (
            <PlainSection id={settingsSectionId('payments')} className="scroll-mt-4" title={t('settings.connectPaymentsTitle')} data-testid="account-settings-payments">
              <p className="text-sm text-foreground/70">{t('settings.connectDescription')}</p>
              <PaymentsBody payments={payments} showAction={focus !== 'payments'} />
            </PlainSection>
          ) : null}

          {selected === 'billing' && billing ? (
            <PlainSection
              id={settingsSectionId('billing')}
              className="scroll-mt-4"
              title={t('accountSettings.billing.title')}
              actionLabel={t('accountSettings.billing.action')}
              href={billing.path + '?from=agency-settings'}
            >
              <p className="text-sm text-foreground/70">{t('accountSettings.billing.body')}</p>
            </PlainSection>
          ) : null}

          {selected === 'privacy' && <AccountPrivacySection />}
    </div>
  );
}
