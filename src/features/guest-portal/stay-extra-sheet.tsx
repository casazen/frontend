import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, CalendarX2, Check, Clock, Hourglass, Lock, MessageCircle, Minus, Plus, Send, ShieldAlert, X } from 'lucide-react';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { PrivateBillingFields } from '@/components/supplier-site/booking/private-billing-fields';
import { StripeIntentPayment } from '@/features/public-booking/components/stripe-intent-payment';
import { EMPTY_BILLING, billingValid, normalizeBilling } from '@/lib/supplier-site/private-billing';
import { romeWallTimeToUtc } from '@/lib/stay-dates';
import { stripeLocale } from '@/lib/stripe-appearance';
import { formatExtraPrice, timeLeft, type HostExtraOrder, type Language } from './guest-host-extra-model';
import { GuestSupplierCheckout } from './guest-supplier-checkout';
import { GuestSupplierOrderDetails } from './guest-supplier-orders';
import type { GuestSupplierOrder } from './guest-supplier-order-model';
import type { ExtrasText } from './stay-extras-copy';
import { bookableDays, calendarFile, deadline, unavailableInStay, type ExtraCard, type ExtraOrderView } from './stay-extras-model';
import { useGuestSupplierSlots } from './use-guest-supplier-catalog';
import type { HostExtraPayment } from './use-host-extra-actions';

export type Environment = 'stripe-live' | 'stripe-sandbox' | 'simulation' | 'catalog';

export interface SheetHostActions {
  reserve: (id: string, quantity: number, note?: string) => void;
  acceptsNote: boolean;
  /** An instant extra goes to the cart instead of being paid on its own. */
  cart?: boolean;
  /** A request to the host holds the amount on the card before the host decides. */
  holdsCard?: boolean;
  pay: (id: string) => void;
  cancel: (id: string) => void;
  submitted: (order: HostExtraOrder) => void;
  setPaymentError: (message: string) => void;
  busy: boolean;
  activePayment?: { id: string; session: HostExtraPayment };
  paymentError: string;
}

export interface SheetSupplierActions {
  endpoint: string;
  environment: Environment;
  place: (body: object) => void;
  authorizeSimulation: (order: GuestSupplierOrder) => void;
  dispute: (order: GuestSupplierOrder, complaint: string) => void;
  refresh: () => void;
  update: (order: GuestSupplierOrder) => void;
  busy: boolean;
}

export function StayExtraSheet({ say, language, open, onClose, card, order, hostOrder, supplierOrder, returned, stay, hostName, chatHref,
  host, supplier, error }: {
  say: ExtrasText;
  language: Language;
  open: boolean;
  onClose: () => void;
  card?: ExtraCard;
  order?: ExtraOrderView;
  hostOrder?: HostExtraOrder;
  supplierOrder?: GuestSupplierOrder;
  returned: boolean;
  stay: { propertyName: string; checkIn: string; checkOut: string; address?: string | null; city?: string };
  hostName: string;
  chatHref: string;
  host: SheetHostActions;
  supplier: SheetSupplierActions;
  error: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      if (element.showModal) element.showModal();
      else element.setAttribute('open', '');
    }
    if (!open && element.open) element.close?.();
  }, [open]);

  const name = order?.name ?? card?.name ?? '';
  const photo = card?.photo ?? null;
  return (
    <dialog ref={dialog} className="sx-sheet" aria-labelledby="sx-sheet-title" onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {open && (card || order) && (
        <div className="sx-sheet-frame">
          <div className="sx-sheet-photo">
            <ServiceCover name={name} category={card?.category} photo={photo} />
            <button type="button" className="sx-sheet-close" aria-label={say('close')} onClick={onClose}><X aria-hidden="true" /></button>
          </div>
          <section className="sx-sheet-body">
            <span className="sx-grip" aria-hidden="true" />
            {order ? (
              <OrderStage say={say} language={language} order={order} hostOrder={hostOrder} supplierOrder={supplierOrder} returned={returned}
                stay={stay} chatHref={chatHref} host={host} supplier={supplier} />
            ) : card && (
              card.kind === 'host'
                ? <HostRequest say={say} language={language} card={card} host={host} />
                : <SupplierRequest say={say} language={language} card={card} stay={stay} hostName={hostName} supplier={supplier} />
            )}
            {error && <p role="alert" className="sx-error">{error}</p>}
          </section>
        </div>
      )}
    </dialog>
  );
}

function StepsBar({ say, steps, reached, current }: { say: ExtrasText; steps: readonly Parameters<ExtrasText>[0][]; reached: number; current: boolean }) {
  return (
    <ol className="sx-steps" aria-label={say('progress', { state: say(steps[Math.min(reached, steps.length - 1)]) })}>
      {steps.map((step, index) => (
        <li key={step} data-state={index < reached ? 'done' : index === reached && current ? 'current' : undefined}>
          <span aria-hidden="true" />{say(step)}
        </li>
      ))}
    </ol>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <h1 id="sx-sheet-title" className="sx-sheet-title">{children}</h1>;
}

function price(language: Language, amount: number, currency: string) {
  return formatExtraPrice(language, amount, currency);
}

export const HOST_NOTE_MAX_LENGTH = 300;

function HostRequest({ say, language, card, host }: { say: ExtrasText; language: Language; card: ExtraCard; host: SheetHostActions }) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const total = (card.price ?? 0) * quantity;
  const request = card.mode === 'request';
  const withNote = request && host.acceptsNote;
  return (
    <div className="sx-sheet-stack">
      {request && <StepsBar say={say} steps={['stepRequested', 'stepApproved', 'stepPayment', 'stepConfirmed']} reached={0} current />}
      <div>
        <Heading>{card.name}</Heading>
        <p className="sx-sheet-sub">{say('fromHouse')} · {price(language, card.price ?? 0, card.currency)}{card.byQuantity && ` ${say('perUnit')}`}</p>
      </div>
      {card.summary && <p className="sx-sheet-text">{card.summary}</p>}
      {card.byQuantity && <Stepper say={say} value={quantity} onChange={setQuantity} />}
      {withNote && (
        <label className="sx-field">{say('hostNote')}
          <textarea value={note} maxLength={HOST_NOTE_MAX_LENGTH} rows={2} onChange={(event) => setNote(event.target.value)} />
        </label>
      )}
      <div className="sx-total"><span>{say('total')}</span><strong>{price(language, total, card.currency)}</strong></div>
      <button type="button" className="sx-primary" disabled={host.busy} onClick={() => host.reserve(card.id, quantity, withNote ? note.trim() : undefined)}>
        {say(request ? (host.holdsCard ? 'continueWithCard' : 'sendRequest') : host.cart ? 'addToCart' : 'addAndPay')}
      </button>
      <p className="sx-lock"><Lock aria-hidden="true" />{say(request ? (host.holdsCard ? 'noChargeHoldHost' : 'noChargeNow') : host.cart ? 'cartInstantNote' : 'instantNote')}</p>
    </div>
  );
}

function Stepper({ say, value, onChange }: { say: ExtrasText; value: number; onChange: (value: number) => void }) {
  return (
    <div className="sx-stepper">
      <span id="sx-quantity">{say('quantityLabel')}</span>
      <div role="group" aria-labelledby="sx-quantity">
        <button type="button" aria-label={say('less')} disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus aria-hidden="true" /></button>
        <output aria-live="polite">{value}</output>
        <button type="button" aria-label={say('more')} disabled={value >= 100} onClick={() => onChange(value + 1)}><Plus aria-hidden="true" /></button>
      </div>
    </div>
  );
}

function SupplierRequest({ say, language, card, stay, hostName, supplier }: {
  say: ExtrasText; language: Language; card: ExtraCard; stay: { checkIn: string; checkOut: string }; hostName: string; supplier: SheetSupplierActions;
}) {
  const { t } = useTranslation(undefined, { lng: language });
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [now] = useState(Date.now);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date(now));
  const days = bookableDays(stay.checkIn, stay.checkOut, today).filter((value) => !card.days || card.days.includes(value));
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [billing, setBilling] = useState(EMPTY_BILLING);
  const [includeBilling, setIncludeBilling] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const stripe = supplier.environment === 'stripe-live' || supplier.environment === 'stripe-sandbox';
  const live = supplier.environment === 'stripe-live';
  const needsBilling = live || (stripe && includeBilling);
  const { availability, slots } = useGuestSupplierSlots(supplier.endpoint, card.id, day, stripe && Boolean(day), now);
  const selected = slots.find((item) => item.startUtc === slot);
  const clock = new Intl.DateTimeFormat(language, { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
  const dayLabel = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString(language, { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
  const requestedFor = stripe ? selected?.startUtc ?? '' : day && time ? romeWallTimeToUtc(day, time) : '';
  const ready = Boolean(requestedFor) && Date.parse(requestedFor) > now;
  const quote = card.mode === 'quote';
  const changed = () => setRequestId(crypto.randomUUID());

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    if (needsBilling && !billingValid(billing)) {
      setShowErrors(true);
      return;
    }
    const data = new FormData(event.currentTarget);
    supplier.place({
      requestId, offerId: card.id, requestedFor, note,
      ...(needsBilling && { fullName: String(data.get('fullName')).trim(), email: String(data.get('email')).trim(), billing: normalizeBilling(billing) }),
    });
  }

  if (card.mode === 'view') {
    return (
      <div className="sx-sheet-stack">
        <div><Heading>{card.name}</Heading><p className="sx-sheet-sub">{card.seller}{card.price !== null && ` · ${price(language, card.price, card.currency)}`}</p></div>
        {card.summary && <p className="sx-sheet-text">{card.summary}</p>}
        <p className="sx-sheet-text">{say('chosenBy', { host: hostName })}</p>
      </div>
    );
  }

  if (unavailableInStay(card)) {
    return (
      <div className="sx-sheet-stack">
        <div><Heading>{card.name}</Heading><p className="sx-sheet-sub">{card.seller}</p></div>
        <div className="sx-unavailable" role="alert">
          <CalendarX2 aria-hidden="true" />
          <div><strong>{say('unavailable')}</strong><p>{say('unavailableHint')}</p></div>
        </div>
      </div>
    );
  }

  return (
    <form className="sx-sheet-stack" onSubmit={submit} onChange={changed}>
      <StepsBar say={say} steps={['stepRequested', 'stepCard', 'stepConfirmed', 'stepDone']} reached={0} current />
      <div>
        <Heading>{card.name}</Heading>
        <p className="sx-sheet-sub">{card.seller} · {card.price === null ? say('onQuote') : `${price(language, card.price, card.currency)} ${say('perService')}`}</p>
      </div>
      {card.summary && <p className="sx-sheet-text">{card.summary}</p>}
      <fieldset className="sx-choices">
        <legend>{say('day')}</legend>
        <div className="sx-days">
          {days.map((value) => (
            <button key={value} type="button" aria-pressed={day === value} onClick={() => { setDay(value); setSlot(''); changed(); }}>
              {dayLabel(value)}
            </button>
          ))}
        </div>
      </fieldset>
      {stripe ? (
        <fieldset className="sx-choices">
          <legend>{say('time')}</legend>
          {!day && <p className="sx-hint">{say('chooseDay')}</p>}
          {day && availability.isFetching && !availability.data && <p role="status" className="sx-hint">{say('slotsLoading')}</p>}
          {day && availability.isError && <p role="alert" className="sx-hint">{say('actionFailed')}</p>}
          {day && availability.isSuccess && slots.length === 0 && <p role="status" className="sx-hint">{say('noSlots')}</p>}
          {slots.length > 0 && (
            <div className="sx-slots">
              {slots.map((item) => (
                <button key={item.startUtc} type="button" aria-pressed={slot === item.startUtc} onClick={() => { setSlot(item.startUtc); changed(); }}>
                  {clock.format(new Date(item.startUtc))}
                  <small>{item.remainingCapacity === 1 ? say('placesOne') : say('placesMany', { n: item.remainingCapacity })}</small>
                </button>
              ))}
            </div>
          )}
        </fieldset>
      ) : (
        <label className="sx-field">{say('time')}<input type="time" value={time} required onChange={(event) => setTime(event.target.value)} /></label>
      )}
      <label className="sx-field">{say('note')}<textarea value={note} maxLength={2000} rows={2} onChange={(event) => setNote(event.target.value)} /></label>
      {stripe && !live && (
        <label className="sx-check"><input type="checkbox" checked={includeBilling} onChange={(event) => setIncludeBilling(event.target.checked)} />{t('serviceAuthorization.testBilling')}</label>
      )}
      {needsBilling && (
        <div className="sx-billing">
          <label className="sx-field">{t('supplierSite.booking.details.fullName')}<input name="fullName" autoComplete="name" required maxLength={120} pattern=".*\S.*" /></label>
          <label className="sx-field">{t('supplierSite.booking.details.email')}<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
          <PrivateBillingFields language={language} value={billing} onChange={setBilling} showErrors={showErrors} />
        </div>
      )}
      {!quote && card.price !== null && <div className="sx-total"><span>{say('total')}</span><strong>{price(language, card.price, card.currency)}</strong></div>}
      <button type="submit" className="sx-primary" disabled={supplier.busy || !ready || (stripe && availability.isError)}>
        {say(quote ? 'askQuote' : 'sendRequest')}
      </button>
      <p className="sx-lock"><Lock aria-hidden="true" />{say(quote ? 'waitQuote' : 'noChargeHold')}</p>
    </form>
  );
}

function OrderStage({ say, language, order, hostOrder, supplierOrder, returned, stay, chatHref, host, supplier }: {
  say: ExtrasText; language: Language; order: ExtraOrderView; hostOrder?: HostExtraOrder; supplierOrder?: GuestSupplierOrder; returned: boolean;
  stay: { propertyName: string; address?: string | null; city?: string }; chatHref: string; host: SheetHostActions; supplier: SheetSupplierActions;
}) {
  const [now] = useState(Date.now);
  const amount = price(language, order.amount, order.currency);
  const when = order.when && new Date(order.when).toLocaleString(language, {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome',
  });
  const title = order.quantity > 1 ? say('quantity', { name: order.name, n: order.quantity }) : order.name;
  const summary = [title, when, amount].filter(Boolean).join(' · ');
  const stripeOrder = Boolean(supplierOrder?.stripeSandbox || supplierOrder?.stripeLive);
  const checkout = supplierOrder && stripeOrder && (order.stage === 'pay' || order.stage === 'processing' || returned) && (
    <GuestSupplierCheckout key={supplierOrder.totalCents} endpoint={supplier.endpoint} order={supplierOrder} language={language}
      returned={returned} refresh={supplier.refresh} update={supplier.update} />
  );
  const details = supplierOrder && (
    <div className="sx-details">
      <GuestSupplierOrderDetails endpoint={supplier.endpoint} order={supplierOrder} language={language} now={now} busy={supplier.busy}
        onDispute={(complaint) => supplier.dispute(supplierOrder, complaint)} />
    </div>
  );
  const bar = order.steps && <StepsBar say={say} steps={order.steps} reached={order.reached} current={order.action !== null} />;

  if (order.stage === 'pay' && order.kind === 'host' && hostOrder) {
    const left = order.dueAt ? timeLeft(language, order.dueAt) : null;
    const paying = host.activePayment?.id === order.id;
    const card = order.action === 'authorize';
    const submit = card ? say('sendRequest') : say('payConfirm', { amount });
    return (
      <div className="sx-sheet-stack">
        {bar}
        {order.dueAt && (
          <p className="sx-hold" data-lapsed={!left || undefined}><Clock aria-hidden="true" />
            {left ? say('approvedHold', { date: deadline(language, order.dueAt) }) : say('lapsed')}
          </p>
        )}
        <div><Heading>{say(card ? 'cardTitle' : 'payTitle')}</Heading><p className="sx-sheet-sub">{summary}</p></div>
        {card
          ? <p className="sx-lock"><Lock aria-hidden="true" />{say('cardHost', { amount })}</p>
          : <p className="sx-sheet-text">{say('paySecure')}</p>}
        {paying ? (
          <StripeIntentPayment mode="payment" {...host.activePayment!.session} locale={stripeLocale(language)} returnUrl={returnTo(language, order.id)}
            submitLabel={submit} onSubmitted={() => host.submitted(hostOrder)} onError={host.setPaymentError} />
        ) : (
          <button type="button" className="sx-pay" disabled={host.busy} onClick={() => host.pay(order.id)}>{submit}</button>
        )}
        {host.paymentError && paying && <p role="alert" className="sx-error">{host.paymentError}</p>}
        <button type="button" className="sx-link" disabled={host.busy} onClick={() => host.cancel(order.id)}>{say('cancelRequest')}</button>
      </div>
    );
  }

  if (order.stage === 'pay' && supplierOrder) {
    return (
      <div className="sx-sheet-stack">
        {bar}
        <div><Heading>{say('authorizeTitle')}</Heading><p className="sx-sheet-sub">{summary}</p></div>
        <p className="sx-lock"><Lock aria-hidden="true" />{say('noChargeHold')}</p>
        {checkout}
        {!stripeOrder && supplierOrder.state === 'Quoted' && (
          <button type="button" className="sx-pay" disabled={supplier.busy} onClick={() => supplier.authorizeSimulation(supplierOrder)}>{say('completeRequest')}</button>
        )}
        {details}
      </div>
    );
  }

  if (order.stage === 'sent' || order.stage === 'processing') {
    const text = order.stage === 'processing' ? say('waitPayment')
      : order.kind === 'host' ? say(hostOrder?.cardHeld ? 'sentHostHeld' : 'sentHost')
      : supplierOrder?.state === 'PendingQuote' ? say('sentQuote', { seller: order.seller ?? '' }) : say('sentSupplier', { seller: order.seller ?? '' });
    return (
      <div className="sx-sheet-stack sx-result">
        <span className="sx-result-icon" data-tone="blue">{order.stage === 'processing' ? <Hourglass aria-hidden="true" /> : <Send aria-hidden="true" />}</span>
        <Heading>{say(order.stage === 'processing' ? 'pillProcessing' : 'sentTitle')}</Heading>
        <p className="sx-sheet-text">{text}</p>
        <p className="sx-summary">{summary}</p>
        {checkout}
        {details}
        {order.kind === 'host' && order.stage === 'sent' && (
          <button type="button" className="sx-link" disabled={host.busy} onClick={() => host.cancel(order.id)}>{say('cancelRequest')}</button>
        )}
      </div>
    );
  }

  if (order.stage === 'done') {
    const location = [stay.propertyName, stay.address, stay.city].filter(Boolean).join(', ');
    const withStay = order.pill === 'pillWithStay';
    return (
      <div className="sx-sheet-stack sx-result">
        <span className="sx-result-icon" data-tone="green"><Check aria-hidden="true" /></span>
        <Heading>{say(order.pill === 'pillDone' ? 'completedTitle' : 'doneTitle')}</Heading>
        <div className="sx-summary">
          <strong>{title}</strong>
          {when && <span>{when}</span>}
          <span>{withStay ? say('doneWithStay') : say('paidAmount', { amount })}</span>
        </div>
        <div className="sx-actions">
          {order.when && (
            <a className="sx-secondary" download={`${order.name}.ics`}
              href={`data:text/calendar;charset=utf-8,${encodeURIComponent(calendarFile(order.id, order.name, order.when, order.end, location))}`}>
              <CalendarPlus aria-hidden="true" />{say('addCalendar')}
            </a>
          )}
          <Link className="sx-secondary" to={chatHref}><MessageCircle aria-hidden="true" />{say('writeHost')}</Link>
        </div>
        {details}
      </div>
    );
  }

  return (
    <div className="sx-sheet-stack sx-result">
      <span className="sx-result-icon" data-tone={order.stage === 'dispute' ? 'amber' : 'grey'}>
        {order.stage === 'dispute' ? <ShieldAlert aria-hidden="true" /> : <X aria-hidden="true" />}
      </span>
      <Heading>{say(order.stage === 'dispute' ? 'disputeTitle' : order.pill === 'pillDeclined' ? 'declinedTitle' : 'cancelledTitle')}</Heading>
      <p className="sx-summary">{summary}</p>
      {order.kind === 'host' && <p className="sx-sheet-text">{say('noCharge')}</p>}
      {details}
      <Link className="sx-secondary" to={chatHref}><MessageCircle aria-hidden="true" />{say('writeHost')}</Link>
    </div>
  );
}

function returnTo(language: string, order: string) {
  const url = new URL(window.location.pathname, window.location.origin);
  url.search = new URLSearchParams({ lang: language, page: 'extras', order }).toString();
  return url.href;
}
