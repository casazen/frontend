import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useAddonUsage, useBuyAiCreditTopUp, useBuySdiCreditTopUp } from '@/queries/use-billing';
import type { AiCreditUsage, SdiQuotaUsage, SdiSendsUsage } from '@/types';
import { MarketplaceCards } from '../components/marketplace-group';
import { CARD_BUTTON } from '../components/marketplace-card';
import { AddonShell } from './addon-shell';
import { AddonLabel } from './addon-label';

interface AddonTopUpsProps {
  ai: { offered: boolean; active: boolean };
  sdi: { offered: boolean; active: boolean };
  returnPath?: string;
  quotaBased: boolean;
}

interface TopUpState {
  summary: string;
  body: ReactNode;
}

const NOTE = 'text-[13px] text-muted-foreground wrap-break-word';
const euros = (cents: number, language: string) => new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(cents / 100);
const numberOf = (language: string) => new Intl.NumberFormat(language).format;

const onlyText = (text: string): TopUpState => ({ summary: text, body: <p className={NOTE}>{text}</p> });

function aiLabel(credit: AiCreditUsage, language: string, t: TFunction): string {
  const tokens = numberOf(language)(credit.topUpSize);
  return credit.topUpEurCents == null
    ? t('addonUsage.ai.buy', { tokens })
    : t('addonUsage.ai.buyPriced', { tokens, price: euros(credit.topUpEurCents, language) });
}

// Top-ups are one-off Stripe payments on top of an active module: without the module there is no credit to add to.
export function AddonTopUps({ ai, sdi, returnPath, quotaBased }: AddonTopUpsProps) {
  const { t, i18n } = useTranslation();
  const usage = useAddonUsage(ai.active || sdi.active);
  if (!ai.offered && !sdi.offered) return null;
  const language = i18n.language;
  const needs = (code: string) => onlyText(t('marketplace.addons.topUps.needsModule', { name: t(`commercial.addons.${code}.title`) }));
  const credit = usage.data?.ai;
  const quotas = usage.data?.sdiQuotas;

  const aiState = (): TopUpState => {
    if (!ai.active) return needs('ai');
    if (!credit) return onlyText(t('addonUsage.ai.unavailable'));
    const remaining = t('addonUsage.ai.remaining', { remaining: numberOf(language)(credit.remainingTokens) });
    return {
      summary: credit.topUpAvailable ? `${remaining} · ${aiLabel(credit, language, t)}` : remaining,
      body: <AiTopUp credit={credit} returnPath={returnPath} />,
    };
  };

  const sdiState = (): TopUpState => {
    if (!sdi.active) return needs('sdi');
    if (quotas) {
      if (quotas.length === 0) return onlyText(t('addonUsage.sdiQuotas.empty'));
      return {
        summary: quotas.map((quota) => `${t('addonUsage.sdiQuotas.vat', { vatNumber: quota.vatNumber })} · ${available(quota, language, t)}`).join(' · '),
        body: <SdiTopUps quotas={quotas} returnPath={returnPath} />,
      };
    }
    if (quotaBased) return onlyText(t('addonUsage.sdiQuotas.unavailable'));
    return { summary: t('marketplace.addons.topUps.sdi.noQuota'), body: <SdiWithoutQuota sends={usage.data?.sdi ?? null} /> };
  };

  const card = (code: 'ai' | 'sdi', state: TopUpState) => (
    <AddonShell
      key={code}
      testId={`marketplace-top-up-${code}`}
      name={t(`marketplace.addons.topUps.${code}.title`)}
      text={t(`marketplace.addons.topUps.${code}.text`)}
      note={<p>{t('marketplace.addons.topUps.oneOff')}</p>}
      summary={state.summary}
      more={<div className="mt-auto w-full space-y-2">{state.body}</div>}
    />
  );

  return (
    <div role="group" aria-labelledby="marketplace-top-ups" className="space-y-2.5" data-testid="marketplace-top-ups">
      <AddonLabel id="marketplace-top-ups">{t('marketplace.addons.topUps.title')}</AddonLabel>
      {usage.isPending && (ai.active || sdi.active) ? (
        <SkeletonLine lines={2} label={t('marketplace.addons.loading')} />
      ) : (
        <MarketplaceCards>
          {ai.offered ? card('ai', aiState()) : null}
          {sdi.offered ? card('sdi', sdiState()) : null}
        </MarketplaceCards>
      )}
      {usage.isError ? <p role="alert" className="text-[13px] text-destructive">{t('addonUsage.error')}</p> : null}
    </div>
  );
}

function SdiWithoutQuota({ sends }: { sends: SdiSendsUsage | null }) {
  const { t, i18n } = useTranslation();
  const number = numberOf(i18n.language);
  return (
    <>
      {sends ? (
        <p className="text-[13px] font-semibold">
          {t('addonUsage.sdi.sent', { sent: number(sends.sent) })} · {sends.excess > 0
            ? t('addonUsage.sdi.excess', { excess: number(sends.excess) })
            : t('addonUsage.sdi.within')}
        </p>
      ) : null}
      <p className={NOTE} data-testid="marketplace-top-up-sdi-no-quota">{t('marketplace.addons.topUps.sdi.noQuota')}</p>
    </>
  );
}

function AiTopUp({ credit, returnPath }: { credit: AiCreditUsage; returnPath?: string }) {
  const { t, i18n } = useTranslation();
  const topUp = useBuyAiCreditTopUp(returnPath);

  return (
    <>
      <p className="text-[13px] font-bold">{t('addonUsage.ai.remaining', { remaining: numberOf(i18n.language)(credit.remainingTokens) })}</p>
      {credit.topUpAvailable ? (
        <Button type="button" size="sm" className={`${CARD_BUTTON} max-md:min-h-11`} onClick={() => topUp.mutate()} loading={topUp.isPending}
          data-testid="marketplace-top-up-ai-action">
          {topUp.isPending ? t('addonUsage.ai.buying') : aiLabel(credit, i18n.language, t)}
        </Button>
      ) : (
        <p className={NOTE}>{t('addonUsage.ai.unavailable')}</p>
      )}
    </>
  );
}

const available = (quota: SdiQuotaUsage, language: string, t: TFunction) =>
  t('addonUsage.sdiQuotas.available', { remaining: numberOf(language)(quota.remaining), total: numberOf(language)(quota.included + quota.topUpDocuments) });

const lowestOf = (quotas: readonly SdiQuotaUsage[]) => quotas.reduce((lowest, quota) => (quota.remaining < lowest.remaining ? quota : lowest)).vatNumber;

function SdiTopUps({ quotas, returnPath }: { quotas: SdiQuotaUsage[]; returnPath?: string }) {
  const { t, i18n } = useTranslation();
  const topUp = useBuySdiCreditTopUp(returnPath);
  const lowest = lowestOf(quotas);

  return (
    <ul className="space-y-2">
      {quotas.map((quota) => {
        const label = t('addonUsage.sdiQuotas.vat', { vatNumber: quota.vatNumber });
        const buying = topUp.isPending && topUp.variables === quota.vatNumber;
        return (
          <li key={quota.vatNumber} className="flex flex-wrap items-center gap-2" data-testid={`marketplace-top-up-sdi-${quota.vatNumber}`}>
            <p className="min-w-0 flex-[1_1_11rem] text-[13px]">
              {label} · {available(quota, i18n.language, t)}
            </p>
            {quota.topUpAvailable && quota.topUpSize > 0 && quota.topUpEurCents > 0 ? (
              <Button type="button" size="sm" variant={quota.vatNumber === lowest ? 'default' : 'outline'} className={`${CARD_BUTTON} max-md:min-h-11`}
                onClick={() => topUp.mutate(quota.vatNumber)} loading={buying} disabled={topUp.isPending}>
                {buying ? t('addonUsage.sdiQuotas.buying') : t('addonUsage.sdiQuotas.buy', {
                  documents: numberOf(i18n.language)(quota.topUpSize),
                  price: euros(quota.topUpEurCents, i18n.language),
                })}
                <span className="sr-only">{label}</span>
              </Button>
            ) : (
              <p className={NOTE}>{t('addonUsage.sdiQuotas.unavailable')}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
