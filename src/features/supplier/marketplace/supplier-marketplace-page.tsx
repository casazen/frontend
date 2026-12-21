import { useState, type ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { PackagePlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { sdiModuleApi, type SdiModule } from '@/api/sdi-module.api';
import { supplierAiApi } from '@/api/supplier-ai.api';
import { supplierPlanApi, type SupplierPlan } from '@/api/supplier-plan.api';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { redirectToStripe } from '@/features/billing/billing-utils';
import { AddonIcon } from '@/features/marketplace/addons/addon-icon';
import { MarketplaceStatusBadge } from '@/features/marketplace/components/marketplace-status-badge';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import { useWorkspaceSdi } from '@/queries/use-workspace-sdi';
import { MODULES, SUPPLIER_PLANS as PLAN_CATALOG, formatEuro } from '@/site/site-pricing';
import { SUPPLIER_PLANS, monthlySupplierPrice } from '@/site/supplier-pricing';
import { ServicePageHeader } from '../components/service-page-header';

export const SUPPLIER_PLAN_PATH = '/app/supplier/settings?tab=piano';
export const SUPPLIER_INVOICING_PATH = '/app/supplier/settings?tab=fatturazione';
const SUPPLIER_AI_PATH = '/app/supplier/ai';
// The AI top-up of a supplier adds the default package of the backend (OrgAiCreditService.DefaultTopUpTokens).
const AI_TOP_UP_TOKENS = 1_000_000;
const STRIPE_ORIGINS = ['https://checkout.stripe.com', 'https://billing.stripe.com'];

export function SupplierMarketplacePage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <ServicePageHeader title={t('nav.supplierMarketplace')} icon={PackagePlus} description={t('supplierMarketplace.intro')} />
      <SupplierAddons />
    </div>
  );
}

function SupplierAddons() {
  const { t } = useTranslation();
  const plan = useSupplierPlan();
  const sdi = useQuery({
    queryKey: ['billing', 'sdi-module', true, null],
    queryFn: () => sdiModuleApi.offer(true),
    retry: false,
    refetchOnMount: 'always',
  });

  return (
    <PlainSection title={t('supplierMarketplace.title')} data-testid="supplier-marketplace-addons">
      <p className="text-sm text-foreground/70">{t('supplierMarketplace.description')}</p>
      {plan.isPending ? (
        <SkeletonLine lines={3} label={t('supplierMarketplace.loading')} className="pt-2" />
      ) : plan.isError || !plan.data ? (
        <Alert variant="danger" className="mt-2" action={
          <Button type="button" size="sm" variant="outline" onClick={() => void plan.refetch()}>{t('shared.errorState.retry')}</Button>
        }>{t('supplierMarketplace.error')}</Alert>
      ) : (
        <Catalog plan={plan.data} sdi={sdi.data} />
      )}
    </PlainSection>
  );
}

function Catalog({ plan, sdi }: { plan: SupplierPlan; sdi?: SdiModule }) {
  const { t } = useTranslation();
  const sdiActive = sdi?.active ?? plan.business;
  return (
    <>
      <h3 className="pt-4 font-semibold">{t('supplierMarketplace.modules')}</h3>
      <ul role="list" className="grid list-none gap-3 pt-2 sm:grid-cols-2">
        <AiModule plan={plan} />
        <SdiModuleCard plan={plan} active={sdiActive} />
      </ul>
      <h3 className="pt-4 font-semibold">{t('supplierMarketplace.topUps')}</h3>
      <ul role="list" className="grid list-none gap-3 pt-2 sm:grid-cols-2">
        <AiTopUp active={plan.ai} />
        <SdiTopUp active={sdiActive} offer={sdi} />
      </ul>
    </>
  );
}

interface CardProps {
  code: 'ai' | 'sdi';
  testId: string;
  title: string;
  text: string;
  price: string;
  active?: boolean;
  children: ReactNode;
}

function ShopCard({ code, testId, title, text, price, active, children }: CardProps) {
  return (
    <li className="flex h-full min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm" data-testid={testId}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-text">
          <AddonIcon code={code} className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h4 className="break-words font-medium">{title}</h4>
            {active === undefined ? null : <MarketplaceStatusBadge status={active ? 'Active' : 'NotActive'} data-testid={`${testId}-status`} />}
          </div>
          <p className="text-sm text-foreground/70">{text}</p>
          <p className="text-sm text-foreground/70">{price}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">{children}</div>
    </li>
  );
}

function Muted({ children, testId }: { children: ReactNode; testId?: string }) {
  return <p className="text-foreground/70" data-testid={testId}>{children}</p>;
}

function LinkButton({ to, children, testId, variant = 'outline' }: { to: string; children: ReactNode; testId: string; variant?: 'outline' | 'default' }) {
  return (
    <Button asChild size="sm" variant={variant}>
      <Link to={to} data-testid={testId}>{children}</Link>
    </Button>
  );
}

function usePlanCheckout() {
  return useMutation({
    retry: false,
    mutationFn: async (body: Parameters<typeof supplierPlanApi.checkout>[0]) => {
      const { url } = await supplierPlanApi.checkout(body);
      if (!STRIPE_ORIGINS.includes(new URL(url).origin)) throw new Error('Invalid Stripe URL');
      redirectToStripe(url);
    },
  });
}

function AiModule({ plan }: { plan: SupplierPlan }) {
  const { t, i18n } = useTranslation();
  const checkout = usePlanCheckout();
  const [confirm, setConfirm] = useState<string>();
  const money = (value: number) => formatEuro(value, i18n.language);
  const tier = SUPPLIER_PLANS.find((item) => item.id === plan.plan);
  const testId = 'supplier-marketplace-ai';
  const manage = () => checkout.mutate({ plan: plan.plan, ai: plan.ai, requestId: crypto.randomUUID() });

  return (
    <ShopCard code="ai" testId={testId} title={t('supplierMarketplace.ai.title')} text={t('supplierMarketplace.ai.text')} active={plan.ai}
      price={t('supplierMarketplace.ai.price', { price: money(MODULES.ai.monthly), tokens: MODULES.ai.included })}>
      {plan.ai ? (
        <>
          <LinkButton to={SUPPLIER_AI_PATH} testId={`${testId}-open`}>{t('supplierMarketplace.ai.open')}</LinkButton>
          {plan.canManage ? (
            <Button type="button" size="sm" variant="ghost" loading={checkout.isPending} onClick={manage} data-testid={`${testId}-manage`}>
              {t('supplierMarketplace.manage')}
            </Button>
          ) : null}
        </>
      ) : !plan.smart ? (
        <>
          <Muted testId={`${testId}-reason`}>{t('supplierMarketplace.ai.fromSmart')}</Muted>
          {plan.canCheckout ? <LinkButton to={SUPPLIER_PLAN_PATH} testId={`${testId}-plans`}>{t('supplierMarketplace.viewPlans')}</LinkButton> : null}
        </>
      ) : plan.canManage && tier ? (
        <Button type="button" size="sm" onClick={() => setConfirm(crypto.randomUUID())} disabled={checkout.isPending} data-testid={`${testId}-action`}>
          {t('supplierMarketplace.ai.activate')}
        </Button>
      ) : plan.canCheckout ? (
        <LinkButton to={SUPPLIER_PLAN_PATH} testId={`${testId}-plans`}>{t('supplierMarketplace.viewPlans')}</LinkButton>
      ) : (
        <Muted testId={`${testId}-reason`}>{t('supplierPlan.locked')}</Muted>
      )}
      {checkout.isError ? <p role="alert" className="w-full text-destructive">{t('supplierPlan.failed')}</p> : null}
      {confirm && tier ? (
        <ConfirmationDialog open onOpenChange={(open) => { if (!open) setConfirm(undefined); }}
          title={t('supplierMarketplace.ai.activateTitle')}
          description={t('supplierPlan.checkout', { plan: tier.id + ' + AI', price: money(monthlySupplierPrice(tier, true)) })}
          confirmLabel={t('supplierPlan.proceed')} isLoading={checkout.isPending}
          onConfirm={() => checkout.mutateAsync({ plan: plan.plan, ai: true, requestId: confirm })} />
      ) : null}
    </ShopCard>
  );
}

function SdiModuleCard({ plan, active }: { plan: SupplierPlan; active: boolean }) {
  const { t, i18n } = useTranslation();
  const money = (value: number) => formatEuro(value, i18n.language);
  const business = PLAN_CATALOG.find((item) => item.id === 'business')!;
  const pro = PLAN_CATALOG.find((item) => item.id === 'pro')!;
  const testId = 'supplier-marketplace-sdi';
  const price = active && plan.sdiLimit > 0
    ? t('supplierMarketplace.sdi.included', { plan: plan.plan, count: plan.sdiLimit })
    : t('supplierMarketplace.sdi.price', { business: business.invoices, businessPrice: money(business.monthly), pro: pro.invoices, proPrice: money(pro.monthly) });

  return (
    <ShopCard code="sdi" testId={testId} title={t('supplierMarketplace.sdi.title')} text={t('supplierMarketplace.sdi.text')} active={active} price={price}>
      {active ? (
        <LinkButton to={SUPPLIER_INVOICING_PATH} testId={`${testId}-open`}>{t('supplierMarketplace.sdi.open')}</LinkButton>
      ) : plan.canCheckout || plan.canManage ? (
        <LinkButton to={SUPPLIER_PLAN_PATH} testId={`${testId}-plans`}>{t('supplierMarketplace.sdi.choose')}</LinkButton>
      ) : (
        <Muted testId={`${testId}-reason`}>{t('supplierPlan.locked')}</Muted>
      )}
    </ShopCard>
  );
}

function AiTopUp({ active }: { active: boolean }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const usage = useQuery({ queryKey: ['supplier', 'ai'], queryFn: supplierAiApi.read, retry: false, enabled: active });
  const payment = useMutation({ retry: false, mutationFn: supplierAiApi.topUp, onSuccess: (data) => redirectToStripe(data.url) });
  const number = new Intl.NumberFormat(i18n.language).format;
  const label = t('supplierMarketplace.topUpAi.buy', { tokens: number(AI_TOP_UP_TOKENS), price: formatEuro(MODULES.ai.refill, i18n.language) });
  const testId = 'supplier-marketplace-top-up-ai';

  return (
    <ShopCard code="ai" testId={testId} title={t('supplierMarketplace.topUpAi.title')} text={t('supplierMarketplace.topUpAi.text')} price={t('supplierMarketplace.oneOff')}>
      {!active ? (
        <Muted testId={`${testId}-reason`}>{t('supplierMarketplace.topUpAi.needsModule')}</Muted>
      ) : usage.isPending ? (
        <SkeletonLine lines={1} label={t('supplierMarketplace.loading')} />
      ) : usage.isError || !usage.data ? (
        <Muted testId={`${testId}-reason`}>{t('supplierAi.unavailable')}</Muted>
      ) : (
        <div className="w-full space-y-2">
          <p className="font-medium">{t('supplierMarketplace.topUpAi.remaining', { value: number(usage.data.balance.remainingTokens) })}</p>
          {usage.data.canTopUp ? (
            <Button type="button" size="sm" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => setConfirm(true)} data-testid={`${testId}-action`}>
              {label}
            </Button>
          ) : (
            <Muted testId={`${testId}-reason`}>{t('supplierAi.noTopUp')}</Muted>
          )}
          {payment.isError ? <p role="alert" className="text-destructive">{t('supplierAi.noTopUp')}</p> : null}
        </div>
      )}
      <ConfirmationDialog open={confirm} onOpenChange={setConfirm} title={t('supplierMarketplace.topUpAi.title')}
        description={`${label}. ${t('supplierMarketplace.oneOff')}`} confirmLabel={t('supplierPlan.proceed')} isLoading={payment.isPending}
        onConfirm={() => payment.mutateAsync().then(() => undefined)} />
    </ShopCard>
  );
}

function SdiTopUp({ active, offer }: { active: boolean; offer?: SdiModule }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const status = useWorkspaceSdi(true, active);
  const payment = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!offer?.issuerProfileId || !offer.version) throw new Error('No SDI offer');
      const { url } = await sdiModuleApi.checkout(true, { issuerProfileId: offer.issuerProfileId, version: offer.version, kind: 'topup' });
      redirectToStripe(url);
    },
  });
  const number = new Intl.NumberFormat(i18n.language).format;
  const testId = 'supplier-marketplace-top-up-sdi';
  const issuer = status.data?.issuers.find((item) => !item.owner);
  const canBuy = active && !!offer?.active && offer.available && !!offer.issuerProfileId && !!offer.version && offer.topUpDocuments > 0;
  const label = offer ? t('supplierMarketplace.topUpSdi.buy', { documents: number(offer.topUpDocuments), price: formatEuro(offer.topUpPrice, i18n.language) }) : '';

  return (
    <ShopCard code="sdi" testId={testId} title={t('supplierMarketplace.topUpSdi.title')} text={t('supplierMarketplace.topUpSdi.text')} price={t('supplierMarketplace.oneOff')}>
      {!active ? (
        <Muted testId={`${testId}-reason`}>{t('supplierMarketplace.topUpSdi.needsModule')}</Muted>
      ) : (
        <div className="w-full space-y-2">
          {issuer ? <p className="font-medium">{t('supplierMarketplace.topUpSdi.remaining', { count: issuer.remaining })}</p> : null}
          {canBuy ? (
            <Button type="button" size="sm" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => setConfirm(true)} data-testid={`${testId}-action`}>
              {label}
            </Button>
          ) : (
            <Muted testId={`${testId}-reason`}>
              {offer?.reason ? t('fiscalAddon.reasons.' + offer.reason, { defaultValue: t('fiscalAddon.unavailable') }) : t('fiscalAddon.unavailable')}
            </Muted>
          )}
          {payment.isError ? <p role="alert" className="text-destructive">{t('fiscalAddon.error')}</p> : null}
        </div>
      )}
      <ConfirmationDialog open={confirm && canBuy} onOpenChange={setConfirm} title={t('supplierMarketplace.topUpSdi.title')}
        description={`${label}. ${t('fiscalAddon.oneTime')}`} confirmLabel={t('supplierPlan.proceed')} isLoading={payment.isPending}
        onConfirm={() => payment.mutateAsync()} />
    </ShopCard>
  );
}
