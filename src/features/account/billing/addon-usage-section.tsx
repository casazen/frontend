import { SdiBalance } from '@/features/billing/components/sdi-quota';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { useAddonUsage, useBuyAiCreditTopUp } from '@/queries/use-billing';
import type { AiCreditUsage, SdiSendsUsage } from '@/types';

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
          {topUp.isPending ? t('addonUsage.ai.buying') : t('addonUsage.ai.buy', { tokens: number(credit.topUpSize) })}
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

/** The usage-based add-ons of the month: the AI credit with its top-up, and the SDI sends beyond the included ones. Hidden when neither applies. */
export function AddonUsageSection({ returnPath }: { returnPath?: string }) {
  const { t } = useTranslation();
  const usage = useAddonUsage();
  if (usage.isError) return <PlainSection title={t('addonUsage.title')}><p role="alert" className="text-sm text-destructive">{t('addonUsage.error')}</p></PlainSection>;
  if (!usage.data || (!usage.data.ai && !usage.data.sdi)) return null;
  return (
    <PlainSection title={t('addonUsage.title')} data-testid="addon-usage">
      <div className="space-y-6">
        <p className="text-sm text-muted-foreground">{t('addonUsage.description')}</p>
        {usage.data.ai && <AiCredit credit={usage.data.ai} returnPath={returnPath} />}
        {usage.data.sdi && ('remaining' in usage.data.sdi
          ? <SdiBalance quota={usage.data.sdi} key={usage.data.sdi.period} />
          : <SdiSends sends={usage.data.sdi} />)}
      </div>
    </PlainSection>
  );
}
