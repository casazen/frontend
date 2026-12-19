import { useEffect, useMemo, useRef, useState } from 'react';
import { clearCommercialDraft, readCommercialDraft, saveCommercialDraft } from './commercial-draft';
import { confirmWorkspaceAccess, PAYMENT_REQUIRED } from './confirm-workspace-access';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, Building2, Check, Home, LockKeyhole, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UsersApi } from '@/api/users.api';
import { CommercialSignupApi } from '@/api/commercial-signup.api';
import { useBillingPlans, useBillingSubscription, useOpenBillingPortal, useStartCheckout } from '@/queries/use-billing';
import { getProblemMessage } from '@/lib/api-errors';
import { getFirstPropertyRoute, getHomeRouteForRentalType, getStaleConsentDocuments } from '@/lib/onboarding';
import type { BillingPlan, RentalType, UserDetail } from '@/types';
import type { OnboardingConsentsPayload } from '@/types/onboarding.types';
import { ConsentsStep } from './components/consents-step';
import { addonsForTier, availableForCheckout, agencyBaseEstimate, allowsExtras, applicableAddons, commercialUnitPrice, signupRentalType, withoutDependents, withoutMissingRequirements, withRequiredAddons, type CommercialSelection, type SignupProfile } from './commercial-model';
import { useReloadLegalDocuments } from '@/queries/use-legal';
import { markSignupAttributionReady, syncSignupAttribution } from '@/lib/signup-attribution';
import { BillingProfileForm } from '@/features/billing/components/billing-profile-form';
import { toBillingProfileRequest } from '@/features/billing/billing-profile.schema';

import { SupplierPlanSummary } from '@/site/components/supplier-plans';
import { EXTRA_HOME, MODULES, SITE_PLANS } from '@/site/site-pricing';
import { quote } from '@/site/site-estimate';
import { BaseOffer } from './base-offer';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { SubscriptionPaymentPanel } from '@/features/billing/payments/subscription-payment-panel';
import { DesignPartnerField } from './components/design-partner-field';
import { partnerQuote, PARTNER_AI_TOKENS, PARTNER_SDI_DOCUMENTS } from './design-partner';
import type { DesignPartnerCode } from '@/api/design-partner.api';

const PROFILES = [
  { id: 'agency', icon: Building2 }, { id: 'owner', icon: Home },
  { id: 'supplier', icon: Wrench },
] as const;
const RENTAL_AREA_LABEL = {
  ShortTerm: 'commercial.shortRent',
  LongTerm: 'commercial.longRent',
  Both: 'commercial.bothAreas',
} as const satisfies Record<RentalType, string>;
const RENTAL_AREAS = ['ShortTerm', 'LongTerm', 'Both'] as const;
const STEPS = ['profile', 'features', 'summary', 'payment', 'ready'] as const;
type Step = typeof STEPS[number];
type CheckoutEdits = { rooms?: string; vatCount?: string; addons?: string[] };
const MAX_CHECKOUT_QUANTITY = 10_000;
const BASE_EXTRAS = ['ai', 'sdi'] as const;

export function CommercialSignupWizard({ profile }: { profile: UserDetail | undefined }) {
  const scopeKey = JSON.stringify([profile?.id, profile?.orgId, Boolean(profile?.commercialSignup)]);
  return <SignupFlow key={scopeKey} profile={profile} />;
}

function SignupFlow({ profile }: { profile: UserDetail | undefined }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const client = useQueryClient();
  const existing = profile?.commercialSignup;
  const profileId = profile?.id;
  const profileOrgId = profile?.orgId ?? null;
  const scope = useMemo(() => profileId ? { userId: profileId, orgId: profileOrgId } : null, [profileId, profileOrgId]);
  const [restored] = useState(() => profile?.previousOfferEligible === true && scope && !existing ? readCommercialDraft(scope) : null);
  const [offer, setOffer] = useState<'agency' | 'host' | null>(null);
  const [previous, setPrevious] = useState(Boolean(restored || existing));
  const [paused, setPaused] = useState<null | 'saved' | 'memory'>(null);
  const [showRestored, setShowRestored] = useState(Boolean(restored));
  const [nameError, setNameError] = useState(false);
  const agencyNameInput = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<CommercialSelection | null>(existing ?? restored?.values.selection ?? null);
  const [edits, setEdits] = useState<CheckoutEdits>({});
  const [partner, setPartner] = useState<DesignPartnerCode | null>(null);
  const [roomEstimate, setRoomEstimate] = useState(restored?.values.roomEstimate ?? '1');
  const [step, setStep] = useState<Step>(existing ? 'payment' : restored?.step ?? 'profile');
  const [consenting, setConsenting] = useState(false);
  const [consentsAttempt, setConsentsAttempt] = useState(0);
  const reloadLegal = useReloadLegalDocuments();
  const [provisioned, setProvisioned] = useState(!!profile?.orgId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base31 = selection?.catalog === 4;
  const plans = useBillingPlans(!base31 && step !== 'profile');
  const checkout = useStartCheckout();
  const portal = useOpenBillingPortal('/onboarding');
  const { flags } = useFeatureFlags();
  const subscription = useBillingSubscription({
    enabled: provisioned,
    pollInterval: data => step === 'payment' && params.get('checkout') === 'success' && data?.status !== 'active' && data?.status !== 'trialing' ? 2500 : false,
  });
  const hasSubscription = subscription.data && !['none', 'canceled'].includes(subscription.data.status);
  const catalogVersion = provisioned ? subscription.data?.commercialCatalog : undefined;
  const catalog = useQuery({
    queryKey: ['billing', 'commercial-catalog', catalogVersion ?? 'current'],
    queryFn: () => catalogVersion == null ? CommercialSignupApi.getCatalog() : CommercialSignupApi.getSubscriptionCatalog(catalogVersion),
    enabled: !base31 && step !== 'profile' && (!provisioned || !!subscription.data),
  });
  const meteredAgency = !base31 && (!hasSubscription || subscription.data?.usesMeteredAgencyBilling !== false);
  const paid = subscription.data?.status === 'active' || subscription.data?.status === 'trialing';
  const currentStep = paid ? 'ready' : step;
  const listedPlan = plans.data?.find(item => item.tier === selection?.planTier);
  const plan = listedPlan?.tier === 'Agency' && meteredAgency ? {
    ...listedPlan,
    agencyTariff: listedPlan.agencyTariff && catalogVersion === 1 ? { ...listedPlan.agencyTariff, minimumUnits: 0 } : listedPlan.agencyTariff,
    priceMonthly: listedPlan.agencyTariff?.bands[0]?.unitPrice ?? 0,
    purchasable: listedPlan.agencyTariff?.purchasable === true,
  } : listedPlan;
  const rentalArea = selection ? signupRentalType(selection) : 'ShortTerm';
  const isAgency = selection?.profile === 'agency';
  const addons = applicableAddons(addonsForTier(catalog.data ?? [], selection?.planTier ?? 'Starter', meteredAgency), rentalArea);
  const includedAddons = addons.filter(addon => selection && addon.includedInPlans?.includes(selection.planTier));
  const optionalAddons = addons.filter(addon => !includedAddons.includes(addon));
  const selectedExtras = selection?.addons.filter(code => !includedAddons.some(addon => addon.code === code)) ?? [];
  const includedFeatures = [
    ...(rentalArea !== 'LongTerm' ? [t('commercial.baseShort')] : []),
    ...(rentalArea !== 'LongTerm' && selection?.planTier === 'Starter' ? [t('commercial.icalSync')] : []),
    ...(rentalArea !== 'ShortTerm' ? [t('commercial.baseLong')] : []),
    t('commercial.baseCommon'),
    ...(isAgency ? [t('commercial.mandates')] : []),
    ...(plan?.features ?? []),
    ...includedAddons.flatMap(addon => addon.code === 'channels'
      ? [t('commercial.otaSync'), t('commercial.otaContentSync'), t('commercial.otaMessaging')]
      : [addon.code === 'identification' ? t('commercial.nativeId') : t(`commercial.addons.${addon.code}.title`)]),
  ];
  const showEstimate = !base31 && currentStep !== 'ready' && (!isAgency || (!provisioned && (step === 'features' || step === 'summary')));
  const estimatingHost = selection?.profile === 'owner' && !provisioned;
  const estimateQuantity = isAgency || estimatingHost ? Number(roomEstimate) : 1;
  const properties = estimatingHost ? estimateQuantity : Math.max(1, subscription.data?.billablePropertyCount ?? 1);
  const overLimit = estimatingHost && plan && plan.unitAllowance >= 0 && properties > plan.unitAllowance;
  const validEstimate = Number.isSafeInteger(estimateQuantity) && (isAgency ? roomEstimate !== '' && estimateQuantity >= 0 && estimateQuantity <= 10000 : estimateQuantity >= 1 && estimateQuantity <= 100000);
  const unitTotal = selection ? commercialUnitPrice(plan, addons, selection, properties) : null;
  const baseEstimate = isAgency ? agencyBaseEstimate(plan?.agencyTariff, estimateQuantity) : plan?.priceMonthly ?? null;
  const customQuote = isAgency && !!plan?.agencyTariff && estimateQuantity >= plan.agencyTariff.quoteFrom;
  const total = plan && baseEstimate !== null && unitTotal !== null && validEstimate && !overLimit
    ? baseEstimate + (unitTotal - plan.priceMonthly) * (isAgency ? estimateQuantity : 1) : null;
  const activationLabel = t(isAgency ? 'commercial.agency.continue' : 'commercial.continuePayment');
  const money = (amount: number, currency = plan?.currency ?? 'EUR') => new Intl.NumberFormat(i18n.language, { style: 'currency', currency }).format(amount);
  const priceText = (item: BillingPlan) => item.priceMonthly > 0 ? money(item.priceMonthly, item.currency) : t('commercial.pricePending');
  const pendingPayment = params.get('checkout') === 'success' && !paid;
  const canGoBack = currentStep === 'features' || (currentStep === 'summary' && !provisioned) ||
    (currentStep === 'payment' && !pendingPayment && !base31);
  const agencyValid = selection?.profile !== 'agency' || (!!selection.agencyName?.trim() && selection.agencyName.trim().length <= 200);
  const pricingError = plans.isError || catalog.isError || (provisioned && subscription.isError);
  const loadingPrices = !base31 && (plans.isPending || catalog.isPending);
  const canEditBase = base31 && currentStep === 'payment' && !!subscription.data && !subscription.isError && !hasSubscription && !pendingPayment;
  const minimumRooms = canEditBase ? Math.max(1, subscription.data?.billablePropertyCount ?? 0) : 1;
  const roomText = edits.rooms ?? String(Math.max(minimumRooms, selection?.rooms ?? 1));
  const vatText = edits.vatCount ?? String(Math.max(1, selection?.vatCount ?? 0));
  const checkoutAddons = edits.addons ?? selection?.addons ?? [];
  const withSdi = checkoutAddons.includes('sdi');
  const validRooms = /^\d+$/.test(roomText) && Number(roomText) >= minimumRooms && Number(roomText) <= MAX_CHECKOUT_QUANTITY;
  const validVats = !withSdi || (/^\d+$/.test(vatText) && Number(vatText) >= 1 && Number(vatText) <= MAX_CHECKOUT_QUANTITY);
  const partnerCode = flags.designPartnerProgram ? partner?.code : undefined;
  const checkoutBase = base31 ? {
    ...selection, rooms: Number(roomText), addons: checkoutAddons, vatCount: withSdi ? Number(vatText) : 0,
    ...(partnerCode ? { partnerCode } : {}),
  } : null;
  const baseQuote = checkoutBase && validRooms && validVats
    ? quote(isAgency ? 'agency' : 'host', checkoutBase.rooms, checkoutAddons.includes('ai'), checkoutBase.vatCount) : null;
  const partnerTotals = baseQuote && checkoutBase && partner && partnerCode
    ? partnerQuote(baseQuote.base, checkoutAddons.includes('ai'), checkoutBase.vatCount, partner.percentOff) : null;
  const canPay = checkoutBase
    ? canEditBase && !!baseQuote && availableForCheckout(checkoutBase, profile?.base31Purchasable)
    : !overLimit && (!estimatingHost || validEstimate) && !pricingError && !loadingPrices && (!isAgency || !!plan?.agencyTariff) && unitTotal !== null && agencyValid && !!plan?.purchasable && selection?.addons.every(code => addons.some(a => a.code === code && a.purchasable)) === true;

  function editCheckout(change: CheckoutEdits) {
    setError(null);
    setEdits(current => ({ ...current, ...change }));
  }

  useEffect(() => {
    document.getElementById('commercial-title')?.focus();
  }, [currentStep, consenting, paused, consentsAttempt]);

  useEffect(() => {
    if (scope && !existing && !provisioned && !paid && selection && (step === 'profile' || step === 'features' || step === 'summary')) {
      saveCommercialDraft(scope, step, selection, roomEstimate);
    }
  }, [scope, existing, provisioned, paid, selection, step, roomEstimate]);

  function pause() {
    if (!selection || (step !== 'features' && step !== 'summary')) return;
    const saved = scope && saveCommercialDraft(scope, step, selection, roomEstimate);
    setConsenting(false);
    setPaused(saved ? 'saved' : 'memory');
    setShowRestored(false);
  }

  function review() {
    setShowRestored(false);
    if (!agencyValid) {
      setNameError(true);
      agencyNameInput.current?.focus();
      return;
    }
    setStep('summary');
  }

  function chooseProfile(value: SignupProfile) {
    if (value === 'supplier') { navigate('/register'); return; }
    if (!previous && (value === 'owner' || value === 'agency')) {
      setOffer(value === 'owner' ? 'host' : 'agency');
      return;
    }
    if (selection?.profile !== value) {
      setRoomEstimate('1');
      setSelection({ profile: value, rentalArea: 'ShortTerm', planTier: value === 'agency' ? 'Agency' : 'Starter', rooms: 1, addons: [] });
    }
    setNameError(false);
    setShowRestored(false);
    setError(null);
    setStep('features');
  }

  function goBack() {
    setError(null);
    if (consenting) setConsenting(false);
    else if (currentStep === 'payment') setStep('summary');
    else if (currentStep === 'summary') setStep('features');
    else setStep('profile');
  }

  function chooseRentalArea(area: RentalType) {
    if (!selection) return;
    const eligible = applicableAddons(addonsForTier(catalog.data ?? [], selection.planTier, meteredAgency), area);
    const kept = selection.addons.filter(code => eligible.some(addon => addon.code === code));
    setSelection({ ...selection, rentalArea: area, addons: withoutMissingRequirements(kept, eligible, selection.planTier) });
  }

  function choosePlan(tier: BillingPlan['tier']) {
    if (!selection) return;
    const nextAddons = applicableAddons(addonsForTier(catalog.data ?? [], tier, meteredAgency), rentalArea);
    const kept = selection.addons.filter(code => {
      const next = nextAddons.find(addon => addon.code === code);
      if (!allowsExtras(tier, code) || !next?.purchasable || next.priceMonthly === null) return false;
      return !next.includedInPlans?.includes(selection.planTier) || next.includedInPlans.includes(tier);
    });
    setSelection({ ...selection, planTier: tier, addons: withoutMissingRequirements(kept, nextAddons, tier) });
  }

  async function provision(consents: OnboardingConsentsPayload, base?: CommercialSelection) {
    if (!base && !profile?.previousOfferEligible) return;
    const signup = base ?? (selection && { ...selection, addons: [...selectedExtras, ...includedAddons.map(addon => addon.code)] });
    if (!signup) return;
    setBusy(true); setError(null);
    try {
      const result = await UsersApi.postOnboarding({ rentalType: signupRentalType(signup), commercialSignup: signup, consents });
      setOffer(null);
      setSelection(signup);
      if (scope) clearCommercialDraft(scope);
      if (result.orgProvisioned) { markSignupAttributionReady(); await syncSignupAttribution(); }
      await client.invalidateQueries({ queryKey: ['me'] });
      setProvisioned(true);
      setConsenting(false);
      setStep('payment');
    } catch (err) {
      if (getStaleConsentDocuments(err)) {
        setConsentsAttempt(attempt => attempt + 1);
        void reloadLegal();
      }
      setError(getProblemMessage(err, t) ?? t('commercial.failed'));
    } finally { setBusy(false); }
  }

  async function enter() {
    if (!paid || !selection) return;
    setBusy(true); setError(null);
    try {
      const target = await confirmWorkspaceAccess(client, me => {
        if (me.workspaceSubscriptionActive !== true) throw new Error(PAYMENT_REQUIRED);
        const area = me.rentalType ?? (me.commercialSignup ? signupRentalType(me.commercialSignup) : rentalArea);
        return me.hasProperties === false ? getFirstPropertyRoute(area) : getHomeRouteForRentalType(area);
      });
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error && err.message === PAYMENT_REQUIRED
        ? t(isAgency ? 'commercial.agency.pending' : 'commercial.paymentPending')
        : getProblemMessage(err, t) ?? t('onboardingAccess.description'));
    }
    finally { setBusy(false); }
  }

  const headingKey = consenting ? 'consents' : currentStep;
  const descriptionKey = !base31 && isAgency && ['consents', 'summary', 'payment', 'ready'].includes(headingKey)
    ? 'commercial.agency.setupDescription' : `commercial.descriptions.${headingKey}`;
  const tariff = isAgency && meteredAgency ? plan?.agencyTariff : null;
  const agencyRates = tariff && <div className="space-y-2 text-sm">
    <dl className="space-y-1">{tariff.bands.map((band, i) => <div key={band.upTo} className="flex justify-between gap-4">
      <dt>{t('commercial.agency.band', { from: i === 0 ? tariff.minimumUnits ?? 0 : tariff.bands[i - 1].upTo + 1, to: band.upTo })}</dt>
      <dd>{money(band.unitPrice)}{t('commercial.perRoomMonth')}</dd>
    </div>)}</dl>
    <p>{t(plan?.pricesIncludeVat ? 'commercial.agency.minimumVatIncluded' : 'commercial.agency.minimum', { amount: money(agencyBaseEstimate(tariff, 0) ?? tariff.minimum), threshold: tariff.quoteFrom })}</p>
    {!!tariff.minimumUnits && <p>{t('commercial.agency.minimumUnits', { count: tariff.minimumUnits })}</p>}
  </div>;
  if (offer) return <BaseOffer separateSdi={profile?.separateSdi} plan={offer} available={profile?.base31Purchasable} back={() => { setError(null); setOffer(null); }}
    busy={busy} error={error} attempt={consentsAttempt} confirm={(signup, payload) => void provision(payload, signup)} />;
  return (
    <main className="min-h-dvh bg-[#f6f4f0] text-[#1f3a3d]" data-testid="commercial-signup">
      <header className="border-b border-[#1f3a3d]/10 bg-white/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <CasaZenLogo size={34} />
          <span className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4" aria-hidden="true" />{t('commercial.secure')}</span>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        {paused ? <section className="mx-auto max-w-lg space-y-5 rounded-md border bg-white p-5 sm:p-7">
          <h1 id="commercial-title" tabIndex={-1} className="text-2xl font-semibold outline-none">{t('commercial.pauseTitle')}</h1>
          <p>{t(paused === 'saved' ? 'commercial.pauseSaved' : 'commercial.pauseMemory')}</p>
          {selection && (
            <dl className="divide-y border-y text-sm">
              {[
                [t('commercial.labels.profile'), t(`commercial.profiles.${selection.profile}.title`)],
                [t('commercial.labels.area'), t(RENTAL_AREA_LABEL[rentalArea])],
                [t('commercial.labels.plan'), plan?.displayName ?? selection.planTier],
              ].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 py-3">
                <dt className="text-muted-foreground">{label}</dt><dd className="font-medium">{value}</dd>
              </div>)}
            </dl>
          )}
          <p className="text-sm font-medium">{t('commercial.resumeFrom', { step: t(`commercial.steps.${step}`) })}</p>
          <Button onClick={() => setPaused(null)}>{t('commercial.resume')}</Button>
        </section> : <>
        <ol aria-label={t('commercial.progress')} className="mb-4 flex gap-2 border-b pb-4 sm:mb-6 sm:gap-5">
          {STEPS.map((item, index) => {
            const active = STEPS.indexOf(currentStep);
            return <li key={item} aria-current={item === currentStep ? 'step' : undefined} className="min-w-0 flex-1">
              <div className={`mb-3 h-1 rounded-full ${index <= active ? 'bg-[#1f3a3d]' : 'bg-[#1f3a3d]/10'}`} />
              <span className={`flex items-center gap-2 text-xs sm:text-sm ${index === active ? 'font-semibold' : 'text-muted-foreground'}`}>
                <span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[10px]">{index < active ? <Check className="size-3" aria-hidden="true" /> : index + 1}</span>
                <span className="sr-only sm:not-sr-only">{t(isAgency && item === 'payment' ? 'commercial.agency.billing' : `commercial.steps.${item}`)}</span>
              </span>
            </li>;
          })}
        </ol>
        <p className="mb-4 text-sm font-medium sm:hidden">{t('commercial.stepPosition', { current: STEPS.indexOf(currentStep) + 1, total: STEPS.length, step: t(isAgency && currentStep === 'payment' ? 'commercial.agency.billing' : `commercial.steps.${currentStep}`) })}</p>
        {canGoBack && <Button type="button" variant="outline" className="mb-5" onClick={goBack} disabled={busy || checkout.isPending || checkout.isSuccess || portal.isPending}>
          <ArrowLeft className="size-4" aria-hidden="true" />{t('commercial.back')}
        </Button>}
        <div className="mb-6 max-w-3xl space-y-3">
          <h1 id="commercial-title" tabIndex={-1} className="font-display text-3xl font-medium tracking-tight outline-none sm:text-4xl">{t(isAgency && consenting ? 'commercial.agency.consents' : `commercial.headings.${headingKey}`)}</h1>
          <p className="text-base leading-relaxed text-muted-foreground">{t(!previous && currentStep === 'profile' ? profile?.base31Purchasable?.length ? 'commercial.baseCheckout' : 'commercial.pendingList' : descriptionKey)}</p>
          {previous && !provisioned && <p className="text-sm">{t('commercial.previousNote')}</p>}
          {showRestored && <p role="status" className="text-sm font-medium">{t('commercial.restored')}</p>}
          {!provisioned && !existing && (currentStep === 'features' || currentStep === 'summary') &&
            <Button type="button" variant="link" disabled={busy} className="min-h-11 px-0" onClick={pause}>{t('commercial.pause')}</Button>}
        </div>
        {error && <p role="alert" className="mb-5 rounded-xl border border-destructive/30 bg-white p-4 text-sm text-destructive">{error}</p>}

        {currentStep === 'profile' && <>
          <div className="max-w-3xl divide-y border-y">
            {PROFILES.map(({ id, icon: Icon }) => <button key={id} type="button" onClick={() => chooseProfile(id)} data-testid={`signup-profile-${id}`} className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:p-6">
              <span className="grid size-8 place-items-center text-muted-foreground"><Icon className="size-6" aria-hidden="true" /></span>
              <span className="space-y-0.5"><span className="block text-base font-semibold">{t(`commercial.profiles.${id}.title`)}</span><span className="block text-sm leading-relaxed text-muted-foreground">{t(`commercial.profiles.${id}.text`)}</span><span className="block pt-1 text-xs font-medium text-[#b34d25]">{!previous && id !== 'supplier' ? t(id === 'agency' ? 'site.pricing.rateNote' : 'site.pricing.hostRate', { price: money(SITE_PLANS[0].monthly), first: money(SITE_PLANS[1].monthly), extra: money(EXTRA_HOME) }) : t(`commercial.profiles.${id}.hint`)}</span></span>
              <ArrowRight className="mt-1 size-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </button>)}
          </div>
          <details className="max-w-3xl text-sm" data-testid="supplier-plans">
            <summary className="cursor-pointer py-3 font-medium">{t('startFlow.supplierPlans')}</summary>
            <SupplierPlanSummary />
          </details>
          <p className="mt-3 text-sm text-muted-foreground">{t('commercial.invitationOnly')}</p>
          {profile?.previousOfferEligible && <Button variant="link" data-testid="previous-offer" onClick={() => setPrevious(!previous)}>
            {t(previous ? 'commercial.back' : 'commercial.previous')}
          </Button>}
        </>}

        {selection && currentStep !== 'profile' && <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
            {currentStep !== 'ready' && (pricingError ? <div role="alert" className="space-y-3 rounded-xl border bg-white p-5">
              <p>{t('commercial.catalogError')}</p>
              <Button variant="outline" onClick={() => {
                if (plans.isError) void plans.refetch();
                if (catalog.isError) void catalog.refetch();
                if (provisioned && subscription.isError) void subscription.refetch();
              }}>{t('commercial.retry')}</Button>
            </div> : loadingPrices ? <p role="status">{t('commercial.loading')}</p> : null)}
            {currentStep === 'features' && <>
              <fieldset className="space-y-3">
                <legend className="text-lg font-semibold">{t('commercial.chooseRentalArea')}</legend>
                <div className="flex flex-wrap gap-3">
                  {RENTAL_AREAS.map(area => <label key={area} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border bg-white px-4">
                    <input type="radio" name="rental-area" value={area} checked={rentalArea === area} onChange={() => chooseRentalArea(area)} className="accent-[#1f3a3d]" />
                    {t(RENTAL_AREA_LABEL[area])}
                  </label>)}
                </div>
              </fieldset>
              {selection.profile === 'agency' ? <section className="space-y-4 rounded-md border bg-white p-6">
                <h2 className="text-lg font-semibold">{t('commercial.agency.create')}</h2>
                <label className="block space-y-2 text-sm font-medium" htmlFor="signup-agency-name"><span>{t('commercial.agency.name')}</span><input id="signup-agency-name" ref={agencyNameInput} aria-invalid={nameError && !agencyValid} aria-describedby={nameError && !agencyValid ? 'signup-agency-error' : undefined} autoComplete="organization" required maxLength={200} value={selection.agencyName ?? ''} onChange={event => setSelection({ ...selection, agencyName: event.target.value })} className="block min-h-11 w-full rounded-lg border bg-background px-3 text-base" /></label>
                {nameError && !agencyValid && <p id="signup-agency-error" role="alert" className="text-sm text-destructive">{t('commercial.agencyNameRequired')}</p>}
                <p className="rounded-xl bg-[#edf2ef] p-4 text-sm">{t('commercial.agency.admin')}</p>
                <h3 className="font-semibold">{t('commercial.agency.title')}</h3>
                <p className="text-sm text-muted-foreground">{t('commercial.agency.explanation')}</p>
                <label className="block space-y-2 text-sm font-medium" htmlFor="signup-rooms"><span>{t('commercial.agency.rooms')}</span><input id="signup-rooms" type="number" min={0} max={10000} step={1} value={roomEstimate} onChange={event => setRoomEstimate(event.target.value)} aria-describedby={plan?.agencyTariff?.minimumUnits ? 'signup-rooms-hint' : undefined} className="block min-h-11 w-32 rounded-lg border bg-background px-3 text-base" /></label>
                {!!plan?.agencyTariff?.minimumUnits && <p id="signup-rooms-hint" className="text-xs text-muted-foreground">{t('commercial.agency.roomsHint', { count: plan.agencyTariff.minimumUnits })}</p>}
                {agencyRates}
              </section> : <section className="space-y-3">
                <h2 className="text-lg font-semibold">{t('commercial.choosePlan')}</h2>
                {estimatingHost && <>
                  <label className="block text-sm font-medium">{t('commercial.hostHomes')}
                    <input type="number" min={1} max={100000} inputMode="numeric" value={roomEstimate}
                      aria-invalid={!validEstimate} className="mt-2 block min-h-11 w-32 rounded-lg border bg-background px-3 text-base"
                      onChange={event => {
                        setRoomEstimate(event.target.value);
                        const count = event.target.valueAsNumber;
                        if (!Number.isSafeInteger(count) || count < 1 || !plans.data) return;
                        const recommended = plans.data.filter(item => item.tier !== 'Agency' && (item.unitAllowance < 0 || item.unitAllowance >= count))
                          .sort((a, b) => (a.unitAllowance < 0 ? Infinity : a.unitAllowance) - (b.unitAllowance < 0 ? Infinity : b.unitAllowance))[0];
                        if (recommended && selection.planTier !== recommended.tier && (selection.addons.length === 0 || (plan && plan.unitAllowance >= 0 && count > plan.unitAllowance))) choosePlan(recommended.tier);
                      }} />
                  </label>
                  {(!validEstimate || overLimit) && <p role="alert" className="text-sm text-destructive">{t(overLimit ? 'commercial.hostLimit' : 'commercial.hostInvalid')}</p>}
                </>}
                <div className="grid gap-3 sm:grid-cols-3">{(plans.data ?? []).filter(item => item.tier !== 'Agency').map(item => <button type="button" key={item.tier} disabled={estimatingHost && item.unitAllowance >= 0 && properties > item.unitAllowance} onClick={() => choosePlan(item.tier)} aria-pressed={item.tier === selection.planTier} className={`min-h-36 disabled:opacity-50 rounded-xl border-2 bg-white p-4 text-left ${item.tier === selection.planTier ? 'border-[#1f3a3d]' : 'border-transparent shadow-sm'}`}>
                  <span className="flex items-center justify-between gap-2 font-semibold">{item.displayName}{item.tier === selection.planTier && <Check className="size-4" aria-hidden="true" />}</span>
                  <span className="mt-3 block text-lg font-semibold">{priceText(item)}</span><span className="block text-xs text-muted-foreground">{t(item.pricesIncludeVat ? 'commercial.perMonthVatIncluded' : 'commercial.perMonth')}</span>
                  <span className="mt-2 block text-xs text-muted-foreground">{item.unitAllowance < 0 ? t('commercial.unlimited') : t('commercial.properties', { count: item.unitAllowance })}</span>
                </button>)}</div>
              </section>}
              <section className="rounded-md border bg-white p-6">
                <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Check className="size-5" aria-hidden="true" />{t('commercial.included')}</h2>
                <ul className="grid gap-3 text-sm sm:grid-cols-2">{includedFeatures.map(feature => <li key={feature} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[#467b67]" aria-hidden="true" />{feature}</li>)}</ul>
              </section>
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5" aria-hidden="true" />{t('commercial.extras')}</h2>
                <p className="text-sm text-muted-foreground">{t('commercial.extrasDescription')}</p>
                {!allowsExtras(selection.planTier) && <p className="flex gap-2 rounded-xl bg-[#efe8dc] p-4 text-sm"><LockKeyhole className="size-4 shrink-0" aria-hidden="true" />{t('commercial.proRequired')}</p>}
                <div className="grid gap-3 sm:grid-cols-2">{optionalAddons.map(addon => {
                  const selected = selection.addons.includes(addon.code);
                  const missingRequirement = addon.requires?.some(code => !addons.some(required =>
                    required.code === code && allowsExtras(selection.planTier, code) && required.purchasable && required.priceMonthly != null));
                  const disabled = !selected && (!allowsExtras(selection.planTier, addon.code) || !addon.purchasable || addon.priceMonthly === null || missingRequirement);
                  return <label key={addon.code} className={`flex gap-3 rounded-xl border bg-white p-5 ${disabled ? 'opacity-70' : 'cursor-pointer hover:border-[#1f3a3d]'} ${selected ? 'ring-1 ring-[#1f3a3d]' : ''}`}>
                    <input type="checkbox" disabled={disabled} checked={selected} onChange={event => setSelection({ ...selection, addons: event.target.checked ? withRequiredAddons([...selection.addons, addon.code], addons) : withoutDependents(selection.addons, addon.code, addons) })} className="mt-1 size-4 shrink-0 accent-[#1f3a3d]" />
                    <span className="space-y-1"><span className="block text-sm font-semibold">{t(`commercial.addons.${addon.code}.title`)}</span><span className="block text-xs leading-relaxed text-muted-foreground">{t(`commercial.addons.${addon.code}.text`, { count: addon.includedMonthlySends ?? 0 })}</span>{!!addon.requires?.length && <span className="block text-xs text-muted-foreground">{t('commercial.requiresFiscal')}</span>}{allowsExtras(selection.planTier, addon.code) && <span className="block pt-1 text-xs font-medium">{addon.priceMonthly === null ? t('commercial.pricePending') : !addon.purchasable ? t('commercial.unavailable') : `${money(addon.priceMonthly, addon.currency)}${t(selection.profile === 'agency' ? 'commercial.perRoomMonth' : 'commercial.monthSuffix')}`}{!isAgency && addon.purchasable && addon.pricePerPropertyMonthly != null && <span className="block">{t('commercial.plusPerProperty', { amount: money(addon.pricePerPropertyMonthly, addon.currency) })}{t('commercial.perPropertyMonth')}</span>}</span>}</span>
                  </label>;
                })}</div>
              </section>
              <div className="flex justify-end gap-3"><Button onClick={review} disabled={overLimit || (estimatingHost && !validEstimate) || !plan || plans.isError || catalog.isPending || catalog.isError}>{t('commercial.review')}<ArrowRight className="size-4" /></Button></div>
            </>}

            {currentStep === 'summary' && (!consenting ? <section className="space-y-5 rounded-md border bg-white p-6">
              <h2 className="text-xl font-semibold">{t('commercial.yourSetup')}</h2>{selection.profile === 'agency' && <p className="font-medium">{selection.agencyName}</p>}
              <dl className="space-y-4 text-sm">{[{ label: t('commercial.labels.profile'), value: t(`commercial.profiles.${selection.profile}.title`) }, { label: t('commercial.labels.area'), value: t(RENTAL_AREA_LABEL[rentalArea]) }, { label: t('commercial.labels.plan'), value: plan?.displayName ?? selection.planTier }].map(({ label, value }) => <div key={label} className="flex flex-wrap justify-between gap-2 border-b pb-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium">{value}</dd></div>)}</dl>
              <h3 className="font-semibold">{t('commercial.selectedExtras')}</h3>
              {selectedExtras.length ? <ul className="space-y-2 text-sm">{selectedExtras.map(code => <li key={code} className="flex items-center gap-2"><Check className="size-4" />{t(`commercial.addons.${code}.title`)}</li>)}</ul> : <p className="text-sm text-muted-foreground">{t('commercial.noExtras')}</p>}
              <div className="flex flex-wrap justify-between gap-3"><Button variant="outline" onClick={() => setStep('features')}>{t('commercial.edit')}</Button><Button onClick={() => { setShowRestored(false); if (provisioned) setStep('payment'); else setConsenting(true); }} disabled={!provisioned && !canPay}>{provisioned ? t('onboardingAccess.backToBilling') : t('startFlow.review')}<ArrowRight className="size-4" /></Button></div>
              {!provisioned && !canPay && !pricingError && !loadingPrices && <p role="status" className="text-sm text-muted-foreground">{t('commercial.notPurchasable')}</p>}
            </section> : <ConsentsStep key={consentsAttempt} onBack={() => setConsenting(false)} onContinue={payload => void provision(payload)} isLoading={busy} continueLabel={activationLabel} />)}

            {(currentStep === 'payment' || (currentStep === 'summary' && provisioned)) && <section hidden={currentStep !== 'payment'} className="space-y-5 rounded-md border bg-white p-6">
              {canEditBase && <fieldset className="space-y-3" disabled={busy || checkout.isPending || checkout.isSuccess}>
                <legend className="font-semibold">{t('commercial.editCheckout')}</legend>
                <label className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  {t('commercial.propertySlots')}
                  <Input type="number" inputMode="numeric" className="w-28" required min={minimumRooms} max={MAX_CHECKOUT_QUANTITY}
                    value={roomText} aria-invalid={!validRooms} onChange={event => editCheckout({ rooms: event.target.value })} />
                </label>
                {minimumRooms > 1 && <p className="text-sm text-muted-foreground">{t('commercial.minimumSlots', { count: minimumRooms })}</p>}
                {BASE_EXTRAS.map(code => {
                  const checked = checkoutAddons.includes(code);
                  if (profile?.separateSdi && code === 'sdi' && !checked)
                    return <p key={code} className="text-sm text-muted-foreground">{t('commercial.sdiByIssuer')}</p>;
                  const available = profile?.base31Purchasable?.includes(code);
                  return <label key={code} className="flex min-h-11 items-center gap-3 text-sm">
                    <input type="checkbox" checked={checked} disabled={!checked && !available} onChange={event => editCheckout({
                      addons: event.target.checked ? [...checkoutAddons, code] : checkoutAddons.filter(item => item !== code),
                    })} />
                    <span>{t(`site.pricing.${code}`)} · {t(code === 'ai' ? 'commercial.pricePerOrg' : 'commercial.pricePerVat', { price: money(MODULES[code].monthly) })}
                      {!available && <span className="block text-muted-foreground">{t(checked ? 'commercial.removeUnavailable' : 'commercial.unavailable')}</span>}
                    </span>
                  </label>;
                })}
                {withSdi && <label className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  {t('commercial.vatCount')}
                  <Input type="number" inputMode="numeric" className="w-28" required min={1} max={MAX_CHECKOUT_QUANTITY}
                    value={vatText} aria-invalid={!validVats} onChange={event => editCheckout({ vatCount: event.target.value })} />
                </label>}
                {(!validRooms || !validVats) && <p role="alert" className="text-sm text-destructive">{t('commercial.checkoutQuantities')}</p>}
                {flags.designPartnerProgram && <DesignPartnerField value={partner} onChange={code => { setError(null); setPartner(code); }} />}
              </fieldset>}
              {baseQuote && checkoutBase && <div className="space-y-2 rounded-xl bg-muted/40 p-4" aria-live="polite" data-testid="base-checkout-summary">
                <h2 className="font-semibold">{t(isAgency ? 'site.pricing.agency' : 'site.pricing.host')} · {t('site.pricing.units', { count: checkoutBase.rooms })}</h2>
                {selection.agencyName && <p>{selection.agencyName}</p>}
                <p>{t(RENTAL_AREA_LABEL[rentalArea])}</p>
                <p>{t('site.pricing.base')} · {money(baseQuote.base)}</p>
                {baseQuote.ai > 0 && <p>{t('site.pricing.ai')} · {money(baseQuote.ai)}</p>}
                {partnerTotals && partnerTotals.aiPackage > 0 && <p>{t('commercial.designPartner.aiPackage', { tokens: PARTNER_AI_TOKENS })} · {money(partnerTotals.aiPackage)}</p>}
                {baseQuote.sdi > 0 && <p>{t('site.pricing.sdi')} × {checkoutBase.vatCount} · {money(baseQuote.sdi)}</p>}
                {partnerTotals && partnerTotals.sdiPackage > 0 && <p>{t('commercial.designPartner.sdiPackage', { documents: PARTNER_SDI_DOCUMENTS })} × {checkoutBase.vatCount} · {money(partnerTotals.sdiPackage)}</p>}
                {partnerTotals && partner ? <>
                  <p>{t('commercial.designPartner.listPrice')} · {money(partnerTotals.list)}</p>
                  <p>{t('commercial.designPartner.discount', { percent: partner.percentOff, months: partner.durationMonths })} · {money(-partnerTotals.discount)}</p>
                  <p className="font-semibold">{t('commercial.total')} · {money(partnerTotals.total)}</p>
                </> : <p className="font-semibold">{t('commercial.total')} · {money(baseQuote.total)}</p>}
                <p className="text-sm">{t('commercial.baseCheckout')}</p>
              </div>}
              {agencyRates}
              {pendingPayment ? <div role="status" className="space-y-4"><ShieldCheck className="size-10 text-[#467b67]" aria-hidden="true" /><h2 className="text-lg font-semibold">{t(isAgency && !base31 ? 'commercial.agency.pending' : 'commercial.paymentPending')}</h2><p className="text-sm text-muted-foreground">{t(isAgency && !base31 ? 'commercial.agency.setupDescription' : 'commercial.paymentPendingText')}</p><Button variant="outline" onClick={() => void subscription.refetch()}>{t(isAgency && !base31 ? 'commercial.agency.check' : 'commercial.checkPayment')}</Button></div> : <>
                {params.get('checkout') === 'cancel' && <p role="status" className="rounded-xl bg-[#efe8dc] p-4 text-sm">{t(isAgency && !base31 ? 'commercial.agency.canceled' : 'commercial.paymentCanceled')}</p>}
                <BillingProfileForm idPrefix="signup" defaultValues={{ billingCountry: subscription.data?.billingCountry ?? '', vatId: subscription.data?.vatId ?? '' }} submitLabel={t(isAgency && !base31 ? 'commercial.agency.setup' : 'commercial.pay')} pendingLabel={t('commercial.redirecting')} isPending={checkout.isPending || checkout.isSuccess || !!hasSubscription || (!base31 && !canPay)} submitDisabled={base31 && !canPay} onSubmit={values => {
                  if (base31 && (!canPay || checkout.isPending || checkout.isSuccess)) return;
                  checkout.mutate({ planTier: selection.planTier, commercialSignup: checkoutBase ?? selection, returnPath: '/onboarding', ...toBillingProfileRequest(values) }, { onError: err => setError(getProblemMessage(err, t) ?? t('commercial.failed')) });
                }} />
                {hasSubscription && (flags.subscriptionInAppPayments
                  ? <SubscriptionPaymentPanel scope="workspace" />
                  : <Button variant="outline" loading={portal.isPending} onClick={() => portal.mutate()}>{t('commercial.resumePayment')}</Button>)}
                {!canPay && !pricingError && !loadingPrices && (!base31 || (canEditBase && baseQuote)) && <p role="status" className="text-sm text-muted-foreground">{t('commercial.notPurchasable')}</p>}
                <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground"><LockKeyhole className="size-4 shrink-0" aria-hidden="true" />{t(isAgency && !base31 ? 'commercial.agency.setupDescription' : 'commercial.stripeNotice')}</p>
              </>}
              {subscription.isError && <p role="alert" className="text-sm text-destructive">{t('commercial.subscriptionError')}</p>}
            </section>}

            {currentStep === 'ready' && <section className="space-y-6 rounded-md border bg-white p-7">
              <span className="grid size-14 place-items-center rounded-full bg-[#edf2ef]"><Check className="size-7 text-[#467b67]" aria-hidden="true" /></span>
              <h2 className="text-2xl font-semibold">{t(profile?.hasProperties === false ? 'commercial.firstPropertyTitle' : 'commercial.workspaceTitle')}</h2><p className="text-muted-foreground">{t(profile?.hasProperties === false ? 'commercial.firstPropertyText' : 'commercial.workspaceText', { area: t(RENTAL_AREA_LABEL[rentalArea === 'LongTerm' ? 'LongTerm' : 'ShortTerm']) })}</p>{selection.profile === 'agency' && <p className="text-sm">{t('commercial.agency.inviteLater')}</p>}
              <Button loading={busy} onClick={() => void enter()}>{t('commercial.enter')}<ArrowRight className="size-4" /></Button>
            </section>}
          </div>
          {showEstimate && <aside aria-label={t(isAgency && !base31 ? 'commercial.agency.estimate' : 'commercial.orderSummary')} className={`${currentStep === 'summary' || currentStep === 'payment' ? 'order-first lg:order-last' : ''} space-y-5 rounded-md border-l-2 border-(--ink-700) bg-white p-5 lg:sticky lg:top-6`}>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t(isAgency && !base31 ? 'commercial.agency.estimate' : 'commercial.orderSummary')}</p>
            <h2 className="text-xl font-semibold">{plan?.displayName ?? selection.planTier}</h2>
            <p className="text-sm text-muted-foreground">{t(RENTAL_AREA_LABEL[rentalArea])}</p>
            {estimatingHost && selectedExtras.some(code => addons.find(a => a.code === code)?.pricePerPropertyMonthly) && <p className="text-sm">{t('commercial.hostHint')}</p>}
            {isAgency && validEstimate && <p className="rounded-lg bg-[#edf2ef] p-3 text-sm">{t('commercial.agency.estimateCount', { count: estimateQuantity })}</p>}
            {validEstimate && !customQuote && <ul className="space-y-3 text-sm"><li className="flex justify-between gap-2"><span>{t('commercial.basePlan')}</span><span>{plan && plan.priceMonthly > 0 && baseEstimate !== null ? money(baseEstimate) : t('commercial.pricePending')}</span></li>{selectedExtras.map(code => {
              const addon = addons.find(item => item.code === code);
              return <li key={code} className="flex justify-between gap-2"><span>{t(`commercial.addons.${code}.title`)}{!isAgency && addon?.pricePerPropertyMonthly != null && <span className="block text-xs text-muted-foreground">{t('commercial.plusPerProperty', { amount: money(addon.pricePerPropertyMonthly, addon.currency) })}</span>}</span><span className="shrink-0">{addon?.priceMonthly != null ? money(isAgency ? addon.priceMonthly * estimateQuantity : addon.priceMonthly + (addon.pricePerPropertyMonthly ?? 0) * properties, addon.currency) : t('commercial.pricePending')}</span></li>;
            })}</ul>}
            <div className="border-t pt-4" aria-live="polite"><p className="text-sm">{estimatingHost && validEstimate && properties > 1 ? t('commercial.hostEstimate', { count: properties }) : t(isAgency && !base31 ? 'commercial.agency.total' : 'commercial.total')}</p><p className="mt-2 text-3xl font-semibold">{total === null ? <span className="text-lg">{t(customQuote ? 'commercial.agency.customQuote' : overLimit ? 'commercial.hostLimit' : validEstimate ? 'commercial.pricePending' : isAgency ? 'commercial.agency.enterRooms' : 'commercial.hostInvalid')}</span> : money(total)}</p><p className="mt-1 text-xs text-muted-foreground">{t(plan?.pricesIncludeVat ? 'commercial.taxIncluded' : isAgency ? 'commercial.agency.tax' : 'commercial.taxNote')}</p></div>
            <p className="text-xs leading-relaxed text-muted-foreground">{t('commercial.changeLater')}</p>
          </aside>}
        </div>}
        </>}
      </div>
    </main>
  );
}
