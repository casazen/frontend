import { useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { TFunction } from 'i18next';
import type { Property } from '@/types';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatDayPrice } from '@/features/bookings/lib/day-layer';
import { formatStayDate, isStayDate, todayInRome } from '@/lib/stay-dates';
import { useCancellationPolicies } from '@/queries/use-properties';
import { parseAmount, type PropertyWizardValues } from '../property-wizard-model';
import { cancellationPolicyLine } from '../rules/policy-line';
import { simulateStay, simulatedRefund } from '../stay-simulation';
import { CHILD_AGES } from '../stay-supplements-model';

const ruleTargets = {
  base: '#house-price-rules',
  discount: '#property-wizard-stay-discounts-title',
  child: '#property-wizard-child-bands-title',
  pet: '#property-wizard-supplements-title',
};

function refundText(refund: ReturnType<typeof simulatedRefund>, t: TFunction) {
  if (refund.fullRefundHours === 0) return t('priceReview.untilArrival');
  if (refund.fullRefundHours < 24 * 365 * 10) return cancellationPolicyLine(refund, t);
  return refund.partialRefundPercent > 0
    ? t('priceReview.partialOnly', { percent: refund.partialRefundPercent, hours: refund.partialRefundHours })
    : t('propertyWizard.rules.policy.lineNone');
}

interface StayPreviewProps {
  form: UseFormReturn<PropertyWizardValues>;
  currency: string;
  property?: Partial<Property>;
  supplements: boolean;
  discounts: boolean;
}

export function StayPreview({ form, currency, property, supplements, discounts }: StayPreviewProps) {
  const { t, i18n } = useTranslation();
  const values = useWatch({ control: form.control }) as PropertyWizardValues;
  const money = (cents: number) => formatDayPrice(cents, currency, i18n.language);
  const policies = useCancellationPolicies();
  const policy = policies.data?.find((p) => p.id === values.cancellationPolicyId);
  const [expanded, setExpanded] = useState(true);
  const deposit = property?.damageDeposit;
  const [arrival, setArrival] = useState(todayInRome);
  const [nights, setNights] = useState(() => String(Math.max(7, values.minNights)));
  const [age, setAge] = useState('');
  const [pet, setPet] = useState(false);
  const acceptsPets = supplements && (values.petsPolicy === 'Yes' || values.petsPolicy === 'OnRequest');
  const acceptsChildren = supplements && values.childrenPolicy !== 'No' && values.maxGuests > 1;
  const childAge = acceptsChildren && age !== '' ? Number(age) : null;
  const adults = Math.min(2, values.maxGuests - Number(childAge !== null));
  const extra = parseAmount(values.extraGuestFee);
  const quote = simulateStay({
    ...values,
    stayDiscounts: discounts ? values.stayDiscounts : [],
    childBands: supplements ? values.childBands : [],
    petFee: supplements ? values.petFee : '',
  }, { arrival, nights: Number(nights), childAge, pet: acceptsPets && pet });

  const refund = policy ? simulatedRefund(policy, property, Number(nights)) : undefined;
  const policyText = !values.cancellationPolicyId ? t('priceReview.noPolicy')
    : !refund ? t(policies.isLoading ? 'propertyWizard.rules.policy.loading' : 'propertyWizard.rules.policy.loadFailed')
    : refundText(refund, t);

  const row = (label: string, amount: number, detail?: string, target?: string) => (
    <div className="flex items-baseline justify-between gap-2 py-2.5">
      <dt>
        {target ? <a href={target} className="underline decoration-border underline-offset-4 hover:decoration-current">{label}</a> : label}
        {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
      </dt>
      <dd className="shrink-0 font-medium tabular-nums">{money(amount)}</dd>
    </div>
  );

  return (
    <aside id="stay-preview" className="min-w-0 scroll-mt-20 space-y-3 rounded-lg border p-4 text-sm sm:p-5 @3xl:sticky @3xl:top-4" data-testid="stay-preview">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h3 className="text-lg font-semibold">{t('priceReview.stay')}</h3>
          <Button variant="link" className="px-0" type="button" aria-expanded={expanded} data-testid="stay-preview-toggle" onClick={() => setExpanded(!expanded)}>
            {t(expanded ? 'priceReview.showStay' : 'priceReview.editStay')}
          </Button>
        </div>
        <p className="mt-1 text-muted-foreground">{t('priceReview.site')}</p>
      </div>
      {!expanded && (
        <p>
          {[isStayDate(arrival) && formatStayDate(arrival, i18n.language), t('booking.calendar.dayRules.current.nights', { count: Number(nights) }),
            t('priceReview.adults', { count: adults }), childAge !== null && t('priceReview.summaryChild', { age: t('touristTaxRules.childAgeOption', { count: childAge }) }),
            acceptsPets && t(pet ? 'priceReview.pet' : 'priceReview.noPet')].filter(Boolean).join(' · ')}
        </p>
      )}
      <fieldset hidden={!expanded} className="space-y-3" onKeyDown={(event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault(); }}>
        <legend className="sr-only">{t('priceReview.stay')}</legend>
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(4.5rem,1fr)] gap-3">
          <Field label={t('priceReview.arrival')}>
            <Input className="min-w-0" type="date" value={arrival} onChange={(event) => setArrival(event.target.value)} />
          </Field>
          <Field label={t('priceReview.nights')}>
            <Input type="number" min={values.minNights} max={365} value={nights} onChange={(event) => setNights(event.target.value)} />
          </Field>
        </div>
        {acceptsChildren && (
          <Field label={t('priceReview.childAge')}>
            <Select value={age} onChange={(event) => setAge(event.target.value)}>
              <option value="">{t('priceReview.noChild')}</option>
              {CHILD_AGES.map((value) => <option key={value} value={value}>{t('touristTaxRules.childAgeOption', { count: value })}</option>)}
            </Select>
          </Field>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground">{t('priceReview.adults', { count: adults })}</span>
          {acceptsPets && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-primary" checked={pet} onChange={(event) => setPet(event.target.checked)} />{t('priceReview.pet')}</label>}
        </div>
      </fieldset>
      <div aria-live="polite">
        {quote.error ? <p className="text-muted-foreground">{t(quote.error)}</p> : (
          <dl className="divide-y border-y">
            {row(t('priceReview.lodging'), quote.lodging, `${nights} × ${money(quote.base)}`, ruleTargets.base)}
            {quote.weekend > 0 && row(t('priceReview.weekend'), quote.weekend)}
            {quote.discount > 0 && row(t('priceReview.discount', { percent: quote.percent }), -quote.discount, undefined, ruleTargets.discount)}
            {childAge !== null && row(t('priceReview.child'), quote.child, `${nights} × ${money(quote.child / Number(nights))}`, ruleTargets.child)}
            {pet && acceptsPets && row(t('priceReview.petRate'), quote.petAmount, t(`propertyWizard.prices.supplements.pets.unit.${values.petFeeUnit}`), ruleTargets.pet)}
            {row(t('priceReview.cleaning'), quote.cleaning)}
            <div className="flex items-center justify-between gap-2 py-3">
              <dt className="font-medium">{t('priceReview.total')}<span className="block text-xs font-normal text-muted-foreground">{t('priceReview.preTax')}</span></dt>
              <dd className="shrink-0 text-xl font-semibold tabular-nums" data-testid="stay-preview-total">{money(quote.total)}</dd>
            </div>
          </dl>
        )}
      </div>
      <div className="border-l-2 border-success bg-success-soft px-3 py-2.5 text-success-foreground">
        <h4 className="font-medium">{t('priceReview.cancel')}</h4>
        <p className="mt-1">{policyText}</p>
      </div>
      {!!(extra || deposit) && (
        <div>
          <h4 className="font-medium">{t('priceReview.manual')}</h4>
          <dl className="text-muted-foreground">
            {!!extra && row(t('priceReview.extra'), Math.round(extra * 100))}
            {!!deposit && row(t('priceReview.deposit'), Math.round(deposit * 100))}
          </dl>
        </div>
      )}
      <a href="#house-price-rules" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">{t('priceReview.editRules')}</a>
    </aside>
  );
}
