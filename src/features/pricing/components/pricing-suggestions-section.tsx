import { useState } from 'react';
import { Link } from 'react-router-dom';
import { parsePriceText } from '@/features/bookings/lib/day-rules-model';
import { propertyCalendarPath } from '@/features/properties/properties-paths';
import { useCalendarDays } from '@/queries/use-calendar-days';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslation } from 'react-i18next';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PlainSection } from '@/components/shared/calm';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { currencyCodeOf, formatAmount, formatMoney } from '@/lib/money-format';
import { formatDate, formatDateTime } from '@/lib/utils';
import type { SeasonalSuggestionsResponse } from '@/types';
import { ruleLabel } from '../seasonal-rules';

const FIRST_NIGHTS = 7;

const AXIS_DIGITS = { minimumFractionDigits: 0, maximumFractionDigits: 0 };

interface PricingSuggestionsSectionProps {
  data: SeasonalSuggestionsResponse;
  currency: string | null | undefined;
  propertyId: string;
  canOpenCalendar: boolean;
  busy: boolean;
  blocked: boolean;
  onReview: () => void;
  onApply?: (items: { date: string; price: number }[], done: () => void) => void;
}

export function PricingSuggestionsSection({ propertyId, data, currency, canOpenCalendar, busy, blocked, onReview, onApply }: PricingSuggestionsSectionProps) {
  const { t, i18n } = useTranslation();
  const money = (amount: number) => formatMoney(amount, currency, i18n.language, t);
  const axisPrice = (amount: number) =>
    currencyCodeOf(currency) ? formatMoney(amount, currency, i18n.language, t, AXIS_DIGITS) : formatAmount(amount, i18n.language, AXIS_DIGITS);
  const language = i18n.language;
  const items = data.items;
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const calendar = useCalendarDays({ propertyId, from: items[0].date, to: items[items.length - 1].date });
  const property = calendar.data?.properties.find((p) => p.propertyId === propertyId);
  const days = new Map(property?.days.map((day) => [day.date, day]));
  const proposed = (item: (typeof items)[number]) => {
    const edit = selected.includes(item.date) ? edits[item.date] : undefined;
    return edit?.trim() ? parsePriceText(edit).value : item.suggestedPrice;
  };
  const today = calendar.data?.today ?? todayInRome();
  const eligible = items.filter((item) => days.has(item.date) && item.date >= today);
  const chosen = eligible.filter((item) => selected.includes(item.date));
  const canReview = !busy && !blocked && !calendar.isFetching && !calendar.isError && !!onApply && chosen.length > 0
    && chosen.length === selected.length && chosen.every((item) => (proposed(item) ?? 0) > 0);
  const confirm = () => {
    if (!canReview || !onApply) return;
    onApply(chosen.map((item) => ({ date: item.date, price: proposed(item)! })), () => {
      setReviewing(false);
      setSelected([]);
      setEdits({});
    });
  };
  const visible = showAll ? items : items.slice(0, FIRST_NIGHTS);
  const thisYear = todayInRome().slice(0, 4);

  const chartData = items.map((s) => ({
    date: s.date,
    suggested: s.suggestedPrice,
    base: s.basePrice,
    label: formatDate(s.date, 'dd/MM'),
  }));

  const shortDay = (date: string) =>
    formatStayDate(
      date,
      language,
      date.startsWith(thisYear) ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
    );

  return (
    <PlainSection className="rounded-xl border bg-card p-4 sm:p-5" title={t('pricing.suggestions.details')} data-testid="pricing-suggestions">
      <div className="space-y-6 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p data-testid="apply-notice">{t('pricing.suggestions.applyNotice')}</p>
          {data.computedAt && <p data-testid="computed-at">{t('pricing.suggestions.computedAt', { date: formatDateTime(data.computedAt) })}</p>}
        </div>
        {blocked && <p role="status" className="text-sm">{t('priceReview.blocked')}</p>}
        {!calendar.isFetching && (calendar.isError || days.size < items.length) && (
          <Button type="button" variant="outline" onClick={() => void calendar.refetch()}>{t('priceReview.retry')}</Button>
        )}
        <div className="space-y-2">
          <table className="w-full text-sm max-md:block" data-testid="suggestions-table">
            <thead className="max-md:sr-only">
              <tr className="text-left text-muted-foreground [&>th]:py-3 [&>th]:font-medium">
                <th scope="col">{t('pricing.suggestions.date')}</th>
                <th scope="col" className="text-right">{t('priceReview.current')}</th>
                <th scope="col" className="text-right">{t('pricing.suggestions.suggested')}</th>
                <th scope="col" className="text-right">{t('priceReview.difference')}</th>
              </tr>
            </thead>
            <tbody className="max-md:block">
              {visible.map((item) => {
                const { date } = item;
                const longDay = formatStayDate(date, language);
                const day = days.get(date);
                const manual = day?.priceSource === 'DayRule';
                const changeSinceApplied = day && item.appliedPrice != null
                  ? (day.priceCents - Math.round(item.appliedPrice * 100)) / 100 : null;
                const price = proposed(item);
                const delta = day && price !== undefined ? (Math.round(price * 100) - day.priceCents) / 100 : null;
                const editable = !!onApply && !blocked && eligible.includes(item) && !calendar.isError;
                return (
                  <tr key={date} className="border-t align-middle focus-within:bg-primary/5 max-md:grid max-md:grid-cols-[repeat(3,minmax(0,1fr))] max-md:gap-x-2 max-md:gap-y-2 max-md:py-4">
                    <td className="md:py-3 md:pr-4 max-md:col-span-3">
                      <div className="flex items-start gap-3">
                        {onApply && (
                          <input type="checkbox" checked={selected.includes(date)} disabled={!editable || busy}
                            aria-label={t('priceReview.select', { date: longDay })}
                            className="mt-0.5 size-5 shrink-0 accent-primary"
                            onChange={(event) => setSelected(event.target.checked ? [...selected, date] : selected.filter((d) => d !== date))} />
                        )}
                        <div>
                          <p className="font-medium">{shortDay(date)}</p>
                          <p className="text-muted-foreground">{ruleLabel(item, t, language)}</p>
                          {manual && !canOpenCalendar && <p>{t('priceReview.manualPrice')}</p>}
                          {manual && canOpenCalendar && <Link className="text-primary underline underline-offset-4" to={`${propertyCalendarPath(propertyId)}&view=month&from=${date}&night=${date}`}>{t('priceReview.manualPrice')}</Link>}
                          {manual && canOpenCalendar && <p className="max-w-72 text-xs text-muted-foreground">{t('priceReview.manualWins')}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums md:text-right">
                      <span className="block text-xs text-muted-foreground md:hidden">{t('priceReview.current')}</span>
                      {day ? money(day.priceCents / 100) : '—'}
                      {item.appliedPrice != null && (
                        <span className="block text-xs text-muted-foreground">
                          {t('pricing.suggestions.applied')}
                          {changeSinceApplied !== 0 && ` ${money(item.appliedPrice)}`}
                          {changeSinceApplied !== null && changeSinceApplied !== 0 && (
                            <span className="block">{t('priceReview.sinceApplied', {
                              difference: `${changeSinceApplied > 0 ? '+' : ''}${money(changeSinceApplied)}`,
                            })}</span>
                          )}
                        </span>
                      )}
                      {day && !manual && <span className="block text-xs text-muted-foreground">{t(`booking.calendar.day.source.${day.priceSource}`)}</span>}
                    </td>
                    <td className="text-right tabular-nums">
                      <span className="block text-xs text-muted-foreground md:hidden">{t('pricing.suggestions.suggested')}</span>
                      <strong>{money(item.suggestedPrice)}</strong>
                      {editable && selected.includes(date) && (
                        <Input inputMode="decimal" className="ml-auto mt-1 max-w-28 text-right" disabled={busy}
                          data-testid={`seasonal-edit-${date}`} placeholder={String(item.suggestedPrice)}
                          aria-label={t('pricing.suggestions.priceFor', { date: longDay })} aria-invalid={price === undefined}
                          value={edits[date] ?? ''}
                          onChange={(event) => setEdits({ ...edits, [date]: event.target.value })} />
                      )}
                      {price === undefined && <p role="alert" className="text-xs text-destructive">{t('booking.calendar.dayRules.errors.priceInvalid')}</p>}
                    </td>
                    <td className="text-right tabular-nums">
                      <span className="block text-xs text-muted-foreground md:hidden">{t('priceReview.difference')}</span>
                      {delta !== null ? `${delta > 0 ? '+' : ''}${money(delta)}` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length < items.length && (
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setShowAll(true)}>
              {t('pricing.suggestions.showAll', { count: items.length })}
            </Button>
          )}
          {onApply && !blocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <Button type="button" variant="ghost" disabled={busy || !eligible.length || calendar.isError}
                onClick={() => setSelected(selected.length ? [] : eligible.map((item) => item.date))}>
                {t(selected.length ? 'priceReview.clear' : 'priceReview.selectAll')}
              </Button>
              <Button type="button" disabled={!canReview} data-testid="review-suggestions" onClick={() => {
                onReview();
                void calendar.refetch();
                setReviewing(true);
              }}>
                {chosen.length > 0 ? t('priceReview.review', { count: chosen.length }) : t('priceReview.reviewRates')}
              </Button>
            </div>
          )}
          <Dialog open={reviewing} onOpenChange={setReviewing}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{t('priceReview.review', { count: chosen.length })}</DialogTitle>
                <DialogDescription>{t('priceReview.existing')}</DialogDescription>
              </DialogHeader>
              <ul className="max-h-[44dvh] divide-y overflow-y-auto text-sm">
                {chosen.map((item) => {
                  const day = days.get(item.date)!;
                  return (
                    <li className="flex flex-wrap justify-between gap-2 py-3" key={item.date}>
                      <span>{shortDay(item.date)}{day.priceSource === 'DayRule' && <small className="block">{t('priceReview.manualPrice')}</small>}</span>
                      <span className="tabular-nums">{money(day.priceCents / 100)} → <strong>{money(proposed(item)!)}</strong></span>
                    </li>
                  );
                })}
              </ul>
              {chosen.some((item) => days.get(item.date)?.priceSource === 'DayRule') && <p className="text-sm">{t('priceReview.manualWarning')}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" disabled={busy} onClick={() => setReviewing(false)}>{t('priceReview.back')}</Button>
                <Button disabled={!canReview} onClick={confirm} data-testid="confirm-suggestions">{t('priceReview.confirm', { count: chosen.length })}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <Accordion type="single" collapsible>
          <AccordionItem value="trend">
            <AccordionTrigger>{t('pricing.suggestions.chartTitle', { count: items.length })}</AccordionTrigger>
            <AccordionContent>
              <div aria-hidden="true">
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData} margin={{ top: 5, right: 8, left: 0, bottom: 5 }} accessibilityLayer={false}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={32} />
                    <YAxis tick={{ fontSize: 11 }} width={48} tickFormatter={(value: number) => axisPrice(value)} />
                    <Tooltip
                      formatter={(value, name) => [
                        money(typeof value === 'number' ? value : 0),
                        name === 'suggested' ? t('pricing.suggestions.suggested') : t('pricing.suggestions.base'),
                      ]}
                      labelFormatter={(label) => `${t('pricing.suggestions.date')}: ${label}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="suggested"
                      stroke="var(--color-primary)"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                      name="suggested"
                    />
                    <Line
                      type="monotone"
                      dataKey="base"
                      stroke="var(--color-muted-foreground)"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      dot={false}
                      isAnimationActive={false}
                      name="base"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </PlainSection>
  );
}
