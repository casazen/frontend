import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { History } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { PropertyCode } from '@/components/shared/desk/desk';
import { Alert } from '@/components/ui/alert';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatStayDate, nightsBetween } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import { useHostBookingQuote } from '@/queries/use-bookings';
import { useProperties } from '@/queries/use-properties';
import { activeLink, agreedTotal, portalName, toQuotePayload, type NewBookingValues } from '../lib/new-booking-model';
import { quoteTouristTaxLabel, quoteTouristTaxText } from '../lib/quote-tourist-tax';

function Row({ label, children, total = false }: { label: string; children: React.ReactNode; total?: boolean }) {
  return (
    <div className={cn('flex min-w-0 items-baseline justify-between gap-4', total && 'border-t border-border pt-2 font-bold')}>
      <dt className={cn('min-w-0 wrap-break-word', !total && 'text-muted-foreground')}>{label}</dt>
      <dd className={cn('min-w-0 text-right tabular-nums', !total && 'font-medium')}>{children}</dd>
    </div>
  );
}

/** The stay as it is filled in so far, with the price CasaZen works out. On a phone it is one line to open. */
export function NewBookingAside({ draftKept }: { draftKept: boolean }) {
  const { t, i18n } = useTranslation();
  const { control } = useFormContext<NewBookingValues>();
  const values = useWatch({ control }) as NewBookingValues;
  const phone = useMediaQuery(PHONE_QUERY);
  const properties = useProperties({ mode: 'short' });
  const property = (Array.isArray(properties.data) ? properties.data : []).find((candidate) => candidate.id === values.propertyId);
  const link = activeLink(values);
  const payload = toQuotePayload(values);
  const { data } = useHostBookingQuote(payload);
  const quote = payload && !link ? data : undefined;
  const agreed = agreedTotal(values);
  const nights = nightsBetween(values.checkInDate, values.checkOutDate);
  const sameMonth = values.checkInDate.slice(0, 7) === values.checkOutDate.slice(0, 7);
  const from = formatStayDate(values.checkInDate, i18n.language, { day: '2-digit', ...(!sameMonth && { month: 'short' }) });
  const money = (value: number) => formatCurrency(value, quote?.currency ?? data?.currency ?? 'EUR');
  const total = agreed ?? quote?.totalPrice ?? null;

  const guests = [
    t('booking.create.summary.adults', { count: values.adults }),
    ...(values.minors > 0 ? [t('booking.create.summary.minors', { count: values.minors })] : []),
  ].join(', ');

  const price = quote ? (
    <>
      <Row label={t('booking.create.aside.nights', { count: quote.nights, perNight: money(quote.nightlyRate) })}>{money(quote.lodgingTotal)}</Row>
      <Row label={t('booking.form.price.cleaning')}>{money(quote.cleaningFee)}</Row>
      {(quote.childrenSupplement ?? 0) > 0 ? <Row label={t('booking.form.price.childrenSupplement')}>{money(quote.childrenSupplement ?? 0)}</Row> : null}
      {(quote.petSupplement ?? 0) > 0 ? <Row label={t('booking.form.price.petSupplement')}>{money(quote.petSupplement ?? 0)}</Row> : null}
      <Row label={quoteTouristTaxLabel(quote.touristTax, t)}>{quoteTouristTaxText(quote.touristTax, t, money)}</Row>
    </>
  ) : null;

  if (phone) {
    if (!price) return null;
    return (
      <details open className="rounded-lg border bg-card px-3.5 py-3 text-sm" data-testid="booking-aside">
        <summary className="cursor-pointer text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-ring">
          {t('booking.create.aside.title')}{total !== null ? ` · ${money(total)}` : ''}
        </summary>
        <dl className="space-y-2 pt-2.5">{price}</dl>
      </details>
    );
  }

  return (
    <div className="space-y-4" data-testid="booking-aside">
      <InfoCard divided title={t('booking.create.aside.title')}>
        <dl className="space-y-2 text-sm">
          {property ? <Row label={t('booking.create.summary.property')}><PropertyCode code={property.shortCode} /> {property.name}</Row> : null}
          {nights > 0 ? <Row label={t('booking.create.summary.dates')}>{t('booking.create.aside.dates', { from, to: formatStayDate(values.checkOutDate, i18n.language, { day: '2-digit', month: 'short', year: 'numeric' }), count: nights })}</Row> : null}
          <Row label={t('booking.create.summary.guests')}>{guests}</Row>
          {price}
          {total !== null ? <Row total label={t('booking.form.price.total')}>{money(total)}</Row> : null}
        </dl>
        <p className="text-xs text-muted-foreground">
          {link
            ? t('booking.create.summary.paymentValue.portal', { portal: portalName(link.channel, t) })
            : agreed !== null ? t('booking.create.aside.agreed') : t('booking.create.steps.price.purpose')}
        </p>
      </InfoCard>
      {draftKept ? <Alert variant="info" icon={History} className="px-3.5 py-2.5 text-[13px]">{t('booking.create.aside.draft')}</Alert> : null}
    </div>
  );
}
