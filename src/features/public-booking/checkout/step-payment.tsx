import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarClock, CreditCard, Hourglass, Info, Lock, Mail, Receipt, Send, ShieldCheck, User, WifiOff } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { useCreateDirectBooking } from '@/queries/use-public-booking';
import { ConsentCheckbox } from '@/features/public-booking/components/consent-checkbox';
import type { ClientPaymentStatus } from '@/features/public-booking/checkout-outcome';
import type { CheckoutOutcomeLocationState } from '@/features/public-booking/checkout-outcome-page';
import { useBooking } from '@/features/public-booking/booking/booking-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { quoteTotalCents } from '@/features/public-booking/booking/quote-helpers';
import { PaymentPanel } from '@/features/public-booking/checkout/payment-panel';
import { Segmented } from '@/components/ui/segmented';
import {
  buildBookingPayload,
  checkoutExtraLines,
  depositCents,
  resolvePay,
  type CheckoutDraft,
  type PayChoice,
} from '@/features/public-booking/checkout/checkout-model';
import { detailsSchema } from '@/features/public-booking/checkout/details-schema';
import { formatDayMonth, formatPrice } from '@/features/public-site/stay/stay-format';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { bookingAttributionOf } from '@/lib/booking-link';
import { buildCheckoutOutcomePath } from '@/lib/booking-url';
import { hasConsent } from '@/lib/cookie-consent';
import { findPendingCheckout, savePendingCheckout, type PendingCheckout } from '@/lib/pending-checkout';
import { siteLocale } from '@/lib/site-language';
import { formatStayDate } from '@/lib/stay-dates';
import { completeChildrenAges } from '@/lib/tourist-tax';
import type { DirectBookingResponse, PublicOrgDto } from '@/types';
import '@/features/public-booking/checkout/checkout.css';

const DAY_WITH_WEEKDAY = { weekday: 'long', day: 'numeric', month: 'long' } as const;

interface StepPaymentProps {
  org: PublicOrgDto;
  orgSlug: string;
  draft: CheckoutDraft;
  onDraft: (patch: Partial<CheckoutDraft>) => void;
  ages: (number | null)[];
  onBack: () => void;
  onEditDetails: () => void;
  onEditStay: () => void;
  booking: DirectBookingResponse | null;
  onBooked: (booking: DirectBookingResponse) => void;
}

/**
 * Step 3, «Pagamento» (DB-05): the data to check, how to pay (or what happens next for a request), the consent, and one button that says
 * what it does and for how much. Pressing it makes the booking (the hold of the dates starts here) and the Payment Element of Stripe
 * appears under the same summary, in the colors of the site, with its own button; then the guest lands on the outcome page. On-site requests use a SetupIntent when the quote requires a guarantee.
 */
export function StepPayment({ org, orgSlug, draft, onDraft, ages, onBack, onEditDetails, onEditStay, booking, onBooked }: StepPaymentProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const approvalNote = flags.guestExtrasPayAfterApproval ? 'publicCheckout.extras.approvalAfter' : 'publicCheckout.extras.approval';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const model = useBooking();
  const { property, stay, quote, online, currency, hostLabel } = model;
  const createBooking = useCreateDirectBooking();
  const queryClient = useQueryClient();
  const locale = siteLocale(i18n.language);

  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  // A 409 on dates this tab has already booked: the guest's own hold (A3-15), offered back instead of a dead end.
  const [ownPending, setOwnPending] = useState<PendingCheckout | null>(null);

  const ready = quote.status === 'ready' ? quote : null;
  const paymentOptions = ready?.quote.paymentOptions;
  const deferredDate = paymentOptions?.deferredPaymentAvailable === true ? paymentOptions.deferredChargeDate : null;
  const offers = ready?.quote.extraOffers ?? [];
  const selections = (draft.extras ?? []).filter((selection) =>
    offers.some((offer) => offer.id === selection.id && offer.unitPrice === selection.expectedUnitPrice));
  const hasChangedExtras = !!ready && selections.length !== (draft.extras?.length ?? 0);
  const extrasCents = checkoutExtraLines(offers, selections, draft.mode).reduce((sum, line) => sum + line.cents, 0);
  const totalCents = ready ? quoteTotalCents(ready.quote) + extrasCents : 0;
  const total = ready ? formatPrice(totalCents, currency, locale, t) : '';
  const depositPercent = deferredDate ? (paymentOptions?.depositPercent ?? null) : null;
  const request = draft.mode === 'request';
  const requiresCard = request && paymentOptions?.onSiteCardRequired === true;
  const [authorizedStay, setAuthorizedStay] = useState<string | null>(null);
  const authorization = ready && requiresCard
    ? [property.id, stay.checkIn, stay.checkOut, currency, quoteTotalCents(ready.quote)].join('|') : null;
  const authorized = !!authorization && authorization === authorizedStay;
  const pay = resolvePay(draft.mode, draft.pay, { chargeDate: deferredDate, depositPercent });
  const todayCents = pay === 'deposit' && depositPercent !== null ? depositCents(totalCents, depositPercent) : pay === 'deadline' ? 0 : totalCents;
  const today = formatPrice(todayCents, currency, locale, t);
  const balance = formatPrice(totalCents - todayCents, currency, locale, t);
  const detailsOk = detailsSchema.safeParse(draft.details).success;
  const details = draft.details;

  useEffect(() => {
    if (draft.pay && draft.pay !== 'now' && ready && !deferredDate) onDraft({ pay: 'now' });
  }, [draft.pay, ready, deferredDate, onDraft]);

  const outcomePath = (result: DirectBookingResponse) => buildCheckoutOutcomePath(orgSlug, result.bookingId, result.checkoutToken);
  const goToOutcome = (result: DirectBookingResponse, state: CheckoutOutcomeLocationState) =>
    navigate(outcomePath(result), { state: { guestEmail: details.email.trim(), guestFirstName: details.firstName.trim(), ...state } });

  let blocked: string | null = null;
  if (!online) blocked = t('publicCheckout.offline');
  else if (!ready) blocked = quote.status === 'loading' ? t('propertyBooking.price.calculating') : t('publicCheckout.pay.fixStay');
  else if (hasChangedExtras) blocked = t('publicCheckout.extras.changed');
  else if (!detailsOk) blocked = t('publicCheckout.pay.missingDetails');
  else if (!draft.consent) blocked = t('publicCheckout.pay.needConsent');
  else if (requiresCard && !authorized) blocked = t('publicCheckout.pay.needGuarantee');
  const canSubmit = blocked === null && !createBooking.isPending;

  const submit = async () => {
    if (!canSubmit || !ready || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setOwnPending(null);
    try {
      const result = await createBooking.mutateAsync({
        ...buildBookingPayload({
          propertyId: property.id,
          checkIn: stay.checkIn,
          checkOut: stay.checkOut,
          adults: stay.adults,
          children: stay.children,
          pets: stay.pets,
          childrenAges: ready.quote.touristTax.ageRulesApply || ready.quote.childAgesMatter ? completeChildrenAges(ages) : undefined,
          draft: { ...draft, pay, extras: selections },
          marketingConsentVersion: org.marketingConsentVersion,
          softOptInNoticeVersion: org.softOptInNoticeVersion,
          attribution: bookingAttributionOf(searchParams, document.referrer, window.location.origin, hasConsent('statistics')),
        }),
        ...(requiresCard ? {
          onSiteGuaranteeAmount: quoteTotalCents(ready.quote) / 100,
          onSiteGuaranteeCurrency: currency,
        } : {}),
      });
      savePendingCheckout({
        bookingId: result.bookingId,
        token: result.checkoutToken,
        orgSlug,
        propertyId: property.id,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
      });
      if (result.paymentOption === 'OnSite' && !result.setupIntentClientSecret) {
        goToOutcome(result, {});
        return;
      }
      onBooked(result);
    } catch (failure) {
      setError(getProblemMessage(failure, t) ?? t('publicBooking.checkoutError'));
      if (isAxiosError(failure) && getProblemCode(failure.response?.data) === 'onsite_guarantee_required') {
        setAuthorizedStay(null);
        await queryClient.invalidateQueries({ queryKey: ['public-booking-quote'] });
      }
      if (isAxiosError(failure) && getProblemCode(failure.response?.data) === 'guest_host_extra_unavailable') {
        onDraft({ extras: [], consent: false });
        setError(t('publicCheckout.extras.changed'));
        await queryClient.invalidateQueries({ queryKey: ['public-booking-quote'] });
      }
      if (isAxiosError(failure) && getProblemCode(failure.response?.data) === 'booking_dates_unavailable') {
        setOwnPending(findPendingCheckout(property.id, stay.checkIn, stay.checkOut));
      }
    } finally {
      inFlight.current = false;
    }
  };

  if (booking) {
    return (
      <PaymentPanel
        booking={booking}
        returnUrl={`${window.location.origin}${outcomePath(booking)}`}
        error={error}
        onError={setError}
        onSubmitted={(status: ClientPaymentStatus) => goToOutcome(booking, { clientStatus: status })}
      />
    );
  }

  const label = request
    ? requiresCard ? t('publicCheckout.pay.ctaGuarantee') : t('publicCheckout.pay.ctaRequest', { host: hostLabel })
    : pay === 'deadline' && deferredDate
      ? t('publicCheckout.pay.ctaLater', { date: formatDayMonth(deferredDate, locale) })
      : pay === 'deposit'
        ? t('publicCheckout.pay.ctaDeposit', { amount: today })
        : t('publicCheckout.pay.ctaNow', { total });
  const after = request
    ? requiresCard ? t('publicCheckout.pay.guaranteeNote') : t('publicCheckout.pay.afterRequest', { host: hostLabel })
    : pay === 'deadline' && deferredDate
      ? t('publicCheckout.pay.afterLater', { date: formatDayMonth(deferredDate, locale), total })
      : pay === 'deposit' && deferredDate
        ? t('publicCheckout.pay.afterDeposit', { date: formatDayMonth(deferredDate, locale), amount: today, balance })
      : t('publicCheckout.pay.afterNow');

  return (
    <div data-testid="checkout-step-payment">
      <section className={`co-review mb-2${detailsOk ? '' : ' is-missing'}`} aria-labelledby="co-review-title" data-testid="checkout-review">
        <span className="co-review__icon" aria-hidden="true">
          {detailsOk ? <User /> : <Info />}
        </span>
        <div className="min-w-0">
          <h2 id="co-review-title" className="mb-0.5 font-[family-name:var(--cz-public-font-body)] text-xs font-bold uppercase tracking-[0.13em] text-[var(--cz-public-muted)]">
            {t('publicCheckout.steps.step2')}
          </h2>
          <p>
            {detailsOk
              ? [`${details.firstName.trim()} ${details.lastName.trim()}`, details.email.trim(), details.phone.trim()].filter(Boolean).join(' · ')
              : t('publicCheckout.pay.missingDetails')}
          </p>
        </div>
        <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={onEditDetails} data-testid="checkout-edit-details">
          {detailsOk ? t('publicCheckout.pay.edit') : t('publicCheckout.pay.addDetails')}
        </button>
      </section>

      {request ? (
        <section className="co-section" aria-labelledby="co-next-title">
          <h2 id="co-next-title">{t('publicCheckout.pay.nextTitle')}</h2>
          <ol className="co-next">
            {requiresCard && (
              <li>
                <span className="co-next__n" aria-hidden="true"><CreditCard /></span>
                <div>
                  <strong>{t('publicCheckout.pay.guaranteeTitle')}</strong>
                  <p>{t('publicCheckout.pay.guaranteeNote')}</p>
                </div>
              </li>
            )}
            <li>
              <span className="co-next__n" aria-hidden="true">
                <Mail />
              </span>
              <div>
                <strong>{t('publicCheckout.pay.nextEmail')}</strong>
                <p>{t('publicCheckout.pay.nextEmailText')}</p>
              </div>
            </li>
            <li>
              <span className="co-next__n" aria-hidden="true">
                <Hourglass />
              </span>
              <div>
                <strong>{t('publicCheckout.pay.nextHost', { host: hostLabel })}</strong>
                <p>{t('publicCheckout.pay.nextHostText')}</p>
              </div>
            </li>
            <li>
              <span className="co-next__n" aria-hidden="true">
                <Lock />
              </span>
              <div>
                <strong>{t('publicCheckout.pay.nextPay')}</strong>
                <p>{t('publicCheckout.pay.nextPayText', { host: hostLabel, total })}</p>
              </div>
            </li>
          </ol>
        </section>
      ) : (
        <section className="co-section" aria-labelledby="co-pay-title">
          <h2 id="co-pay-title">{t('publicCheckout.pay.howTitle')}</h2>
          {ready && depositPercent !== null && deferredDate ? (
            <div data-testid="checkout-pay-deposit">
              <Segmented<PayChoice>
                label={t('publicCheckout.pay.howTitle')}
                value={pay}
                onValueChange={(choice) => onDraft({ pay: choice })}
                className="co-pay-choice"
                options={[
                  { value: 'deposit', label: t('publicCheckout.pay.depositTitle', { percent: depositPercent }), testId: 'checkout-pay-choice-deposit' },
                  { value: 'now', label: t('publicCheckout.pay.allNowTitle'), testId: 'checkout-pay-choice-now' },
                  { value: 'deadline', label: t('publicCheckout.pay.laterTitle'), testId: 'checkout-pay-choice-deadline' },
                ]}
              />
              <dl className="co-pay-split" data-testid="checkout-pay-split">
                <div>
                  <dt>{t('publicCheckout.pay.splitToday')}</dt>
                  <dd className="is-today">{today}</dd>
                </div>
                {todayCents < totalCents ? (
                  <div>
                    <dt>{t('publicCheckout.pay.splitLater', { date: formatStayDate(deferredDate, locale, DAY_WITH_WEEKDAY) })}</dt>
                    <dd>{balance}</dd>
                  </div>
                ) : null}
              </dl>
              {paymentOptions?.freeCancellationUntil ? (
                <p className="co-pay-policy">
                  {t('publicCheckout.pay.depositPolicy', { date: formatStayDate(paymentOptions.freeCancellationUntil, locale, DAY_WITH_WEEKDAY) })}
                </p>
              ) : null}
            </div>
          ) : (
            <ChoiceGroup legend={t('publicCheckout.pay.howTitle')} minCardWidth={14}>
              <ChoiceCard
                name="checkout-pay"
                value="now"
                checked={pay === 'now'}
                onChange={() => onDraft({ pay: 'now' })}
                icon={CreditCard}
                title={t('publicCheckout.pay.nowTitle')}
                description={t('publicCheckout.pay.nowText', { total })}
              />
              <ChoiceCard
                name="checkout-pay"
                value="deadline"
                checked={pay === 'deadline'}
                disabled={!deferredDate}
                onChange={() => onDraft({ pay: 'deadline' })}
                icon={CalendarClock}
                title={t('publicCheckout.pay.laterTitle')}
                description={
                  deferredDate
                    ? t('publicCheckout.pay.laterText', { date: formatDayMonth(deferredDate, locale) })
                    : t('publicCheckout.pay.laterUnavailable')
                }
              />
            </ChoiceGroup>
          )}
        </section>
      )}

      {hasChangedExtras && <div role="alert">
        <p>{t('publicCheckout.extras.changed')}</p>
        <button type="button" onClick={() => onDraft({ extras: selections, consent: false })}>{t('publicCheckout.extras.review')}</button>
      </div>}
      {offers.length > 0 && (
        <fieldset className="co-section space-y-3" disabled={createBooking.isPending}>
          <legend>{t('publicCheckout.extras.title')}</legend>
          {offers.map((offer) => {
            const selected = selections.find((item) => item.id === offer.id);
            const change = (quantity: number) => onDraft({ extras: [
              ...selections.filter((item) => item.id !== offer.id),
              ...(quantity > 0 ? [{ id: offer.id, expectedUnitPrice: offer.unitPrice, quantity }] : []),
            ] });
            return (
              <div key={offer.id}>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={!!selected} onChange={(event) => change(event.target.checked ? 1 : 0)} />
                  <span>{offer.name} · {formatPrice(Math.round(offer.unitPrice * 100), currency, locale, t)}</span>
                </label>
                {offer.description && <p>{offer.description}</p>}
                {(offer.requiresApproval || request) && <p>{t(offer.requiresApproval ? approvalNote : 'publicCheckout.extras.portal')}</p>}
                {selected && offer.byQuantity && <label>{t('publicCheckout.extras.quantity')}
                  <input type="number" min={1} max={100} value={selected.quantity} onChange={(event) => {
                    const quantity = event.target.valueAsNumber;
                    if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 100) change(quantity);
                  }} />
                </label>}
              </div>
            );
          })}
        </fieldset>
      )}
      <section className="co-section" aria-label={t('publicCheckout.pay.consentTitle')}>
        {requiresCard && (
          <div className="mb-3 flex items-start gap-3 rounded-md border p-4">
            <Checkbox
              id="onsite-card-consent"
              required
              checked={authorized}
              disabled={createBooking.isPending}
              onCheckedChange={(checked) => setAuthorizedStay(checked === true ? authorization : null)}
            />
            <Label htmlFor="onsite-card-consent" className="cursor-pointer text-sm leading-relaxed">
              {t('publicCheckout.pay.guaranteeConsent', { host: hostLabel, total })}
            </Label>
          </div>
        )}
        <ConsentCheckbox checked={draft.consent} onCheckedChange={(consent) => onDraft({ consent })} orgSlug={orgSlug} />
      </section>

      {error ? (
        <div className="co-issue mb-5" role="alert" data-testid="checkout-error-box">
          <p className="co-issue__title">
            <AlertTriangle aria-hidden />
            <span data-testid="checkout-error">{error}</span>
          </p>
          <div className="co-issue__actions">
            <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={onEditStay}>
              {t('publicCheckout.pay.otherDates')}
            </button>
            {ownPending ? (
              <Link
                className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                to={buildCheckoutOutcomePath(ownPending.orgSlug, ownPending.bookingId, ownPending.token)}
                data-testid="checkout-resume-own-booking"
              >
                {t('publicBooking.outcome.resumeOwnBookingAction')}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="co-submit">
        <div className="co-submit__row">
          <button type="button" className="public-site-outline co-back" onClick={onBack} data-testid="checkout-back">
            <span>{t('publicCheckout.pay.back')}</span>
          </button>
          <button
            type="button"
            className="public-site-cta co-cta border-0"
            aria-disabled={!canSubmit || undefined}
            aria-describedby="co-pay-after"
            aria-busy={createBooking.isPending || undefined}
            onClick={() => void submit()}
            data-testid="checkout-submit"
          >
            {request && !requiresCard ? <Send aria-hidden /> : <Lock aria-hidden />}
            <span>{createBooking.isPending ? t('publicBooking.preparingPayment') : label}</span>
          </button>
        </div>
        <p className="co-submit__after" id="co-pay-after" role="status">
          {!online ? <WifiOff aria-hidden /> : <Info aria-hidden />}
          <span>{blocked ?? after}</span>
        </p>
      </div>

      <ul className="co-trust" aria-label={t('publicCheckout.pay.trustTitle')}>
        {request && !requiresCard ? (
          <li>
            <ShieldCheck aria-hidden />
            <span>{t('publicCheckout.pay.trustRequest', { host: hostLabel })}</span>
          </li>
        ) : (
          <>
            <li>
              <ShieldCheck aria-hidden />
              <span>{t('publicCheckout.pay.trustStripe')}</span>
            </li>
            <li>
              <Lock aria-hidden />
              <span>{t('publicCheckout.pay.trustCard', { name: org.displayName })}</span>
            </li>
          </>
        )}
        {ready?.quote.touristTax.status === 'Calculated' ? (
          <li>
            <Receipt aria-hidden />
            <span>{t('publicCheckout.pay.trustNoHidden', { total })}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
