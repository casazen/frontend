import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, CircleOff } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { formatDate, formatDateTime } from '@/lib/utils';
import { useApplySeasonalSuggestions, useSeasonalSuggestions } from '@/queries/use-pricing-adapter';
import type { PropertyDetailDto, SeasonalSuggestion } from '@/types';
import { PRICING_SECTION_ID } from '../lib/property-sheet';
import { propertyPricingPath } from '../properties-paths';
import { OverviewCard } from '@/components/shared/overview-card';

const CHART_NIGHTS = 14;

export function PropertySuggestionsCard({ property, canWrite }: { property: PropertyDetailDto; canWrite: boolean }) {
  const { t } = useTranslation();
  const { isEnabled, lastAdaptedAt, nextRunOn } = property.pricingAdapterSummary;

  return (
    <OverviewCard id={PRICING_SECTION_ID} className="scroll-mt-6" title={t('property.pricing.title')} data-testid="property-suggestions">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {isEnabled ? (
          <StatusPill tone="success" icon={CheckCircle2}>{t('property.pricing.on')}</StatusPill>
        ) : (
          <StatusPill icon={CircleOff}>{t('property.pricing.off')}</StatusPill>
        )}
        {isEnabled ? (
          <p className="text-xs text-foreground/70">
            {`${t('property.pricing.lastAdaptation')} ${lastAdaptedAt ? formatDateTime(lastAdaptedAt) : '—'} · ${t('property.pricing.nextRun')} ${nextRunOn ? formatDate(nextRunOn) : '—'}`}
          </p>
        ) : null}
      </div>
      {isEnabled ? <Suggestions property={property} canWrite={canWrite} /> : <ManageLink propertyId={property.id} />}
    </OverviewCard>
  );
}

function ManageLink({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  return (
    <Button asChild variant="ghost" size="sm" className="self-start">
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
      <div className="flex flex-wrap gap-2">
        {canWrite && items.length > 0 ? (
          <Button type="button" variant="ink" size="sm" disabled={!canApply} onClick={() => setConfirming(true)} data-testid="property-apply-suggestions">
            {t('pricing.suggestions.applyAll')}
          </Button>
        ) : null}
        <ManageLink propertyId={property.id} />
      </div>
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

  return (
    <figure className="min-w-0 space-y-2" data-testid="property-suggestions-chart">
      <figcaption className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('pricing.suggestions.chartTitle', { count: items.length })}</figcaption>
      <div aria-hidden="true">
        <div className="flex h-28 items-end gap-1.5 border-b border-border">
          {items.map((item) => (
            <div
              key={item.date}
              className="flex h-full min-w-0 flex-1 items-end justify-center gap-0.5"
              title={`${day(item.date)} · ${t('pricing.suggestions.base')} ${money(item.basePrice)} · ${t('pricing.suggestions.suggested')} ${money(item.suggestedPrice)}`}
            >
              <span className="w-1/2 max-w-3 rounded-t-sm bg-[var(--stone-300)]" style={heightOf(item.basePrice)} />
              <span className="w-1/2 max-w-3 rounded-t-sm bg-[var(--ink-700)]" style={heightOf(item.suggestedPrice)} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-foreground/70"><span>{day(items[0].date)}</span><span>{day(items[items.length - 1].date)}</span></div>
      </div>
      <div aria-hidden="true" className="flex flex-wrap gap-4 text-xs text-foreground/70">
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
