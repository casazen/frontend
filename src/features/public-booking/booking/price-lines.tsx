import { Fragment, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Info } from 'lucide-react';
import { formatPrice } from '@/features/public-site/stay/stay-format';
import { siteLocale } from '@/lib/site-language';
import type { DirectBookingQuote, QuoteLine } from '@/types';
import '@/features/public-booking/booking/booking.css';

interface PriceLinesProps {
  extras?: { id: string; name: string; quantity: number; cents: number }[];
  quote: DirectBookingQuote;
  /** The tax was worked out for the oldest age of a minor because the ages are not asked yet: it is called an estimate, and says so. */
  estimatedTax: boolean;
  /** The children were priced at 17 years because their ages are not asked yet, and the price of this house depends on them. */
  estimatedChildren?: boolean;
  stale?: boolean;
  idPrefix?: string;
}

function cantonOf(quote: DirectBookingQuote): string | null {
  return quote.touristTax.switzerland?.canton ?? null;
}

function missingTaxReason(quote: DirectBookingQuote, t: TFunction): string {
  const status = quote.touristTax.status;
  if (quote.touristTax.switzerland?.gap === 'TicinoLongStay') return t('publicBooking.touristTaxSwissLongStay');
  const unavailable = status === 'RateUnavailable' || status === 'CategoryRequired' || status === 'NightlyPriceRequired';
  return unavailable ? t('publicBooking.touristTaxUnavailable') : t('publicBooking.touristTaxAgesRequired');
}

function MissingTaxNote({ quote }: { quote: DirectBookingQuote }) {
  const { t } = useTranslation();
  if (quote.touristTax.status === 'Calculated') return null;
  const canton = cantonOf(quote);
  return (
    <div className="pp-line" data-testid="tourist-tax-line">
      <dt>{canton ? t('publicBooking.tassaSoggiornoCanton', { canton }) : t('publicBooking.tassaSoggiorno')}</dt>
      <dd className="text-right text-[var(--cz-public-muted)]">{missingTaxReason(quote, t)}</dd>
    </div>
  );
}

function linesOf(quote: DirectBookingQuote): QuoteLine[] {
  if (quote.lines && quote.lines.length > 0) return quote.lines;
  const cents = (amount: number) => Math.round(amount * 100);
  const lines: QuoteLine[] = [
    { kind: 'Nights', quantity: quote.nights, unitAmountCents: cents(quote.nightlyRate), amountCents: cents(quote.lodgingTotal) },
  ];
  if (quote.cleaningFee > 0) lines.push({ kind: 'CleaningFee', quantity: 1, unitAmountCents: cents(quote.cleaningFee), amountCents: cents(quote.cleaningFee) });
  if (quote.touristTax.status === 'Calculated' && quote.touristTax.amount !== null) {
    lines.push({ kind: 'TouristTax', quantity: null, unitAmountCents: null, amountCents: cents(quote.touristTax.amount) });
  }
  lines.push({ kind: 'Total', quantity: null, unitAmountCents: null, amountCents: cents(quote.totalPrice) });
  return lines;
}

export function PriceLines({ quote, estimatedTax, estimatedChildren = false, stale = false, idPrefix, extras = [] }: PriceLinesProps) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const [taxOpen, setTaxOpen] = useState(false);
  const locale = siteLocale(i18n.language);
  const money = (cents: number) => formatPrice(cents, quote.currency, locale, t);
  const noteId = `${idPrefix ?? uid}-tax-note`;
  const swiss = quote.touristTax.switzerland != null;
  const canton = cantonOf(quote);

  const taxLabel = (): string => {
    if (canton) return estimatedTax ? t('propertyBooking.lines.touristTaxCantonEstimated', { canton }) : t('propertyBooking.lines.touristTaxCanton', { canton });
    return estimatedTax ? t('propertyBooking.lines.touristTaxEstimated') : t('propertyBooking.lines.touristTax');
  };

  const label = (line: QuoteLine): string => {
    switch (line.kind) {
      case 'Nights':
        return t('propertyBooking.lines.nights', { count: line.quantity ?? 1, price: money(line.unitAmountCents ?? 0) });
      case 'WeekendNights':
        return t('propertyBooking.lines.weekendNights', { count: line.quantity ?? 1, price: money(line.unitAmountCents ?? 0) });
      case 'ChildrenSupplement': {
        const values = { count: line.quantity ?? 1, price: money(line.unitAmountCents ?? 0), from: line.fromAge ?? 0, to: line.toAge ?? 17 };
        const text = line.fromAge === 0 && line.toAge === 17 ? t('propertyBooking.lines.children', values) : t('propertyBooking.lines.childrenBand', values);
        return estimatedChildren ? `${text} ${t('propertyBooking.lines.estimate')}` : text;
      }
      case 'PetSupplement':
        return (line.quantity ?? 1) > 1
          ? t('propertyBooking.lines.petsPerNight', { count: line.quantity ?? 1, price: money(line.unitAmountCents ?? 0) })
          : t('propertyBooking.lines.petsPerStay');
      case 'CleaningFee':
        return t('publicBooking.pulizia');
      case 'TouristTax':
        return taxLabel();
      case 'Discount':
      case 'LengthOfStayDiscount':
        return t('propertyBooking.lines.discount');
      case 'Total':
        return t('publicBooking.totale');
    }
  };

  const lines = linesOf(quote);

  return (
    <div className="space-y-3" data-testid="price-breakdown">
      <dl className="pp-lines" data-stale={stale || undefined} aria-label={t('publicBooking.priceBreakdownTitle')}>
        {lines.map((line, index) => {
          if (line.kind === 'Total') {
            return (
              <Fragment key={`${line.kind}-${index}`}>
                {extras.map((extra) => (
                  <div className="pp-line" key={extra.id}>
                    <dt>{extra.name}{extra.quantity > 1 && ` × ${extra.quantity}`}</dt>
                    <dd>{money(extra.cents)}</dd>
                  </div>
                ))}
                <div className="pp-line pp-line--total">
                  <dt>{label(line)}</dt>
                  <dd data-testid="price-breakdown-total">{money(line.amountCents + extras.reduce((sum, extra) => sum + extra.cents, 0))}</dd>
                </div>
              </Fragment>
            );
          }
          return (
            <div key={`${line.kind}-${index}`} className="pp-line" data-testid={line.kind === 'TouristTax' ? 'tourist-tax-line' : undefined}>
              <dt>
                {label(line)}
                {line.kind === 'TouristTax' ? (
                  <button
                    type="button"
                    className="pp-tax"
                    aria-expanded={taxOpen}
                    aria-controls={noteId}
                    onClick={() => setTaxOpen((open) => !open)}
                  >
                    <Info aria-hidden />
                    <span className="sr-only">{t('propertyBooking.lines.touristTaxWhat')}</span>
                  </button>
                ) : null}
              </dt>
              <dd>{money(line.amountCents)}</dd>
            </div>
          );
        })}
        {quote.touristTax.status !== 'Calculated' && !lines.some((line) => line.kind === 'TouristTax') ? <MissingTaxNote quote={quote} /> : null}
      </dl>
      {taxOpen ? (
        <p className="pp-taxnote" id={noteId}>
          {swiss ? t('propertyBooking.lines.touristTaxSwissHelp') : t('propertyBooking.lines.touristTaxHelp')}
          {estimatedTax ? ` ${t('propertyBooking.lines.touristTaxEstimateHelp')}` : ''}
        </p>
      ) : null}
    </div>
  );
}
