import { Link } from 'react-router-dom';
import { propertyWizardPath } from '@/features/properties/properties-paths';
import { useTranslation } from 'react-i18next';
import { FocusBlock, type CalmAction } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/lib/money-format';
import type { PricingAdapterConfig, SeasonalSuggestionsResponse } from '@/types';
import { Button } from '@/components/ui/button';

interface SuggestionsState {
  data: SeasonalSuggestionsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

interface PricingFocusProps {
  propertyId: string;
  currency: string | null | undefined;
  config: PricingAdapterConfig;
  suggestions: SuggestionsState;
  canWrite: boolean;
  isRecalculating: boolean;
  onRecalculate: () => void;
}

export function PricingFocus({
  propertyId,
  currency,
  config,
  suggestions,
  canWrite,
  isRecalculating,
  onRecalculate,
}: PricingFocusProps) {
  const { t, i18n } = useTranslation();
  const data = suggestions.data;
  const basePrice = data?.currentBasePrice ?? 0;
  const money = (amount: number) => formatMoney(amount, currency, i18n.language, t);

  const recalculate: CalmAction = {
    label: isRecalculating ? t('pricing.config.recalculating') : t('pricing.config.recalculateNow'),
    onClick: onRecalculate,
    loading: isRecalculating,
    testId: 'recalculate-btn',
  };
  if (!config.isEnabled) {
    return (
      <div className="space-y-2 text-sm text-muted-foreground" data-testid="pricing-focus" data-state="off">
        <p>{t('pricing.dashboard.disabledDescription')}</p>
        {basePrice > 0 && <p>{t('pricing.focus.offPrice', { price: money(basePrice) })}</p>}
      </div>
    );
  }

  if (suggestions.isLoading) {
    return (
      <div role="status" aria-busy="true" data-testid="suggestions-loading">
        <span className="sr-only">{t('pricing.dashboard.loading')}</span>
        <Skeleton aria-hidden="true" className="h-44 w-full rounded-xl motion-reduce:animate-none" />
      </div>
    );
  }

  if (suggestions.isError || !data) {
    return (
      <ErrorState
        testId="suggestions-error"
        title={t('pricing.dashboard.suggestionsLoadError')}
        error={suggestions.error}
        onRetry={() => void suggestions.refetch()}
      />
    );
  }

  if (!canWrite) {
    return <p className="text-muted-foreground">{basePrice > 0 ? t('pricing.focus.price', { price: money(basePrice) }) : t('pricing.dashboard.basePriceMissingTitle')}</p>;
  }

  if (basePrice <= 0) {
    return (
      <FocusBlock
        data-testid="pricing-focus"
        data-state="no-price"
        tone="warning"
        kicker={t('pricing.focus.kicker')}
        title={t('pricing.dashboard.basePriceMissingTitle')}
        body={t('pricing.dashboard.basePriceMissingDescription')}
        primary={{ label: t('pricing.dashboard.editProperty'), href: `/app/short-rent/properties/${propertyId}/edit` }}
      />
    );
  }

  if (data.items.length === 0) {
    return (
      <FocusBlock
        data-testid="pricing-focus"
        data-state="empty"
        kicker={t('pricing.focus.kicker')}
        title={t('pricing.dashboard.noSuggestions')}
        body={t('pricing.dashboard.noSuggestionsDescription')}
        primary={recalculate}
      />
    );
  }

  const computedBase = data.items.find((item) => item.basePrice !== basePrice)?.basePrice;
  if (computedBase !== undefined && computedBase !== basePrice) {
    return (
      <FocusBlock
        data-testid="pricing-focus"
        data-state="stale"
        tone="warning"
        kicker={t('pricing.focus.kicker')}
        title={t('pricing.focus.baseChangedTitle')}
        body={
          <span data-testid="base-changed-warning">
            {t('pricing.suggestions.baseChanged', { computed: money(computedBase), current: money(basePrice) })}
          </span>
        }
        primary={recalculate}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3" data-testid="current-base-price" data-state="ready">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{t('pricing.focus.kicker')}</p>
        <p className="text-xl font-semibold tabular-nums">{t('pricing.focus.price', { price: money(basePrice) })}</p>
        <p className="text-sm text-muted-foreground">{t('priceReview.separate')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="link"><Link to={propertyWizardPath(propertyId, 'prices')}>{t('priceReview.estimate')}</Link></Button>
        <Button variant="outline" onClick={onRecalculate} loading={isRecalculating} data-testid={recalculate.testId}>{recalculate.label}</Button>
      </div>
    </div>
  );
}
