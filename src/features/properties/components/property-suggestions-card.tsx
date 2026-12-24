import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { useApplySeasonalSuggestions, useSeasonalSuggestions } from '@/queries/use-pricing-adapter';
import type { PropertyDetailDto, SeasonalSuggestion } from '@/types';
import { PRICING_SECTION_ID } from '../lib/property-sheet';
import { propertyPricingPath } from '../properties-paths';
import { OverviewActions, OverviewCard, QUIET_ACTION } from '@/components/shared/overview-card';

const CHART_NIGHTS = 14;
const NIGHTS_PER_COLUMN = 2;

const averageOf = (amounts: number[]) => amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length;

export function PropertySuggestionsCard({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const day = (date: string | null | undefined) => (date && formatStayDate(romeDateOf(date), i18n.language, { day: '2-digit', month: '2-digit' })) || '—';
  const { isEnabled, lastAdaptedAt, nextRunOn } = property.pricingAdapterSummary;

  return (
    <OverviewCard id={PRICING_SECTION_ID} className="scroll-mt-6" title={t('property.pricing.title')} data-testid="property-suggestions">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {isEnabled ? (
          <StatusPill tone="success" className="max-md:hidden">{t('property.pricing.on')}</StatusPill>
        ) : (
          <StatusPill>{t('property.pricing.off')}</StatusPill>
        )}
        {isEnabled ? (
          <p className="text-xs text-foreground/70">
            <span className="md:hidden">{`${t('property.pricing.on')} · `}</span>
            {`${t('property.pricing.lastAdaptation')} ${day(lastAdaptedAt)} · ${t('property.pricing.nextRun')} ${day(nextRunOn)}`}
          </p>
        ) : null}
      </div>
      {isEnabled ? <Suggestions property={property} canWrite={canWrite} /> : <OverviewActions><ManageLink propertyId={property.id} /></OverviewActions>}
    </OverviewCard>
  );
}

function ManageLink({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  return (
    <Button asChild variant="ghost" size="sm" className={QUIET_ACTION}>
      <Link to={propertyPricingPath(propertyId)} data-testid="property-manage-pricing">{t('property.detail.managePricing')}</Link>
    </Button>
  );
}

function Suggestions({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t, i18n } = useTranslation();
  const suggestions = useSeasonalSuggestions(property.id);
  const apply = useApplySeasonalSuggestions(property.id);
  const [confirming, setConfirming] = useState(false);
  const today = todayInRome();
  const items = (suggestions.data?.items ?? []).filter((item) => item.date >= today);
  // Prices computed on another base price are never applied: the page of the suggestions asks to compute them again.
  const stale = items.some((item) => item.basePrice !== suggestions.data?.currentBasePrice);
  const canApply = canWrite && !stale && !suggestions.isFetching && !suggestions.isError && items.length > 0;

  const confirm = async () => {
    await apply.mutateAsync(items.map((item) => ({ date: item.date, price: item.suggestedPrice })));
  };

  return (
    <>
      {items.length > 0 ? <SuggestionsChart items={items.slice(0, CHART_NIGHTS)} currency={property.currency} /> : null}
      {suggestions.isError ? (
        <p role="alert" className="text-sm">{t('property.pricing.loadError')}</p>
      ) : stale ? (
        <p role="status" className="text-sm">{t('priceReview.blocked')}</p>
      ) : null}
      <OverviewActions>
        {canWrite && items.length > 0 ? (
          <Button type="button" variant="ink" size="sm" disabled={!canApply} onClick={() => setConfirming(true)} data-testid="property-apply-suggestions">
            {t('pricing.suggestions.applyAll')}
          </Button>
        ) : null}
        <ManageLink propertyId={property.id} />
      </OverviewActions>
      <ConfirmationDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('property.pricing.applyTitle', { count: items.length })}
        description={t('property.pricing.applyDescription', {
          from: formatStayDate(items[0]?.date ?? '', i18n.language),
          to: formatStayDate(items.at(-1)?.date ?? '', i18n.language),
        })}
        consequences={[t('priceReview.manualWarning')]}
        confirmLabel={t('pricing.suggestions.applyAll')}
        onConfirm={confirm}
        isLoading={apply.isPending}
      />
    </>
  );
}

function SuggestionsChart({ items, currency }: { items: SeasonalSuggestion[]; currency: string }) {
  const { t, i18n } = useTranslation();
  const highest = Math.max(...items.flatMap((item) => [item.basePrice, item.suggestedPrice]), 1);
  const money = (amount: number) => formatMoney(amount, currency, i18n.language, t);
  const day = (date: string) => formatStayDate(date, i18n.language, { day: 'numeric', month: 'short' });
  const heightOf = (amount: number) => ({ height: `${(amount / highest) * 100}%` });

  const columns = Array.from({ length: Math.ceil(items.length / NIGHTS_PER_COLUMN) }, (_, index) => items.slice(index * NIGHTS_PER_COLUMN, (index + 1) * NIGHTS_PER_COLUMN));

  return (
    <figure className="relative min-w-0 md:space-y-2" data-testid="property-suggestions-chart">
      <figcaption className="max-md:sr-only text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('pricing.suggestions.chartTitle', { count: items.length })}</figcaption>
      <div aria-hidden="true">
        <div className="flex h-[7.5rem] items-end gap-1.5 border-b border-[var(--stone-300)] pt-1.5 max-md:h-20 max-md:gap-1 max-md:border-b-0">
          {columns.map((nights) => (
            <div
              key={nights[0].date}
              className="flex h-full min-w-0 flex-1 items-end gap-0.5"
              title={nights.map((item) => `${day(item.date)} · ${t('pricing.suggestions.base')} ${money(item.basePrice)} · ${t('pricing.suggestions.suggested')} ${money(item.suggestedPrice)}`).join('\n')}
            >
              <span className="flex-1 rounded-t-[3px] bg-[var(--stone-300)] max-md:hidden" style={heightOf(averageOf(nights.map((item) => item.basePrice)))} />
              <span className="flex-1 rounded-t-[3px] bg-[var(--ink-700)]" style={heightOf(averageOf(nights.map((item) => item.suggestedPrice)))} />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="flex flex-wrap gap-4 text-xs text-foreground/70 max-md:hidden">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--stone-300)]" />{t('pricing.suggestions.base')}</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--ink-700)]" />{t('pricing.suggestions.suggested')}</span>
      </div>
      <ul className="sr-only">
        {items.map((item) => (
          <li key={item.date}>{`${formatStayDate(item.date, i18n.language)}: ${t('pricing.suggestions.base')} ${money(item.basePrice)}, ${t('pricing.suggestions.suggested')} ${money(item.suggestedPrice)}`}</li>
        ))}
      </ul>
    </figure>
  );
}
