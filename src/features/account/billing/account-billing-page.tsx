import { useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { HostFiscalDelegation } from '@/features/fiscal/fiscal-delegation-panel';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { PlainSection } from '@/components/shared/calm';
import { SettingsCard } from '@/components/shared/settings-card';
import { SectionCardsContext } from '@/contexts/section-cards-context';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { BrandLogo } from '@/components/shared/brand-logo';
import { BillingAdminRequired } from '@/features/billing/components/billing-admin-required';
import { signupRentalType } from '@/features/onboarding/commercial-model';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { toBillingReturnPath } from '@/lib/billing-routes';
import { usePlanTierLabel } from '@/hooks/use-plan-tier-label';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useBillingPlans, useOpenBillingPortal } from '@/queries/use-billing';
import { useCurrentUser, useEntitlement } from '@/queries/use-users';
import { arePricesPending, pickShownTier, readPlanUsage, type PortalHandle } from './account-billing-model';
import { CustomerPlatformInvoices } from '@/features/platform-fiscal/platform-fiscal-page';
import { BillingDataSection } from './billing-data-section';
import { AddonUsageSection } from './addon-usage-section';
import { CheckoutReturnNote } from './checkout-return-note';
import { PlanCompare } from './plan-compare';
import { CurrentOffer } from './current-offer';
import { BasePlan } from './base-plan';
import { PlanFocus } from './plan-focus';
import { WorkspaceAddons } from './workspace-addons';
import { SubscriptionStates } from './subscription-states';
import { needsPaymentAction } from '@/features/billing/billing-utils';
import { SubscriptionPaymentPanel } from '@/features/billing/payments/subscription-payment-panel';
import { revealSubscriptionPayment } from '@/features/billing/payments/subscription-payment-model';
import { isCheckoutSettled, useAccountSubscription } from './use-account-subscription';

const SUMMARY_COLUMNS = 'grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]';

export type AccountBillingView = 'summary' | 'plan' | 'details';

function AccountBillingBody({ view }: { view: AccountBillingView }) {
  const { t } = useTranslation();
  const planLabel = usePlanTierLabel();
  const { flags } = useFeatureFlags();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { planTier, user: commercialProfile, isLoading: profileLoading } = useCurrentUser();
  const entitlementQuery = useEntitlement();
  const plansQuery = useBillingPlans();
  const signup = commercialProfile?.commercialSignup;
  const { subscriptionQuery, checkoutReturn, timedOut } = useAccountSubscription();
  const portalMutation = useOpenBillingPortal(toBillingReturnPath(pathname));
  const [methodSlot, setMethodSlot] = useState<HTMLDivElement | null>(null);
  const compareRef = useRef<HTMLDetailsElement>(null);

  const portal: PortalHandle = { open: () => portalMutation.mutate(), pending: portalMutation.isPending };
  const inAppPayments = flags.subscriptionInAppPayments;
  const payment: PortalHandle = inAppPayments
    ? { open: () => { if (!revealSubscriptionPayment()) navigate('/app/account/billing?section=payment'); }, pending: false }
    : portal;

  const subscription = subscriptionQuery.data;
  const recovering = subscription && needsPaymentAction(subscription.status);
  const confirming = checkoutReturn === 'success' && !isCheckoutSettled(subscription);
  const base31 = subscription?.commercialCatalog === 4;
  const previousInvitation = commercialProfile?.previousOfferEligible === true && subscription?.status === 'none' && !signup;
  const reactivate = !!signup && (subscription?.status === 'none' || subscription?.status === 'canceled');
  const entitlement = entitlementQuery.data;
  const usage = readPlanUsage(entitlement);
  const openAccess = entitlement?.openAccess === true;
  const tier = subscription ? pickShownTier(openAccess, subscription, planTier) : null;
  const pricesPending = subscription ? arePricesPending(plansQuery.data, subscription.status) : false;
  const openPlans = () => {
    const section = compareRef.current;
    if (!section) return;
    section.open = true;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    section.scrollIntoView?.({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    section.querySelector('summary')?.focus();
  };

  const portalInHeader = inAppPayments && !!subscription && subscription.status !== 'none';

  let content: ReactNode;
  if (!subscription && subscriptionQuery.isError) {
    content = (
      <div role="alert" data-testid="billing-error" className="space-y-3">
        <p className="break-words text-sm text-destructive">{getProblemMessage(subscriptionQuery.error, t) ?? t('billing.settings.loadError')}</p>
        <Button type="button" variant="outline" onClick={() => void subscriptionQuery.refetch()}>
          {t('shared.errorFallback.tryAgain')}
        </Button>
      </div>
    );
  } else if (!subscription || !tier || profileLoading || entitlementQuery.isLoading || plansQuery.isPending) {
    // The plan block says different things once the entitlement and the plans are known (open access, prices not defined): it waits for
    // them, so that the words do not change under the person's eyes.
    content = (
      <div data-testid="billing-loading">
        <SkeletonCard lines={4} label={t('accountBilling.loading')} />
      </div>
    );
  } else {
    const returnNote = (
      <CheckoutReturnNote
        checkoutReturn={checkoutReturn}
        subscription={subscription}
        timedOut={timedOut}
        onRefresh={() => void subscriptionQuery.refetch()}
      />
    );
    const planBlock = !confirming && (base31 && !recovering ? <BasePlan key={JSON.stringify([commercialProfile?.orgId, subscription.roomQuantity])}
              subscription={subscription}
              usage={usage}
              editable={!!commercialProfile?.base31Purchasable?.includes(subscription.planTier === 'Agency' ? 'agency' : 'extra-home')
                && (subscription.status === 'active' || subscription.status === 'trialing')}
              onReactivate={reactivate ? () => navigate('/onboarding?mode=reactivate') : undefined}
            /> : <PlanFocus
              subscription={subscription}
              tier={tier}
              usage={usage}
              openAccess={openAccess}
              pricesPending={pricesPending}
              plansLabel={reactivate ? t('commercial.resumePayment') : t('site.pricing.title')}
              onOpenPlans={reactivate ? () => navigate('/onboarding?mode=reactivate') : openPlans}
              portal={payment}
            />);
    const paymentSection = inAppPayments && subscription.status !== 'none' ? <SubscriptionPaymentPanel scope="workspace" methodSlot={view === 'summary' ? methodSlot : undefined}
      reveal={new URLSearchParams(search).get('section') === 'payment'} />
      : !recovering && !confirming && <PlainSection title={t('accountBilling.payment.title')} data-testid="account-billing-payment">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <BrandLogo brand="Stripe" className="shrink-0" />
                  <p className="min-w-0 break-words text-sm">{t('accountBilling.payment.text')}</p>
                </div>
                {subscription.status !== 'none' ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-11 whitespace-normal py-2 text-center leading-tight"
                    onClick={portal.open}
                    loading={portal.pending}
                    data-testid="billing-portal-button"
                  >
                    {t('accountBilling.payment.open')}
                  </Button>
                ) : (
                  <p className="break-words text-sm text-foreground/70">{t('accountBilling.payment.noSubscription')}</p>
                )}
              </div>
            </PlainSection>;
    const compare = !recovering && !confirming && !base31 && !reactivate && (previousInvitation ? (
              <PlanCompare detailsRef={compareRef} plansQuery={plansQuery} subscription={subscription}
                tier={tier} usage={usage} portal={portal} onAlreadySubscribed={() => void subscriptionQuery.refetch()} />
            ) : <CurrentOffer detailsRef={compareRef} />);
    const billingData = <BillingDataSection subscription={subscription} reveal={view === 'details' || new URLSearchParams(search).get('section') === 'billing'} />;
    const states = <SubscriptionStates status={subscription.status} />;

    if (view === 'plan') {
      content = (
        <div className="space-y-4" data-testid="account-billing-plan-view">
          {returnNote}
          {planBlock}
          {compare}
        </div>
      );
    } else if (view === 'details') {
      content = (
        <div className="space-y-4" data-testid="account-billing-details-view">
          {returnNote}
          {paymentSection}
          {billingData}
          {states}
        </div>
      );
    } else content = (
      <>
        {returnNote}
        {inAppPayments && paymentSection}
        <div className={SUMMARY_COLUMNS}>
          <div className="min-w-0 space-y-4">
            {planBlock}
            {(signup || base31) && <AddonUsageSection returnPath={toBillingReturnPath(pathname)} />}
            {!confirming && base31 && commercialProfile?.workspaceSubscriptionActive && <WorkspaceAddons
              key={commercialProfile.org?.id}
              subscription={subscription}
              rentalType={commercialProfile.rentalType ?? (signup ? signupRentalType(signup) : 'Both')}
              pricesIncludeVat={false}
            />}
            {compare}
          </div>

          <div className="min-w-0 space-y-4">
            <div ref={setMethodSlot} className="empty:hidden" />
            {!inAppPayments && paymentSection}
            {billingData}
            <div id="subscription-invoices" tabIndex={-1} className="scroll-mt-6 empty:hidden"><CustomerPlatformInvoices orgKey={commercialProfile?.org?.id} /></div>
            {commercialProfile?.workspaceSubscriptionActive && <HostFiscalDelegation />}
            {signup && <SettingsCard title={t('commercial.rentalAreas')}>
              {signup.profile === 'agency' && <p className="text-sm">{t('commercial.agency.count', { count: subscription.roomQuantity ?? 0 })}</p>}
              <p className="text-sm text-muted-foreground">{t('commercial.manageAreasText')}</p>
              <Button asChild variant="outline"><Link to="/onboarding?mode=edit">{t('commercial.manageAreas')}</Link></Button>
            </SettingsCard>}
            {states}
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4" data-testid="account-billing-page">
      <PageHeader
        title={t('accountBilling.title')}
        description={tier ? t('accountBilling.description', { plan: base31 ? t(signup?.profile === 'agency' ? 'site.pricing.agency' : 'site.pricing.host') : planLabel(tier) }) : t('accountBilling.descriptionGeneric')}
        crumbs="auto"
        action={portalInHeader && (
          <Button type="button" variant="outline" className="h-auto min-h-10 whitespace-normal py-2" onClick={portal.open} loading={portal.pending} data-testid="billing-portal-button">
            <ExternalLink aria-hidden="true" className="size-4" />{t('subscriptionPayment.portal')}
          </Button>
        )}
      />
      <SectionCardsContext.Provider value>{content}</SectionCardsContext.Provider>
    </div>
  );
}

/** What CasaZen costs the organisation, how much of it is used and how it is paid, for its billing administrators. */
export function AccountBillingPage({ view = 'summary' }: { view?: AccountBillingView }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();

  if (!isOrgBillingAdmin(contexts)) {
    return (
      <div className="space-y-4" data-testid="account-billing-page">
        <PageHeader title={t('accountBilling.title')} description={t('accountBilling.descriptionGeneric')} crumbs="auto" />
        <BillingAdminRequired />
      </div>
    );
  }
  return <AccountBillingBody view={view} />;
}

export function AccountBillingPlanPage() {
  return <AccountBillingPage view="plan" />;
}

export function AccountBillingDetailsPage() {
  return <AccountBillingPage view="details" />;
}
