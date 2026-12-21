import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useAddonUsage, useBuyAiCreditTopUp, useBuySdiCreditTopUp } from '@/queries/use-billing';
import type { AiCreditUsage, SdiQuotaUsage, SdiSendsUsage } from '@/types';
import { MarketplaceCards } from '../components/marketplace-group';
import { AddonIcon } from './addon-icon';

interface AddonTopUpsProps {
  ai: { offered: boolean; active: boolean };
  sdi: { offered: boolean; active: boolean };
  returnPath?: string;
  quotaBased: boolean;
}

// Top-ups are one-off Stripe payments on top of an active module: without the module there is no credit to add to.
export function AddonTopUps({ ai, sdi, returnPath, quotaBased }: AddonTopUpsProps) {
  const { t } = useTranslation();
  const usage = useAddonUsage(ai.active || sdi.active);
  if (!ai.offered && !sdi.offered) return null;
  const loading = usage.isPending && (ai.active || sdi.active);

  return (
    <section aria-labelledby="marketplace-top-ups" className="space-y-1 pt-4" data-testid="marketplace-top-ups">
      <h3 id="marketplace-top-ups" className="font-semibold">{t('marketplace.addons.topUps.title')}</h3>
      {loading ? (
        <SkeletonLine lines={2} label={t('marketplace.addons.loading')} className="pt-2" />
      ) : (
        <MarketplaceCards>
          {ai.offered ? (
            <TopUpCard code="ai" title={t('marketplace.addons.topUps.ai.title')} text={t('marketplace.addons.topUps.ai.text')}>
              {!ai.active ? (
                <NeedsModule name={t('commercial.addons.ai.title')} />
              ) : usage.data?.ai ? (
                <AiTopUp credit={usage.data.ai} returnPath={returnPath} />
              ) : (
                <p className="text-sm text-foreground/70">{t('addonUsage.ai.unavailable')}</p>
              )}
            </TopUpCard>
          ) : null}
          {sdi.offered ? (
            <TopUpCard code="sdi" title={t('marketplace.addons.topUps.sdi.title')} text={t('marketplace.addons.topUps.sdi.text')}>
              {!sdi.active ? (
                <NeedsModule name={t('commercial.addons.sdi.title')} />
              ) : usage.data?.sdiQuotas ? (
                <SdiTopUps quotas={usage.data.sdiQuotas} returnPath={returnPath} />
              ) : !quotaBased ? (
                <SdiWithoutQuota sends={usage.data?.sdi ?? null} />
              ) : (
                <p className="text-sm text-foreground/70">{t('addonUsage.sdiQuotas.unavailable')}</p>
              )}
            </TopUpCard>
          ) : null}
        </MarketplaceCards>
      )}
      {usage.isError ? <p role="alert" className="text-sm text-destructive">{t('addonUsage.error')}</p> : null}
    </section>
  );
}

function TopUpCard({ code, title, text, children }: { code: string; title: string; text: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <li className="flex h-full min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm" data-testid={`marketplace-top-up-${code}`}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-text">
          <AddonIcon code={code} className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h4 className="break-words font-medium">{title}</h4>
          <p className="text-sm text-foreground/70">{text}</p>
          <p className="text-sm text-foreground/70">{t('marketplace.addons.topUps.oneOff')}</p>
        </div>
      </div>
      <div className="mt-auto space-y-2 border-t border-border pt-3 text-sm">{children}</div>
    </li>
  );
}

function NeedsModule({ name }: { name: string }) {
  const { t } = useTranslation();
  return <p className="text-foreground/70">{t('marketplace.addons.topUps.needsModule', { name })}</p>;
}

function SdiWithoutQuota({ sends }: { sends: SdiSendsUsage | null }) {
  const { t, i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.language).format;
  return (
    <>
      {sends ? (
        <p className="font-medium">
          {t('addonUsage.sdi.sent', { sent: number(sends.sent) })} · {sends.excess > 0
            ? t('addonUsage.sdi.excess', { excess: number(sends.excess) })
            : t('addonUsage.sdi.within')}
        </p>
      ) : null}
      <p className="text-foreground/70" data-testid="marketplace-top-up-sdi-no-quota">{t('marketplace.addons.topUps.sdi.noQuota')}</p>
    </>
  );
}

function AiTopUp({ credit, returnPath }: { credit: AiCreditUsage; returnPath?: string }) {
  const { t, i18n } = useTranslation();
  const topUp = useBuyAiCreditTopUp(returnPath);
  const number = new Intl.NumberFormat(i18n.language).format;
  const label = credit.topUpEurCents == null
    ? t('addonUsage.ai.buy', { tokens: number(credit.topUpSize) })
    : t('addonUsage.ai.buyPriced', {
        tokens: number(credit.topUpSize),
        price: new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' }).format(credit.topUpEurCents / 100),
      });

  return (
    <>
      <p className="font-medium">{t('addonUsage.ai.remaining', { remaining: number(credit.remainingTokens) })}</p>
      {credit.topUpAvailable ? (
        <Button type="button" size="sm" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => topUp.mutate()} loading={topUp.isPending}
          data-testid="marketplace-top-up-ai-action">
          {topUp.isPending ? t('addonUsage.ai.buying') : label}
        </Button>
      ) : (
        <p className="text-foreground/70">{t('addonUsage.ai.unavailable')}</p>
      )}
    </>
  );
}

function SdiTopUps({ quotas, returnPath }: { quotas: SdiQuotaUsage[]; returnPath?: string }) {
  const { t, i18n } = useTranslation();
  const topUp = useBuySdiCreditTopUp(returnPath);
  const number = new Intl.NumberFormat(i18n.language).format;
  const euros = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });
  if (quotas.length === 0) return <p className="text-foreground/70">{t('addonUsage.sdiQuotas.empty')}</p>;

  return (
    <ul className="space-y-3">
      {quotas.map((quota) => {
        const label = t('addonUsage.sdiQuotas.vat', { vatNumber: quota.vatNumber });
        const buying = topUp.isPending && topUp.variables === quota.vatNumber;
        return (
          <li key={quota.vatNumber} className="space-y-1" data-testid={`marketplace-top-up-sdi-${quota.vatNumber}`}>
            <p className="font-medium">{label}</p>
            <p>{t('addonUsage.sdiQuotas.available', { remaining: number(quota.remaining), total: number(quota.included + quota.topUpDocuments) })}</p>
            {quota.topUpAvailable && quota.topUpSize > 0 && quota.topUpEurCents > 0 ? (
              <Button type="button" size="sm" variant={quota.remaining <= 0 ? 'default' : 'outline'} className="h-auto min-h-11 whitespace-normal py-2"
                onClick={() => topUp.mutate(quota.vatNumber)} loading={buying} disabled={topUp.isPending}>
                {buying ? t('addonUsage.sdiQuotas.buying') : t('addonUsage.sdiQuotas.buy', {
                  documents: number(quota.topUpSize),
                  price: euros.format(quota.topUpEurCents / 100),
                })}
                <span className="sr-only">{label}</span>
              </Button>
            ) : (
              <p className="text-foreground/70">{t('addonUsage.sdiQuotas.unavailable')}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
