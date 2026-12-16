import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { useAddonUsage, useBuyAiCreditTopUp, useBuySdiCreditTopUp } from '@/queries/use-billing';
import type { AiCreditUsage, SdiQuotaUsage, SdiSendsUsage } from '@/types';

function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 100;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className={`h-full rounded-full ${percent >= 100 ? 'bg-destructive' : 'bg-primary'}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

function AiCredit({ credit, returnPath }: { credit: AiCreditUsage; returnPath?: string }) {
  const { t, i18n } = useTranslation();
  const topUp = useBuyAiCreditTopUp(returnPath);
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${credit.period}T00:00:00Z`));
  const total = credit.includedTokens + credit.topUpTokens;
  const buyLabel = credit.topUpEurCents == null
    ? t('addonUsage.ai.buy', { tokens: number(credit.topUpSize) })
    : t('addonUsage.ai.buyPriced', {
        tokens: number(credit.topUpSize),
        price: new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' }).format(credit.topUpEurCents / 100),
      });
  const exhausted = credit.remainingTokens <= 0;
  return (
    <div className="space-y-3" data-testid="addon-usage-ai">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">{t('addonUsage.ai.title')}</h3>
        <span className="text-xs text-muted-foreground">{t('addonUsage.ai.period', { month })}</span>
      </div>
      <Meter value={credit.usedTokens} max={total} label={t('addonUsage.ai.title')} />
      <p className="text-sm">{t('addonUsage.ai.used', { used: number(credit.usedTokens), total: number(total) })}</p>
      <p className="text-sm font-medium">{t('addonUsage.ai.remaining', { remaining: number(credit.remainingTokens) })}</p>
      {credit.topUpTokens > 0 && <p className="text-sm text-muted-foreground">{t('addonUsage.ai.topUps', { tokens: number(credit.topUpTokens) })}</p>}
      {exhausted && <p role="status" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t('addonUsage.ai.exhausted')}</p>}
      <p className="text-xs text-muted-foreground">{t('addonUsage.ai.renewal')}</p>
      {credit.topUpAvailable ? (
        <Button
          type="button"
          variant={exhausted ? 'default' : 'outline'}
          className="h-auto min-h-11 whitespace-normal py-2"
          onClick={() => topUp.mutate()}
          loading={topUp.isPending}
          data-testid="ai-credit-top-up"
        >
          {topUp.isPending ? t('addonUsage.ai.buying') : buyLabel}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{t('addonUsage.ai.unavailable')}</p>
      )}
    </div>
  );
}

function SdiSends({ sends }: { sends: SdiSendsUsage }) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  return (
    <div className="space-y-3" data-testid="addon-usage-sdi">
      <h3 className="font-medium">{t('addonUsage.sdi.title')}</h3>
      <Meter value={sends.sent} max={sends.included} label={t('addonUsage.sdi.title')} />
      <p className="text-sm">{t('addonUsage.sdi.sent', { sent: number(sends.sent) })}</p>
      <p className="text-sm text-muted-foreground">{t('addonUsage.sdi.included', { included: number(sends.included) })}</p>
      <p className="text-sm">{sends.excess > 0 ? t('addonUsage.sdi.excess', { excess: number(sends.excess) }) : t('addonUsage.sdi.within')}</p>
    </div>
  );
}

function SdiQuotas({ quotas, returnPath }: { quotas: SdiQuotaUsage[]; returnPath?: string }) {
  const { t, i18n } = useTranslation();
  const topUp = useBuySdiCreditTopUp(returnPath);
  const number = new Intl.NumberFormat(i18n.language).format;
  const euros = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="space-y-3" data-testid="addon-usage-sdi-quotas">
      <h3 className="font-medium">{t('addonUsage.sdiQuotas.title')}</h3>
      {quotas.length === 0 && <p className="text-sm text-muted-foreground">{t('addonUsage.sdiQuotas.empty')}</p>}
      {quotas.map((quota) => {
        const label = t('addonUsage.sdiQuotas.vat', { vatNumber: quota.vatNumber });
        const total = quota.included + quota.topUpDocuments;
        const exhausted = quota.remaining <= 0;
        const buying = topUp.isPending && topUp.variables === quota.vatNumber;
        return (
          <section key={quota.vatNumber} aria-label={label} className="space-y-3 border-t pt-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-medium">{label}</h4>
              <span className="text-xs text-muted-foreground">{month.format(new Date(quota.period))}</span>
            </div>
            <Meter value={quota.sent + quota.received} max={total} label={label} />
            <div className="flex flex-wrap justify-between gap-2">
              <p>{t('addonUsage.sdiQuotas.counts', { sent: number(quota.sent), received: number(quota.received) })}</p>
              <p className="font-medium">{t('addonUsage.sdiQuotas.available', { remaining: number(quota.remaining), total: number(total) })}</p>
            </div>
            {quota.topUpDocuments > 0 && <p className="text-muted-foreground">{t('addonUsage.sdiQuotas.topUps', { documents: number(quota.topUpDocuments) })}</p>}
            {exhausted && <p role="status" className="rounded-lg bg-destructive/10 p-3 text-destructive">{t('addonUsage.sdiQuotas.exhausted')}</p>}
            {quota.topUpAvailable && quota.topUpSize > 0 && quota.topUpEurCents > 0 ? (
              <Button
                type="button"
                variant={exhausted ? 'default' : 'outline'}
                className="h-auto min-h-11 whitespace-normal py-2"
                onClick={() => topUp.mutate(quota.vatNumber)}
                loading={buying}
                disabled={topUp.isPending}
              >
                {buying ? t('addonUsage.sdiQuotas.buying') : t('addonUsage.sdiQuotas.buy', {
                  documents: number(quota.topUpSize),
                  price: euros.format(quota.topUpEurCents / 100),
                })}
                <span className="sr-only">{label}</span>
              </Button>
            ) : (
              <p className="text-muted-foreground">{t('addonUsage.sdiQuotas.unavailable')}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function AddonUsageSection({ returnPath }: { returnPath?: string }) {
  const { t } = useTranslation();
  const { aiAccess, sdiAccess } = useFeatureFlags();
  const usage = useAddonUsage(aiAccess !== false || sdiAccess !== false);
  if (aiAccess === false && sdiAccess === false) return null;
  if (usage.isError) return <PlainSection title={t('addonUsage.title')}><p role="alert" className="text-sm text-destructive">{t('addonUsage.error')}</p></PlainSection>;
  const ai = aiAccess !== false && usage.data?.ai;
  const sdi = sdiAccess !== false && usage.data?.sdi;
  const quotas = sdiAccess === false ? null : usage.data?.sdiQuotas;
  if (!ai && !sdi && quotas == null) return null;
  return (
    <PlainSection title={t('addonUsage.title')} data-testid="addon-usage">
      <div className="space-y-6">
        <p className="text-sm text-muted-foreground">{t('addonUsage.description')}</p>
        {ai && <AiCredit credit={ai} returnPath={returnPath} />}
        {quotas != null
          ? <SdiQuotas quotas={quotas} returnPath={returnPath} />
          : sdi && <SdiSends sends={sdi} />}
      </div>
    </PlainSection>
  );
}
