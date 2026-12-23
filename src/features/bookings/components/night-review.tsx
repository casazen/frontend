import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { usePreviewCalendarChange } from '@/queries/use-calendar-changes';
import type { CalendarDayInfo } from '@/types/calendar-days.types';
import type { Property } from '@/types/property.types';
import { formatDayPrice } from '../lib/day-layer';
import { emptyDayRules, toChangeRequest } from '../lib/day-rules-model';
import type { DaySelection } from '../lib/day-selection';
import { ordinaryNight } from '@/lib/ordinary-night';

interface NightReviewProps {
  selection: DaySelection;
  day: CalendarDayInfo;
  currency: string;
  rates?: Pick<Property, 'nightlyRate' | 'weekendSurchargePercent'>;
  canEdit: boolean;
}

export function NightReview({ selection, day, currency, rates, canEdit }: NightReviewProps) {
  const { t, i18n } = useTranslation();
  const money = (cents: number) => formatDayPrice(cents, currency, i18n.language);
  const { data, mutate, isPending } = usePreviewCalendarChange();
  const reviewReset = canEdit && day.priceSource === 'DayRule';
  const { propertyId, from, to } = selection;
  const request = useMemo(() => toChangeRequest({ propertyId, from, to, anchor: from }, { ...emptyDayRules(), price: { action: 'Clear', text: '' } }), [propertyId, from, to]);

  useEffect(() => {
    if (reviewReset) mutate(request);
  }, [reviewReset, request, mutate, day.priceCents]);

  // The server knows if clearing a manual price reveals a seasonal rate.
  const sample = data?.properties.find((p) => p.propertyId === propertyId)?.samples.find((s) => s.date === from && s.before.priceCents === day.priceCents);
  const after = sample?.after.priceCents;
  const delta = after === undefined ? undefined : after - day.priceCents;
  const ordinary = rates && rates.nightlyRate > 0 ? ordinaryNight(day.date, rates.nightlyRate, rates.weekendSurchargePercent) : null;
  const restriction = (flag: boolean) => t(flag ? 'booking.calendar.dayRules.current.closed' : 'booking.calendar.dayRules.current.open');
  return (
    <section className="space-y-3 text-sm" data-testid="night-review">
      <dl className="divide-y [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-3 [&>div]:py-2.5 [&_dd]:text-right [&_dd]:font-medium [&_dd]:tabular-nums">
        <div>
          <dt>{t('priceReview.night')}<span className="block text-muted-foreground">{t(`booking.calendar.day.source.${day.priceSource}`)}</span></dt>
          <dd className="text-2xl">{money(day.priceCents)}</dd>
        </div>
        {ordinary && (day.priceSource === 'DayRule' || day.priceSource === 'Seasonal' || ordinary.surcharge > 0) && (
          <div>
            <dt>{t('priceReview.ordinary')}
              {ordinary.surcharge > 0 && <span className="block text-muted-foreground">{t('priceReview.formula', { price: money(ordinary.base), percent: ordinary.surcharge })}</span>}
            </dt>
            <dd>{money(ordinary.price)}</dd>
          </div>
        )}
        <div><dt>{t('booking.calendar.dayRules.minNights')}</dt><dd>{day.minNights}</dd></div>
        {day.maxNights != null && <div><dt>{t('booking.calendar.dayRules.maxNights')}</dt><dd>{day.maxNights}</dd></div>}
        <div><dt>{t('booking.calendar.bulk.fields.closedToArrival')}</dt><dd>{restriction(day.closedToArrival)}</dd></div>
        <div><dt>{t('booking.calendar.bulk.fields.closedToDeparture')}</dt><dd>{restriction(day.closedToDeparture)}</dd></div>
        {day.closedToSale && <div><dt>{t('booking.calendar.bulk.fields.closedToSale')}</dt><dd>{t('booking.calendar.dayRules.current.saleClosed')}</dd></div>}
        {day.minAdvanceDays != null && <div><dt>{t('booking.calendar.dayRules.minAdvanceDays')}</dt><dd>{day.minAdvanceDays}</dd></div>}
        {day.maxAdvanceDays != null && <div><dt>{t('booking.calendar.dayRules.maxAdvanceDays')}</dt><dd>{day.maxAdvanceDays}</dd></div>}
      </dl>
      {reviewReset && (
        <div role="status" className="space-y-1 rounded-md bg-muted px-3 py-2.5" data-testid="night-restore">
          {isPending ? t('booking.calendar.bulk.summary.loading') : after !== undefined && delta !== undefined ? (
            <p>{t('priceReview.restore', { price: money(after) })} <strong>({delta > 0 ? '+' : ''}{money(delta)})</strong></p>
          ) : (
            <p>{t('priceReview.noPreview')} <Button type="button" variant="link" onClick={() => mutate(request)}>{t('booking.calendar.day.retry')}</Button></p>
          )}
          <p className="text-muted-foreground">{t('priceReview.existing')}</p>
        </div>
      )}
    </section>
  );
}
