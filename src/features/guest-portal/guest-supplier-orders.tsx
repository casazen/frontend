import { isAxiosError } from 'axios';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { ServiceCatalog, type CatalogCard } from '@/components/shared/service-catalog/service-catalog';
import { useTranslation } from 'react-i18next';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { GuestSupplierCasePanel } from './guest-supplier-case-panel';
import { useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { withoutPaymentReturn } from '@/features/checkin/lib/tourist-tax-model';
import { GuestSupplierCheckout } from './guest-supplier-checkout';
import { supplierOrderText as checkoutText } from './guest-supplier-order-copy';
import { ShoppingBag } from 'lucide-react';
import { ApiClient } from '@/api/client';
import { PrivateBillingFields } from '@/components/supplier-site/booking/private-billing-fields';
import { EMPTY_BILLING, billingValid, normalizeBilling } from '@/lib/supplier-site/private-billing';
import { getHttpStatus, getProblemCode } from '@/lib/api-errors';
import { romeDateOf, romeWallTimeToUtc } from '@/lib/stay-dates';
import { orderOwner, orderedServices, GUEST_ORDER_REFRESH_MS, orderMoney, orderNeedsUpdates, orderStatus, type GuestSupplierOrder } from './guest-supplier-order-model';
import { supplierOrderText } from './guest-supplier-order-text';

interface Offer {
  id: string;
  serviceName: string;
  supplierName: string;
  category: string;
  summary: string | null;
  photoUrl?: string | null;
  priceCents: number | null;
  commissionBasisPoints: number;
  currency?: string;
}

interface PublishedService extends Pick<Offer, 'id' | 'serviceName' | 'supplierName' | 'summary' | 'currency'> {
  totalCents: number | null;
  category?: string;
  photoUrl?: string | null;
}

interface Catalog { publishedServices?: PublishedService[]; environment: string; offers: Offer[]; orders: GuestSupplierOrder[] }

export function GuestSupplierOrders({ path, language, checkIn, checkOut, extras = [], extraAction }: {
  extras?: CatalogCard[]; extraAction?: (id: string) => ReactNode;
  path: string; language: string; checkIn?: string; checkOut?: string;
}) {
  const { t } = useTranslation(undefined, { lng: language });
  const endpoint = `${path}/supplier-orders`;
  const text = supplierOrderText(language);
  const [submittedOrders, setSubmittedOrders] = useState<Record<string, string>>({});
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const returnId = params.get('supplierOrderReturn');
  useEffect(() => {
    const cleaned = withoutPaymentReturn(params);
    if (cleaned) setParams(cleaned, { replace: true });
  }, [params, setParams]);
  const query = useQuery({
    queryKey: ['guest-supplier-orders', endpoint],
    queryFn: ({ signal }) => ApiClient.get<Catalog>(
      endpoint, undefined, { public: true, signal },
    ),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => state.data?.orders.some(orderNeedsUpdates) ? GUEST_ORDER_REFRESH_MS : false,
  });
  const change = useMutation({
    gcTime: 0,
    mutationFn: (args: { suffix: string; body: object }) =>
      ApiClient.post<GuestSupplierOrder>(`${endpoint}${args.suffix}`, args.body, { public: true }),
    onSuccess: (order, { suffix, body }) => {
      if (suffix === '' && 'offerId' in body && typeof body.offerId === 'string') {
        const offerId = body.offerId;
        setSubmittedOrders(previous => ({ ...previous, [offerId]: order.id }));
      }
      void query.refetch();
    },
  });
  const sandbox = query.data?.environment === 'stripe-sandbox';
  const live = query.data?.environment === 'stripe-live';
  const stripe = sandbox || live;
  const today = romeDateOf(new Date(now).toISOString());
  const earliestDate = checkIn && checkIn.slice(0, 10) > today ? checkIn.slice(0, 10) : today;
  const available = query.data?.offers ?? [];
  const offers = stripe ? available.filter(offer => offer.priceCents === null
    || offer.priceCents + Math.round(offer.priceCents * offer.commissionBasisPoints / 10000) >= 50) : available;
  const orderable = new Set(offers.map(offer => offer.id));
  const published = query.data?.publishedServices?.filter(service => !orderable.has(service.id)) ?? [];
  const items: CatalogCard[] = [...extras, ...[...published, ...offers].map(service => {
    const cents = 'totalCents' in service ? service.totalCents : service.priceCents == null ? null :
      service.priceCents + Math.round(service.priceCents * service.commissionBasisPoints / 10000);
    return { id: service.id, name: service.serviceName, seller: service.supplierName, summary: service.summary,
      category: service.category && getServiceCategoryLabel(service.category, t), photo: service.photoUrl,
      price: cents == null ? null : cents / 100,
      priceLabel: cents != null ? orderMoney(cents, language, service.currency) : 'priceCents' in service ? text.quote : undefined };
  })];
  const orders = orderedServices(query.data?.orders ?? [], 'guest');
  const onlyOrders = !items.length && orders.length > 0;
  return (
    <div className="stay-supplier-orders">
      {query.isPending && <p role="status">{text.loading}</p>}
      {query.isError && !(getHttpStatus(query.error) === 404 && extraAction) && <p role="alert">{getHttpStatus(query.error) === 404 ? text.unavailable : text.failed}</p>}
      {query.data && query.data.environment !== 'catalog' && <p className="stay-note">{stripe ? checkoutText(language)(live ? 'liveMode' : 'sandboxMode') : text.simulation}</p>}
      {!onlyOrders && <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{text.catalog}</h2>
        {orders.length > 0 && !Object.keys(submittedOrders).length && (
          <a className="inline-flex min-h-11 items-center underline" href="#guest-service-orders">{text.orders} ({orders.length})</a>
        )}
      </div>}
      {Object.keys(submittedOrders).length > 0 && <p role="status" className="stay-card stay-content">{text.sent} <a href="#guest-service-orders">{text.orders}</a></p>}
      {!onlyOrders && (items.length > 0 || query.isSuccess || (extraAction && !query.isPending)) && <ServiceCatalog items={items} language={language} empty={text.emptyCatalog} renderAction={id => {
        const offer = offers.find(row => row.id === id);
        const entry = published.find(row => row.id === id);
        if (entry) return <Dialog><DialogTrigger className="min-h-11 font-medium">{t('details', { ns: 'catalog' })}</DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-auto">
            <ServiceCover name={entry.serviceName} category={entry.category} photo={entry.photoUrl} className="max-h-44 rounded-lg" />
            <DialogTitle>{entry.serviceName}</DialogTitle><DialogDescription>{text.seller.replace('{seller}', () => entry.supplierName)}</DialogDescription>
            {entry.summary && <p>{entry.summary}</p>}
            {entry.totalCents != null && <strong>{orderMoney(entry.totalCents, language, entry.currency)}</strong>}
          </DialogContent></Dialog>;
        return offer ? <OfferForm key={submittedOrders[id] ?? id} offer={offer} language={language} endpoint={endpoint} now={now} stripe={stripe} live={live} earliestDate={earliestDate} latestDate={checkOut?.slice(0, 10)}
          busy={change.isPending} submit={body => change.mutate({ suffix: '', body })} /> : extraAction?.(id);
      }} />}
      {orders.length > 0 && <h2 id="guest-service-orders" tabIndex={-1}>{text.orders}</h2>}
      {orders.map((order) => {
        const owner = orderOwner(order);
        return (
          <article aria-label={order.serviceName + " · " + orderStatus(order.state, language, order.stripeLive)} className="stay-card stay-content" key={order.id}>
            <h3>{order.serviceName}</h3>
            {owner && <strong>{checkoutText(language)(owner)}</strong>}
            <p>{text.seller.replace('{seller}', () => order.supplierName)} · {orderStatus(order.state, language, order.stripeLive)}</p>
            <p>{new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })
              .format(new Date(order.requestedFor))}</p>
            {order.completionReport && <p>{checkoutText(language)('reportLabel')} · {order.completionReport}</p>}
            {order.totalCents > 0 && <dl>
              {order.commissionCents > 0 && <>
                <div><dt>{checkoutText(language)('basePrice')}</dt><dd>{orderMoney(order.supplierPriceCents, language, order.currency)}</dd></div>
                <div><dt>{checkoutText(language)('fee')}</dt><dd>{orderMoney(order.commissionCents, language, order.currency)}</dd></div>
              </>}
              <div><dt>{text.total}</dt><dd>{orderMoney(order.totalCents, language, order.currency)}</dd></div>
              {(order.refundStatus === 'processing' || order.refundStatus === 'failed' || order.refundStatus === 'review') &&
                <div><dt>{checkoutText(language)(order.refundStatus === 'processing' ? 'refundProcessing' :
                  order.refundStatus === 'failed' ? 'refundFailed' : 'refundReview')}</dt>
                  <dd>{orderMoney(order.refundRequestedCents ?? 0, language, order.currency)}</dd></div>}
              {order.refundCents > 0 && <div><dt>{text.refund}</dt><dd>{orderMoney(order.refundCents, language, order.currency)}</dd></div>}
            </dl>}
            <GuestSupplierCasePanel endpoint={endpoint} role="guest" language={language} order={order} />
            {(order.stripeSandbox || order.stripeLive) && (['Quoted', 'PaymentActionRequired', 'PaymentFailed', 'PaymentProcessing'].includes(order.state) || returnId === order.id) && (
              <GuestSupplierCheckout key={order.totalCents} endpoint={endpoint} order={order} language={language} returned={returnId === order.id} refresh={() => { void query.refetch(); }}
                update={verified => client.setQueryData<Catalog>(['guest-supplier-orders', endpoint], previous =>
                  previous && { ...previous, orders: previous.orders.map(item => item.id === verified.id ? verified : item) })} />
            )}
            {!stripe && !order.stripeSandbox && !order.stripeLive && order.state === 'Quoted' && <button className="stay-action-primary" disabled={change.isPending} onClick={() => change.mutate({
              suffix: `/${order.id}/authorize`, body: { totalCents: order.totalCents },
            })}>{text.authorize}</button>}
            {order.state === 'Completed' && order.completedAt && now < Date.parse(order.completedAt) + 24 * 3600000 && <form onSubmit={(event) => {
              event.preventDefault();
              const text = new FormData(event.currentTarget).get('complaint');
              change.mutate({ suffix: `/${order.id}/dispute`, body: { text } });
            }}>
              <p>{checkoutText(language)('refundRule')}</p>
              <label>{text.complaint}<textarea className="stay-supplier-input" name="complaint" required maxLength={2000} /></label>
              <button disabled={change.isPending}>{text.dispute}</button>
            </form>}
            {order.complaint && <p>{text.report}: {order.complaint}</p>}
            {order.decision && <p>{text.decision}: {order.decision}</p>}
          </article>
        );
      })}
      {change.isError && <p role="alert">{getProblemCode(isAxiosError(change.error) ? change.error.response?.data : change.error) === 'verify_fiscal_data' ? checkoutText(language)('billingError') : text.actionFailed}</p>}
    </div>
  );
}

function OfferForm({ offer, language, endpoint, now, stripe, live, earliestDate, latestDate, busy, submit }: {
  offer: Offer; language: string; endpoint: string; now: number; stripe: boolean; live: boolean; earliestDate: string; latestDate?: string; busy: boolean; submit: (body: object) => void;
}) {
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const { t } = useTranslation(undefined, { lng: language });
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('');
  const [billing, setBilling] = useState(EMPTY_BILLING);
  const [includeBilling, setIncludeBilling] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const needsBilling = live || (stripe && includeBilling);
  const selectedDay = !!day && day >= earliestDate && (!latestDate || day <= latestDate);
  const availability = useQuery({
    queryKey: ['guest-supplier-slots', endpoint, offer.id, day],
    enabled: stripe && selectedDay,
    queryFn: ({ signal }) => ApiClient.get<{ durationMinutes: number; slots: { startUtc: string; endUtc: string; remainingCapacity: number }[] }>(
      `${endpoint}/${encodeURIComponent(offer.id)}/slots`, { day }, { public: true, signal }),
    retry: false, gcTime: 0, refetchInterval: 30_000,
  });
  const slots = (availability.data?.slots ?? []).filter(item => item.remainingCapacity > 0 && Date.parse(item.startUtc) > now);
  const selected = slots.find(item => item.startUtc === slot);
  const formatTime = new Intl.DateTimeFormat(language, { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
  const [invalidTime, setInvalidTime] = useState(false);
  const text = supplierOrderText(language);
  function order(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const requestedFor = stripe ? selected?.startUtc ?? '' : romeWallTimeToUtc(String(data.get('date')), String(data.get('time')));
    const time = Date.parse(requestedFor);
    if (!requestedFor || (stripe && (!selectedDay || !selected || time <= now || availability.isError))) {
      setInvalidTime(true);
      return;
    }
    if (needsBilling && !billingValid(billing)) {
      setShowErrors(true);
      return;
    }
    submit({ requestId, offerId: offer.id, requestedFor, note: data.get('note'),
      ...(needsBilling && { fullName: String(data.get('fullName')).trim(), email: String(data.get('email')).trim(), billing: normalizeBilling(billing) }),
    });
  }
  const price = offer.priceCents === null ? null : offer.priceCents + Math.round(offer.priceCents * offer.commissionBasisPoints / 10000);
  return (
    <details className="stay-card stay-content">
      <summary className="min-h-11 cursor-pointer py-3 font-medium focus-visible:ring-2">
        <ShoppingBag aria-hidden="true" size={17} className="mr-2 inline" />
        {offer.serviceName} · {price === null ? text.quote : orderMoney(price, language, offer.currency)}
      </summary>
      <form className="stay-content" onSubmit={order} onChange={() => {
        setRequestId(crypto.randomUUID());
        setInvalidTime(false);
      }}>
        <p>{offer.category} · {text.seller.replace('{seller}', () => offer.supplierName)}</p>
        {offer.summary && <p>{offer.summary}</p>}
        <label>{text.date} <input className="stay-supplier-input" type="date" name="date" min={stripe ? earliestDate : undefined} max={stripe ? latestDate : undefined}
          value={day} onChange={event => { setDay(event.target.value); setSlot(''); }} required /></label>
        {stripe ? <>
          <label>{text.time} <select className="stay-supplier-input" value={selected?.startUtc ?? ''} required
            disabled={!slots.length || availability.isError} onChange={event => setSlot(event.target.value)}>
            <option value="">—</option>
            {slots.map(item => <option key={item.startUtc} value={item.startUtc}>
              {formatTime.format(new Date(item.startUtc))}–{formatTime.format(new Date(item.endUtc))} · {checkoutText(language)('places')} {item.remainingCapacity}
            </option>)}
          </select></label>
          {availability.isFetching && <p role="status">{text.loading}</p>}
          {availability.isError && <p role="alert">{text.failed}</p>}
          {selectedDay && availability.isSuccess && !slots.length && <p role="status">{checkoutText(language)('noTime')}</p>}
          {!live && <label><input type="checkbox" checked={includeBilling} onChange={event => setIncludeBilling(event.target.checked)} /> {t('serviceAuthorization.testBilling')}</label>}
          {needsBilling && <>
            <label>{t('supplierSite.booking.details.fullName')} <input className="stay-supplier-input" name="fullName" autoComplete="name" required maxLength={120} pattern=".*\S.*" /></label>
            <label>{t('supplierSite.booking.details.email')} <input type="email" name="email" className="stay-supplier-input" autoComplete="email" maxLength={254} required /></label>
            <div className="space-y-3 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:p-2 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:p-2">
              <PrivateBillingFields language={language} value={billing} onChange={setBilling} showErrors={showErrors} />
            </div>
          </>}
        </> : <label>{text.time} <input className="stay-supplier-input" type="time" name="time" required /></label>}
        {invalidTime && <p role="alert">{stripe ? checkoutText(language)('sandboxTime') : text.invalidTime}</p>}
        <label>{text.note} <textarea className="stay-supplier-input" name="note" maxLength={2000} /></label>
        <button disabled={busy || (stripe && (!selectedDay || !selected || availability.isError))}>{price === null ? text.ask : text.place}</button>
      </form>
    </details>
  );
}
