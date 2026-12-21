import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { OrgAddon } from '@/types';
import { MarketplaceStatusBadge } from '../components/marketplace-status-badge';
import { AddonIcon } from './addon-icon';
import { formatMoney } from './addon-model';

const reasonKey = (reason: string) => reason.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

interface AddonCardProps {
  addon: OrgAddon;
  mayBuy: boolean;
  disabled?: boolean;
  goToPlan?: boolean;
  base31?: boolean;
  pricesIncludeVat?: boolean;
  planPath: string | null;
  onChoose: (addon: OrgAddon) => void;
}

export function AddonCard({ addon, mayBuy, planPath, disabled, goToPlan, base31, pricesIncludeVat, onChoose }: AddonCardProps) {
  const { t, i18n } = useTranslation();
  const name = t(`commercial.addons.${addon.code}.title`);
  const money = (amount: number) => formatMoney(amount, addon.currency, i18n.language);
  const testId = `marketplace-addon-${addon.code}`;
  const active = addon.state === 'active';
  const available = addon.state === 'available';
  const vatBased = base31 && addon.code === 'sdi';
  const description = base31 && ['ai', 'sdi', 'channels'].includes(addon.code)
    ? t(`commercial.baseModuleInfo.${addon.code}`, { count: addon.includedMonthlySends ?? 0 })
    : t(`commercial.addons.${addon.code}.text`, { count: addon.includedMonthlySends ?? 0 });
  const monthlyPrice = (amount: number) => {
    if (base31) return t(vatBased ? 'commercial.pricePerVat' : 'commercial.pricePerOrg', { price: money(amount) });
    return goToPlan ? money(amount) + t('commercial.perRoomMonth') : t('marketplace.addons.price.month', { amount: money(amount) });
  };

  const reason = addon.reason
    ? t(`marketplace.addons.reason.${reasonKey(addon.reason)}`, { names: addon.requires.map((code) => t(`commercial.addons.${code}.title`)).join(', ') })
    : null;

  return (
    <li className="flex h-full min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm" data-testid={testId}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-text">
          <AddonIcon code={addon.code} className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="break-words font-medium">{name}</h3>
            <MarketplaceStatusBadge status={active ? 'Active' : 'NotActive'} data-testid={`${testId}-status`} />
          </div>
          <p className="text-sm text-foreground/70">{description}</p>
          <div className="text-sm" data-testid={`${testId}-price`}>
            {addon.includedInPlan ? (
              <p className="font-medium">{t('marketplace.addons.price.included')}</p>
            ) : addon.priceMonthly !== null || addon.pricePerPropertyMonthly !== null ? (
              <>
                {addon.priceMonthly !== null ? <p className="font-medium">{monthlyPrice(addon.priceMonthly)}</p> : null}
                {addon.pricePerPropertyMonthly !== null ? (
                  <p className={addon.priceMonthly === null ? 'font-medium' : undefined}>
                    {t('marketplace.addons.price.perProperty', { amount: money(addon.pricePerPropertyMonthly) })}
                  </p>
                ) : null}
                {pricesIncludeVat != null && <p className="text-foreground/70">{t(pricesIncludeVat ? 'commercial.compareNoteVatIncluded' : 'marketplace.addons.price.tax')}</p>}
              </>
            ) : (
              <p className="text-foreground/70">{t('marketplace.card.costUnknown')}</p>
            )}
          </div>
          {!vatBased && <p className="text-sm text-foreground/70">{t('marketplace.addons.scope')}</p>}
          {reason ? (
            <p className="text-sm text-foreground/70" data-testid={`${testId}-reason`}>
              {reason}
            </p>
          ) : null}
          {available && !mayBuy ? (
            <p className="text-sm text-foreground/70" data-testid={`${testId}-admin-only`}>
              {t('marketplace.addons.adminOnly')}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {available && mayBuy && !goToPlan ? (
          <Button type="button" size="sm" disabled={disabled} onClick={() => onChoose(addon)} aria-label={t(addon.includedInPlan || base31 ? 'marketplace.addons.action.turnOnAria' : 'marketplace.addons.action.addAria', { name })} data-testid={`${testId}-action`}>
            {t(addon.includedInPlan || base31 ? 'marketplace.addons.action.turnOn' : 'marketplace.addons.action.add')}
          </Button>
        ) : null}
        {active && vatBased && mayBuy ? (
          <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onChoose(addon)} data-testid={`${testId}-vats`}>
            {t('commercial.increaseVatCount')}
          </Button>
        ) : null}
        {mayBuy && (addon.state === 'unavailable' || (available && goToPlan)) && planPath && addon.reason !== 'not_offered' ? (
          <Button asChild variant="outline" size="sm">
            <Link to={planPath} aria-label={t('marketplace.addons.action.goToPlanAria', { name })} data-testid={`${testId}-plan`}>
              {t('marketplace.addons.action.goToPlan')}
            </Link>
          </Button>
        ) : null}
      </div>
    </li>
  );
}
