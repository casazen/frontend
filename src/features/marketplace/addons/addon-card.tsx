import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { OrgAddon } from '@/types';
import { CARD_BUTTON, CARD_NOTE } from '../components/marketplace-card';
import { MarketplaceStatusBadge } from '../components/marketplace-status-badge';
import { AddonShell } from './addon-shell';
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
  const prices = [
    addon.priceMonthly !== null ? monthlyPrice(addon.priceMonthly) : null,
    addon.pricePerPropertyMonthly !== null ? t('marketplace.addons.price.perProperty', { amount: money(addon.pricePerPropertyMonthly) }) : null,
  ].filter((price): price is string => price !== null);
  const tax = pricesIncludeVat != null ? t(pricesIncludeVat ? 'marketplace.addons.price.taxIncluded' : 'marketplace.addons.price.tax') : null;
  const scope = t('marketplace.addons.scope');

  const note = addon.includedInPlan
    ? `${scope} · ${t('marketplace.addons.price.included')}`
    : [...(prices.length > 0 ? [...prices, tax] : [t('marketplace.card.costUnknown')]), vatBased ? null : scope].filter(Boolean).join(' · ');

  const turnOn = addon.includedInPlan || base31;
  const buys = available && mayBuy && !goToPlan;
  const summary = [addon.includedInPlan ? t('marketplace.addons.price.includedShort') : (prices[0] ?? t('marketplace.card.costUnknown')), buys ? t(turnOn ? 'marketplace.addons.action.turnOn' : 'marketplace.addons.action.addShort') : null]
    .filter(Boolean)
    .join(' · ');
  const reason = addon.reason
    ? t(`marketplace.addons.reason.${reasonKey(addon.reason)}`, { names: addon.requires.map((code) => t(`commercial.addons.${code}.title`)).join(', ') })
    : null;
  const increases = active && vatBased && mayBuy;
  const leadsToPlan = mayBuy && (addon.state === 'unavailable' || (available && goToPlan)) && planPath && addon.reason !== 'not_offered';

  return (
    <AddonShell
      testId={testId}
      name={name}
      text={description}
      note={<p data-testid={`${testId}-price`}>{note}</p>}
      summary={summary}
      pill={<MarketplaceStatusBadge status={active ? 'Active' : 'NotActive'} data-testid={`${testId}-status`} />}
      more={
        reason ? (
          <p className={CARD_NOTE} data-testid={`${testId}-reason`}>{reason}</p>
        ) : available && !mayBuy ? (
          <p className={CARD_NOTE} data-testid={`${testId}-admin-only`}>{t('marketplace.addons.adminOnly')}</p>
        ) : null
      }
      actions={
        buys ? (
          <Button type="button" size="sm" className={CARD_BUTTON} disabled={disabled} onClick={() => onChoose(addon)} aria-label={t(turnOn ? 'marketplace.addons.action.turnOnAria' : 'marketplace.addons.action.addAria', { name })} data-testid={`${testId}-action`}>
            {t(turnOn ? 'marketplace.addons.action.turnOn' : 'marketplace.addons.action.add')}
          </Button>
        ) : increases ? (
          <Button type="button" size="sm" variant="outline" className={CARD_BUTTON} disabled={disabled} onClick={() => onChoose(addon)} data-testid={`${testId}-vats`}>
            {t('commercial.increaseVatCount')}
          </Button>
        ) : leadsToPlan ? (
          <Button asChild variant="outline" size="sm" className={CARD_BUTTON}>
            <Link to={planPath} aria-label={t('marketplace.addons.action.goToPlanAria', { name })} data-testid={`${testId}-plan`}>
              {t('marketplace.addons.action.goToPlan')}
            </Link>
          </Button>
        ) : null
      }
    />
  );
}
