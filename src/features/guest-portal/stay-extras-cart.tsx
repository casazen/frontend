import { useEffect, useRef } from 'react';
import { Check, Lock, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { StripeIntentPayment } from '@/features/public-booking/components/stripe-intent-payment';
import { stripeLocale } from '@/lib/stripe-appearance';
import { formatExtraPrice, timeLeft, type Language } from './guest-host-extra-model';
import { countLabel, type ExtrasText } from './stay-extras-copy';
import { cartTotal, deadline, type CartLine } from './stay-extras-model';
import type { HostExtraPayment } from './use-host-extra-actions';

export interface CartActions {
  pay: (ids: readonly string[]) => void;
  changeQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
  submitted: (ids: readonly string[]) => void;
  setPaymentError: (message: string) => void;
  payment?: { ids: readonly string[]; session: HostExtraPayment };
  paymentError: string;
  busy: boolean;
  error: string;
}

export interface CartReceipt {
  lines: readonly CartLine[];
  total: number;
  currency: string;
}

export function CartPanel({ say, language, lines, cart, titleId }: {
  say: ExtrasText; language: Language; lines: readonly CartLine[]; cart: CartActions; titleId: string;
}) {
  const ids = lines.map((line) => line.order.id);
  const currency = lines[0]?.order.currency ?? 'EUR';
  const total = formatExtraPrice(language, cartTotal(lines), currency);
  const count = countLabel(say, lines.length);
  const payLabel = say('payCart', { amount: total, count });
  // A form opened for another set of extras would charge the wrong total: it shows only while the cart is the one it was made for.
  const paying = cart.payment && cart.payment.ids.length === ids.length && ids.every((id) => cart.payment!.ids.includes(id));
  return (
    <div className="sx-cart-panel">
      <div className="sx-cart-head">
        <span className="sx-cart-icon" aria-hidden="true"><ShoppingCart /></span>
        <h2 id={titleId}>{say('cartTitle')}</h2>
        {lines.length > 0 && <span className="sx-cart-count">{count}</span>}
      </div>
      {lines.length === 0 ? <p className="sx-cart-empty">{say('cartEmpty')}</p> : (
        <>
          <ul className="sx-cart-lines">
            {lines.map((line) => <CartLineItem key={line.order.id} say={say} language={language} line={line} cart={cart} />)}
          </ul>
          <div className="sx-total"><span>{say('total')}</span><strong>{total}</strong></div>
          {paying ? (
            <StripeIntentPayment mode="payment" {...cart.payment!.session} locale={stripeLocale(language)} returnUrl={returnToCart(language)}
              submitLabel={payLabel} onSubmitted={() => cart.submitted(ids)} onError={cart.setPaymentError} />
          ) : (
            <button type="button" className="sx-pay" disabled={cart.busy} onClick={() => cart.pay(ids)}>{payLabel}</button>
          )}
          {cart.paymentError && paying && <p role="alert" className="sx-error">{cart.paymentError}</p>}
          {cart.error && <p role="alert" className="sx-error">{cart.error}</p>}
          <p className="sx-lock"><Lock aria-hidden="true" />{say('cartSecure')}</p>
        </>
      )}
    </div>
  );
}

function CartLineItem({ say, language, line, cart }: { say: ExtrasText; language: Language; line: CartLine; cart: CartActions }) {
  const { order } = line;
  const name = order.quantity > 1 ? say('times', { name: order.name, n: order.quantity }) : order.name;
  const due = order.paymentDueAt;
  const note = line.approved && due
    ? timeLeft(language, due) ? say('cartApprovedNote', { date: deadline(language, due) }) : say('lapsed')
    : say('cartInstantNote');
  const action = say(line.approved ? 'cancelLine' : 'removeLine');
  return (
    <li className="sx-cart-line" data-testid={`guest-cart-line-${order.id}`}>
      <ServiceCover name={order.name} photo={line.photo} className="sx-cart-thumb" />
      <div className="sx-cart-text">
        <strong>{name}</strong>
        <small data-tone={line.approved ? 'orange' : undefined}>{note}</small>
        {line.byQuantity && (
          <div className="sx-cart-stepper" role="group" aria-label={say('quantityLabel')}>
            <button type="button" aria-label={say('less')} disabled={cart.busy || order.quantity <= 1}
              onClick={() => cart.changeQuantity(order.id, order.quantity - 1)}><Minus aria-hidden="true" /></button>
            <output aria-live="polite">{order.quantity}</output>
            <button type="button" aria-label={say('more')} disabled={cart.busy || order.quantity >= 100}
              onClick={() => cart.changeQuantity(order.id, order.quantity + 1)}><Plus aria-hidden="true" /></button>
          </div>
        )}
      </div>
      <div className="sx-cart-side">
        <strong>{formatExtraPrice(language, order.amount, order.currency)}</strong>
        <button type="button" disabled={cart.busy} aria-label={say('lineLabel', { action, name: order.name })} onClick={() => cart.remove(order.id)}>{action}</button>
      </div>
    </li>
  );
}

export function CartBar({ say, language, lines, onOpen }: { say: ExtrasText; language: Language; lines: readonly CartLine[]; onOpen: () => void }) {
  return (
    <div className="sx-cart-bar" data-testid="guest-cart-bar">
      <span className="sx-cart-bar-icon" aria-hidden="true"><ShoppingCart /><span>{lines.length}</span></span>
      <div>
        <small>{say('cartBar', { count: countLabel(say, lines.length) })}</small>
        <strong>{formatExtraPrice(language, cartTotal(lines), lines[0]?.order.currency ?? 'EUR')}</strong>
      </div>
      <button type="button" onClick={onOpen}>{say('viewAndPay')}</button>
    </div>
  );
}

export function CartSheet({ say, language, open, onClose, lines, cart, receipt }: {
  say: ExtrasText; language: Language; open: boolean; onClose: () => void; lines: readonly CartLine[]; cart: CartActions; receipt?: CartReceipt;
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
  return (
    <dialog ref={dialog} className="sx-sheet sx-cart-sheet" aria-labelledby={receipt ? 'sx-cart-done-title' : 'sx-cart-sheet-title'} onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {open && (
        <section className="sx-sheet-body" data-testid="guest-cart-sheet">
          <span className="sx-grip" aria-hidden="true" />
          <button type="button" className="sx-cart-close" aria-label={say(receipt ? 'close' : 'closeCart')} onClick={onClose}><X aria-hidden="true" /></button>
          {receipt ? <CartDone say={say} language={language} receipt={receipt} onClose={onClose} />
            : <CartPanel say={say} language={language} lines={lines} cart={cart} titleId="sx-cart-sheet-title" />}
        </section>
      )}
    </dialog>
  );
}

function CartDone({ say, language, receipt, onClose }: { say: ExtrasText; language: Language; receipt: CartReceipt; onClose: () => void }) {
  const n = receipt.lines.length;
  return (
    <div className="sx-sheet-stack sx-result">
      <span className="sx-result-icon" data-tone="green"><Check aria-hidden="true" /></span>
      <h1 id="sx-cart-done-title" className="sx-sheet-title">{n === 1 ? say('cartDoneOne') : say('cartDoneMany', { n })}</h1>
      <ul className="sx-cart-receipt">
        {receipt.lines.map(({ order }) => (
          <li key={order.id}>
            <span>{order.quantity > 1 ? say('times', { name: order.name, n: order.quantity }) : order.name}</span>
            <span>{formatExtraPrice(language, order.amount, order.currency)}</span>
          </li>
        ))}
        <li><span>{say('cartPaid')}</span><span>{formatExtraPrice(language, receipt.total, receipt.currency)}</span></li>
      </ul>
      <p className="sx-sheet-text">{say('cartDoneText')}</p>
      <button type="button" className="sx-link" onClick={onClose}>{say('close')}</button>
    </div>
  );
}

function returnToCart(language: string) {
  const url = new URL(window.location.pathname, window.location.origin);
  url.search = new URLSearchParams({ lang: language, page: 'extras', cart: '1' }).toString();
  return url.href;
}
