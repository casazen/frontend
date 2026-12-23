import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Plus } from 'lucide-react';
import { StaySummary } from './stay-summary';
import { ConsentCheckbox } from '@/features/public-booking/components/consent-checkbox';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { ChildrenAgesFields } from '@/features/tourist-tax/components/children-ages-fields';
import { GuestsPicker } from '@/features/public-site/stay/guests-picker';
import { StaySheet } from '@/features/public-site/stay/stay-sheet';
import { formatStayWithYear, guestsSummary } from '@/features/public-site/stay/stay-format';
import { useBooking } from '@/features/public-booking/booking/booking-context';
import { StayProblem } from '@/features/public-booking/booking/stay-problem';
import { SPECIAL_REQUESTS_MAX, type CheckoutDraft } from '@/features/public-booking/checkout/checkout-model';
import { siteLocale } from '@/lib/site-language';
import '@/features/public-booking/checkout/checkout.css';

const MODES = ['instant', 'request'] as const;

interface StepStayProps {
  demo?: { busy: boolean; consent: boolean; error?: string; onConsent: (value: boolean) => void };
  draft: CheckoutDraft;
  onDraft: (patch: Partial<CheckoutDraft>) => void;
  ages: (number | null)[];
  onNext: () => void;
  titleRef: RefObject<HTMLHeadingElement | null>;
}

export function StepStay({ demo, draft, onDraft, ages, onNext, titleRef }: StepStayProps) {
  const { t, i18n } = useTranslation();
  const model = useBooking();
  const { stay, setStay, calendar, property, petsAllowed, quote, nights, online, hostLabel } = model;
  const locale = siteLocale(i18n.language);

  const taxNeedsAges = quote.status === 'ready' && quote.quote.touristTax.ageRulesApply;
  const priceNeedsAges = quote.status === 'ready' && quote.quote.childAgesMatter === true;
  const askAges = stay.children > 0 && (taxNeedsAges || priceNeedsAges || ages.some((age) => age !== null));
  const agesHint = priceNeedsAges ? t(taxNeedsAges ? 'publicCheckout.stay.agesHintPriceAndTax' : 'publicCheckout.stay.agesHintPrice') : undefined;
  const agesMissing = askAges && ages.some((age) => age === null);

  let waiting: string | null = null;
  if (!online) waiting = t('publicCheckout.offline');
  else if (quote.status === 'none') waiting = t('publicCheckout.stay.chooseDates');
  else if (quote.status === 'loading') waiting = t('propertyBooking.price.calculating');
  else if (quote.status === 'error') waiting = quote.message;
  else if (quote.status === 'problem') waiting = t('publicCheckout.stay.fixStay');
  else if (agesMissing) waiting = t('publicBooking.childrenAgesMissing');
  else if (demo && nights > 14) waiting = t('siteHome.demo.limit');
  else if (demo && !demo.consent) waiting = t('publicCheckout.pay.needConsent');
  const ready = waiting === null && !demo?.busy;

  const dateLabel = stay.checkIn && stay.checkOut
    ? formatStayWithYear(stay.checkIn, stay.checkOut, locale, 'long')
    : t('publicCheckout.stay.chooseDatesLabel');
  const times = [
    property.checkInFrom && t('publicCheckout.stay.arrivalTime', { time: property.checkInFrom.slice(0, 5) }),
    property.checkOutBy && t('publicCheckout.stay.departureTime', { time: property.checkOutBy.slice(0, 5) }),
  ].filter(Boolean).join(' · ');
  const requestCard = quote.status === 'ready' && quote.quote.paymentOptions?.onSiteCardRequired;

  return (
    <div data-testid="checkout-step-stay">
      <header className="co-head">
        <h1 ref={titleRef} tabIndex={-1} className="public-display" data-testid="checkout-title">
          {[property.name, property.city?.trim()].filter(Boolean).join(', ')}
        </h1>
      </header>
      <div className="co__grid co-stay">
        <div className="co-cards">
          <section className="co-section" aria-labelledby="co-dates-title">
            <h2 id="co-dates-title">{t('publicCheckout.stay.datesTitle')}</h2>
            <StaySheet
              section="dates"
              trigger={
                <button type="button" className="co-dates" aria-haspopup="dialog" data-testid="checkout-dates">
                  <span className="co-dates__stay" data-testid="checkout-stay-summary">
                    <strong>{dateLabel}</strong>
                    <span>
                      {guestsSummary(t, stay.adults, stay.children, stay.pets)}
                      {nights > 0 ? ` · ${t('publicCheckout.summary.nights', { count: nights })}` : ''}
                      {property.minNights && property.minNights > 1 ? ` · ${t('propertyBooking.availability.minNights', { count: property.minNights })}` : ''}
                    </span>
                    {times ? <small>{times}</small> : null}
                  </span>
                  <span className="co-dates__edit">{t('publicCheckout.stay.edit')}</span>
                </button>
              }
              value={stay}
              onChange={setStay}
              calendar={calendar}
              title={t('publicCheckout.stay.datesTitle')}
            />
          </section>
          <section className="co-section" aria-labelledby="co-guests-title">
            <h2 id="co-guests-title">{t('publicCheckout.stay.guestsTitle')}</h2>
            <GuestsPicker
              className="co-guests"
              value={{ adults: stay.adults, children: stay.children, pets: stay.pets }}
              onChange={setStay}
              maxGuests={property.maxGuests}
              petsAllowed={petsAllowed}
            />
            {quote.status === 'problem' ? <div role="status"><StayProblem problem={quote} /></div> : null}
            {askAges ? (
              <div className="mt-3">
                <ChildrenAgesFields ages={ages} onChange={(next) => onDraft({ childrenAges: next })} idPrefix="checkout" showMissing hint={agesHint} />
              </div>
            ) : null}
          </section>

          {demo ? (
            <div className="mt-6 rounded-2xl border p-5">
              <strong>{t('siteHome.demo.title')}</strong>
              <p className="my-3">{t('siteHome.demo.hint')}</p>
              <ConsentCheckbox checked={demo.consent} onCheckedChange={demo.onConsent} orgSlug={model.orgSlug} />
              {demo.error && <p role="alert">{demo.error}</p>}
            </div>
          ) : <section className="co-section">
            <fieldset className="co-modes">
              <legend className="public-display">{t('publicCheckout.stay.modeTitle')}</legend>
              {MODES.map((mode) => (
                <label key={mode}>
                  <input
                    type="radio"
                    name="checkout-mode"
                    value={mode}
                    checked={draft.mode === mode}
                    onChange={() => onDraft({ mode })}
                  />
                  <span>
                    <strong>{t(`publicCheckout.stay.${mode}.title`)}</strong>
                    <small>
                      {mode === 'instant'
                        ? t('publicCheckout.stay.instant.text')
                        : t(requestCard ? 'publicCheckout.pay.requestCard' : 'publicCheckout.stay.request.text', { host: hostLabel })}
                    </small>
                  </span>
                </label>
              ))}
            </fieldset>

            <details open={draft.requests !== ''} className="group">
              <summary className="co-message">
                <Plus aria-hidden className="size-4 shrink-0 group-open:rotate-45" />
                {t('publicCheckout.stay.requestsTitle')}
              </summary>
              <Field
                label={t('publicCheckout.stay.requestsLabel')}
                hint={t('publicCheckout.stay.requestsHint', { host: hostLabel })}
                counter={`${draft.requests.length}/${SPECIAL_REQUESTS_MAX}`}
              >
                <Textarea
                  rows={3}
                  maxLength={SPECIAL_REQUESTS_MAX}
                  value={draft.requests}
                  onChange={(event) => onDraft({ requests: event.target.value })}
                  placeholder={t('publicCheckout.stay.requestsPlaceholder')}
                  data-testid="checkout-requests"
                />
              </Field>
            </details>
          </section>}
        </div>

        <StaySummary mode={draft.mode} extras={draft.extras} variant="quote">
          <button
            type="button"
            className="public-site-cta co-cta border-0"
            aria-disabled={!ready || undefined}
            aria-describedby="co-next-reason"
            onClick={() => {
              if (ready) onNext();
            }}
            data-testid="checkout-next"
          >
            <span>{t(demo ? 'siteHome.demo.confirm' : 'publicCheckout.stay.next')}</span>
            <ArrowRight aria-hidden />
          </button>
          <p className="co-submit__after" id="co-next-reason" role="status">
            {waiting ?? t(draft.mode === 'request' ? 'publicCheckout.stay.noCharge' : 'publicCheckout.payNothingYet')}
          </p>
          {quote.status === 'error' && online ? (
            <button type="button" className="co-sum__edit" onClick={quote.retry}>{t('publicBooking.guestBookings.retry')}</button>
          ) : null}
        </StaySummary>
      </div>
    </div>
  );
}
