import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarX2, Check, ChevronLeft, Clock, ShieldCheck, Zap } from 'lucide-react';
import { ApiClient } from '@/api/client';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { getProblemCode, getHttpStatus } from '@/lib/api-errors';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { withoutPaymentReturn } from '@/features/checkin/lib/tourist-tax-model';
import { formatExtraPrice, timeLeft, useGuestHostExtras, type Language } from './guest-host-extra-model';
import { supplierOrderText } from './guest-supplier-order-copy';
import type { GuestSupplierOrder } from './guest-supplier-order-model';
import { extrasText, type ExtrasText } from './stay-extras-copy';
import {
  HOUSE_CATEGORY, bookableFirst, categoriesOf, deadline, hostCard, hostOrderView, orderToPay, publishedCard, sortOrders, supplierCard, supplierOrderView, unavailableInStay,
  type ExtraCard, type ExtraOrderView,
} from './stay-extras-model';
import { StayExtraSheet, type Environment } from './stay-extra-sheet';
import { guestSupplierCatalogKey, orderableOffers, useGuestSupplierCatalog, type GuestSupplierCatalog } from './use-guest-supplier-catalog';
import { useHostExtraActions } from './use-host-extra-actions';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import './stay-extras.css';

type Open = { kind: 'offer'; key: string } | { kind: 'order'; key: string; returned?: boolean } | null;

export function StayExtras({ path, language, stay, photo, hostName, backHref, chatHref, supplierServices }: {
  path: string;
  language: Language;
  stay: { propertyName: string; checkIn: string; checkOut: string; address?: string | null; city?: string };
  photo?: string;
  hostName: string;
  backHref: string;
  chatHref: string;
  supplierServices: boolean;
}) {
  const say = extrasText(language);
  const { t } = useTranslation(undefined, { lng: language });
  const { flags } = useFeatureFlags();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [chosen, setOpen] = useState<Open | undefined>(undefined);
  const [category, setCategory] = useState<string>();
  const endpoint = `${path}/supplier-orders`;
  const hostQuery = useGuestHostExtras(path, language, true, true);
  const supplierQuery = useGuestSupplierCatalog(endpoint, supplierServices);
  const host = useHostExtraActions(path, language, (order) => setOpen({ kind: 'order', key: `host:${order.id}` }));
  const place = useMutation({
    gcTime: 0,
    mutationFn: (args: { suffix: string; body: object }) => ApiClient.post<GuestSupplierOrder>(`${endpoint}${args.suffix}`, args.body, { public: true }),
    onSuccess: (order, { suffix }) => {
      void supplierQuery.refetch();
      if (suffix === '') setOpen({ kind: 'order', key: `supplier:${order.id}` });
    },
  });

  const catalog = supplierQuery.data;
  const environment = (catalog?.environment ?? 'catalog') as Environment;
  const offers = orderableOffers(catalog);
  const orderable = new Set(offers.map((offer) => offer.id));
  const cards = bookableFirst([
    ...(hostQuery.data?.offers ?? []).map(hostCard),
    ...offers.map((offer) => supplierCard(offer, catalog?.availability?.[offer.id] ?? null)),
    ...(catalog?.publishedServices ?? []).filter((service) => !orderable.has(service.id)).map(publishedCard),
  ]);
  const hostOrders = hostQuery.data?.orders ?? [];
  const supplierOrders = catalog?.orders ?? [];
  const orders = sortOrders([...hostOrders.map((order) => hostOrderView(order, host.isSettling(order.id))), ...supplierOrders.map(supplierOrderView)]);
  const due = orderToPay(orders);
  const categories = categoriesOf(cards);
  const visible = category ? cards.filter((card) => card.category === category) : cards;
  const categoryLabel = (value: string) => value === HOUSE_CATEGORY ? say('house') : getServiceCategoryLabel(value, t);
  const onRequest = cards.some((card) => card.mode === 'request' || card.mode === 'quote');
  const loading = hostQuery.isPending || (supplierServices && supplierQuery.isPending);
  const supplierMissing = supplierQuery.isError && getHttpStatus(supplierQuery.error) === 404;
  const failed = hostQuery.isError || (supplierQuery.isError && !supplierMissing);

  useEffect(() => {
    const cleaned = withoutPaymentReturn(params);
    if (cleaned) setParams(cleaned, { replace: true });
  }, [params, setParams]);
  const open = chosen !== undefined ? chosen : loading ? null : linkedSheet(params, cards, hostOrders.map((item) => item.id), supplierOrders.map((item) => item.id));

  function close() {
    setOpen(null);
    if (['order', 'offer', 'supplierOrderReturn'].some((name) => params.has(name))) {
      const next = new URLSearchParams(params);
      ['order', 'offer', 'supplierOrderReturn'].forEach((name) => next.delete(name));
      setParams(next, { replace: true });
    }
  }

  function payNow(order: ExtraOrderView) {
    setOpen({ kind: 'order', key: order.key });
    if (order.kind === 'host' && host.activePayment?.id !== order.id) host.pay.mutate(order.id);
  }

  const openCard = open?.kind === 'offer' ? cards.find((card) => card.key === open.key) : undefined;
  const openOrder = open?.kind === 'order' ? orders.find((order) => order.key === open.key) : undefined;
  const coverCard = openOrder && cards.find((card) => card.kind === openOrder.kind && card.name === openOrder.name);
  const placeError = place.error && getProblemCode(isAxiosError(place.error) ? place.error.response?.data : place.error) === 'verify_fiscal_data'
    ? supplierOrderText(language)('billingError') : place.isError ? say('actionFailed') : '';
  const sheetError = host.failed ? say('actionFailed') : placeError;
  const amount = (order: ExtraOrderView) => formatExtraPrice(language, order.amount, order.currency);
  const nights = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .formatRange(new Date(`${stay.checkIn.slice(0, 10)}T12:00:00Z`), new Date(`${stay.checkOut.slice(0, 10)}T12:00:00Z`));

  return (
    <main className="sx-page" data-testid="guest-stay-extras">
      <header className="sx-head" data-photo={photo ? true : undefined}>
        {photo && <img src={photo} alt="" referrerPolicy="no-referrer" decoding="async" />}
        <div className="sx-head-inner">
          <Link to={backHref} className="sx-back" aria-label={say('back')}><ChevronLeft aria-hidden="true" /></Link>
          <div>
            <h1>{say('title')}</h1>
            <p>{stay.propertyName} · {nights}</p>
          </div>
        </div>
      </header>

      <div className="sx-body">
        {loading && <p role="status" className="sx-status">{say('loading')}</p>}
        {failed && <p role="alert" className="sx-status">{say('failed')}</p>}

        {due && (
          <section className="sx-alert" aria-labelledby="sx-alert-title" data-testid="guest-extra-pay-banner">
            <div className="sx-alert-head">
              <span className="sx-alert-icon"><Clock aria-hidden="true" /></span>
              <div>
                <h2 id="sx-alert-title">{say(due.action === 'authorize' ? 'alertAuthorize' : 'alertPay', { name: due.name })}</h2>
                <p>{due.action === 'authorize' ? say('alertNoCharge')
                  : due.dueAt ? (timeLeft(language, due.dueAt)
                    ? say('alertHold', { date: deadline(language, due.dueAt), time: timeLeft(language, due.dueAt)! })
                    : say('lapsed'))
                  : say('alertConfirmOnPay')}</p>
              </div>
            </div>
            <button type="button" onClick={() => payNow(due)}>
              {say(due.action === 'authorize' ? 'completeRequest' : 'payConfirm', { amount: amount(due) })}<ArrowRight aria-hidden="true" />
            </button>
          </section>
        )}

        {orders.length > 0 && (
          <section className="sx-yours" aria-labelledby="sx-yours-title">
            <h2 id="sx-yours-title">{say('yourExtras')}</h2>
            <ul>
              {orders.map((order) => (
                <li key={order.key}><OrderCard say={say} language={language} order={order}
                  photo={cards.find((card) => card.kind === order.kind && card.name === order.name)?.photo ?? null}
                  onOpen={() => setOpen({ kind: 'order', key: order.key })} /></li>
              ))}
            </ul>
          </section>
        )}

        <section className="sx-catalog" aria-labelledby="sx-catalog-title">
          <h2 id="sx-catalog-title">{say('addTitle')}</h2>
          {categories.length > 1 && (
            <div className="sx-chips" role="group" aria-label={say('categories')}>
              <button type="button" aria-pressed={!category} onClick={() => setCategory(undefined)}>{say('all', { n: cards.length })}</button>
              {categories.map((value) => (
                <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>{categoryLabel(value)}</button>
              ))}
            </div>
          )}
          {!loading && cards.length === 0 && <p className="sx-empty">{say('empty')}</p>}
          <ul className="sx-offers">
            {visible.map((card) => (
              <li key={card.key}><OfferCard say={say} language={language} card={card} hostName={hostName} categoryLabel={categoryLabel(card.category)}
                onOpen={() => setOpen({ kind: 'offer', key: card.key })} /></li>
            ))}
          </ul>
        </section>

        {onRequest && (
          <section className="sx-how" aria-labelledby="sx-how-title">
            <h2 id="sx-how-title">{say('howTitle')}</h2>
            <ol>
              {(['how1', 'how2', 'how3', 'how4'] as const).map((key, index) => <li key={key}><span aria-hidden="true">{index + 1}</span>{say(key)}</li>)}
            </ol>
          </section>
        )}
      </div>

      <StayExtraSheet say={say} language={language} open={Boolean(openCard || openOrder)} onClose={close}
        card={openCard ?? coverCard} order={openOrder}
        hostOrder={openOrder?.kind === 'host' ? hostOrders.find((item) => item.id === openOrder.id) : undefined}
        supplierOrder={openOrder?.kind === 'supplier' ? supplierOrders.find((item) => item.id === openOrder.id) : undefined}
        returned={open?.kind === 'order' && Boolean(open.returned)} stay={stay} hostName={hostName} chatHref={chatHref} error={sheetError}
        host={{
          reserve: (id, quantity, note) => host.reserve.mutate({ id, quantity, note }), acceptsNote: flags.guestExtraRequestInbox, pay: (id) => host.pay.mutate(id), cancel: (id) => host.cancel.mutate(id),
          submitted: host.submitted, setPaymentError: host.setPaymentError, activePayment: host.activePayment, paymentError: host.paymentError,
          busy: host.reserve.isPending || host.pay.isPending || host.cancel.isPending || host.confirmAuthorization.isPending,
        }}
        supplier={{
          endpoint, environment, busy: place.isPending,
          place: (body) => place.mutate({ suffix: '', body }),
          authorizeSimulation: (order) => place.mutate({ suffix: `/${order.id}/authorize`, body: { totalCents: order.totalCents } }),
          dispute: (order, complaint) => place.mutate({ suffix: `/${order.id}/dispute`, body: { text: complaint } }),
          refresh: () => { void supplierQuery.refetch(); },
          update: (verified) => queryClient.setQueryData<GuestSupplierCatalog>(guestSupplierCatalogKey(endpoint), (previous) =>
            previous && { ...previous, orders: previous.orders.map((item) => item.id === verified.id ? verified : item) }),
        }} />
    </main>
  );
}

/** The sheet a link asks for: a card payment coming back, an order from an email, or an offer chosen on the home page. */
function linkedSheet(params: URLSearchParams, cards: readonly ExtraCard[], hostOrders: readonly string[], supplierOrders: readonly string[]): Open {
  const supplierReturn = params.get('supplierOrderReturn');
  const order = params.get('order');
  const offer = params.get('offer');
  if (supplierReturn && supplierOrders.includes(supplierReturn)) return { kind: 'order', key: `supplier:${supplierReturn}`, returned: true };
  if (order && hostOrders.includes(order)) return { kind: 'order', key: `host:${order}` };
  const card = offer ? cards.find((item) => item.id === offer && item.mode !== 'view') : undefined;
  return card ? { kind: 'offer', key: card.key } : null;
}

function OrderCard({ say, language, order, photo, onOpen }: {
  say: ExtrasText; language: Language; order: ExtraOrderView; photo: string | null; onOpen: () => void;
}) {
  const title = order.quantity > 1 ? say('quantity', { name: order.name, n: order.quantity }) : order.name;
  const when = order.when && new Date(order.when).toLocaleString(language, {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome',
  });
  const amount = formatExtraPrice(language, order.amount, order.currency);
  const detail = [order.seller ?? say('fromHouse'), when, order.stage === 'done' && order.pill !== 'pillWithStay' ? say('paidAmount', { amount }) : amount]
    .filter(Boolean).join(' · ');
  return (
    <article className="sx-order" data-tone={order.tone} data-testid={`guest-extra-order-${order.id}`}>
      <div className="sx-order-head">
        <ServiceCover name={order.name} photo={photo} className="sx-thumb" />
        <div className="sx-order-text">
          <h3><button type="button" onClick={onOpen} aria-label={say('openOrder', { name: title })}>{title}</button></h3>
          <p>{detail}</p>
        </div>
        <span className="sx-pill" data-tone={order.tone}>{order.tone === 'green' && <Check aria-hidden="true" />}{say(order.pill)}</span>
      </div>
      {order.steps ? (
        <ol className="sx-steps" aria-label={say('progress', { state: say(order.steps[order.reached]) })}>
          {order.steps.map((step, index) => (
            <li key={step} data-state={index < order.reached ? 'done' : index === order.reached && order.action ? 'current' : undefined}>
              <span aria-hidden="true" />{say(step)}
            </li>
          ))}
        </ol>
      ) : order.note && <p className="sx-order-note">{say(order.note)}</p>}
    </article>
  );
}

function OfferCard({ say, language, card, hostName, categoryLabel, onOpen }: {
  say: ExtrasText; language: Language; card: ExtraCard; hostName: string; categoryLabel: string; onOpen: () => void;
}) {
  const badge = card.mode === 'instant' ? { tone: 'green', icon: Zap, label: say('instant') }
    : card.mode === 'request' ? { tone: 'blue', icon: Clock, label: say('onRequest') }
    : card.mode === 'quote' ? { tone: 'amber', icon: Clock, label: say('onQuote') } : null;
  const action = card.mode === 'instant' ? 'addAndPay' : card.mode === 'quote' ? 'askQuote' : card.mode === 'view' ? 'details'
    : card.kind === 'supplier' ? 'chooseAndRequest' : 'request';
  const unit = card.byQuantity ? say('perUnit') : card.kind === 'supplier' && card.price !== null ? say('perService') : null;
  const unavailable = unavailableInStay(card);
  const initials = (card.seller ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <article className="sx-offer" data-unavailable={unavailable || undefined} data-testid={`guest-extra-offer-${card.id}`}>
      <div className="sx-offer-photo">
        <ServiceCover name={card.name} category={card.category} photo={card.photo} />
        {badge && <span className="sx-badge" data-tone={badge.tone}><badge.icon aria-hidden="true" />{badge.label}</span>}
      </div>
      <div className="sx-offer-body">
        <div className="sx-offer-head">
          <div>
            <h3>{card.name}</h3>
            <p>{[card.kind === 'host' ? say('fromHouse') : categoryLabel, card.summary].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="sx-offer-price">
            <strong>{card.price === null ? say('onQuote') : formatExtraPrice(language, card.price, card.currency)}</strong>
            {unit && <small>{unit}</small>}
          </div>
        </div>
        {card.kind === 'supplier' && card.seller && (
          <div className="sx-supplier">
            <span aria-hidden="true">{initials}</span>
            <div><strong>{card.seller}</strong><small>{say('chosenBy', { host: hostName })}</small></div>
            <ShieldCheck role="img" aria-label={say('chosenLabel')} />
          </div>
        )}
        {unavailable && <p className="sx-unavailable" role="note"><CalendarX2 aria-hidden="true" />{say('unavailable')}</p>}
        <button type="button" className={card.mode === 'instant' ? 'sx-primary' : 'sx-outline'} onClick={onOpen} disabled={unavailable}
          aria-label={`${say(action)} · ${card.name}`}>{say(action)}</button>
        {card.mode === 'request' && !unavailable && <p className="sx-offer-note">{say(card.kind === 'host' ? 'payAfterHost' : 'payAfterSupplier')}</p>}
      </div>
    </article>
  );
}
