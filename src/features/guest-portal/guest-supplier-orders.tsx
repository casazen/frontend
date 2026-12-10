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
import { getHttpStatus } from '@/lib/api-errors';
import { romeDateOf, romeWallTimeToUtc } from '@/lib/stay-dates';
import { GUEST_ORDER_REFRESH_MS, orderMoney, orderNeedsUpdates, orderStatus, type GuestSupplierOrder } from './guest-supplier-order-model';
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
  const today = romeDateOf(new Date(now).toISOString());
  const earliestDate = checkIn && checkIn.slice(0, 10) > today ? checkIn.slice(0, 10) : today;
  const available = query.data?.offers ?? [];
  const offers = sandbox ? available.filter(offer => offer.priceCents === null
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
  return (
    <div className="stay-supplier-orders">
      {query.isPending && <p role="status">{text.loading}</p>}
      {query.isError && !(getHttpStatus(query.error) === 404 && extraAction) && <p role="alert">{getHttpStatus(query.error) === 404 ? text.unavailable : text.failed}</p>}
      {query.data && query.data.environment !== 'catalog' && <p className="stay-note">{sandbox ? checkoutText(language)('sandboxMode') : text.simulation}</p>}
      <h2>{text.catalog}</h2>
      {Object.keys(submittedOrders).length > 0 && <p role="status" className="stay-card stay-content">{text.sent} <a href="#guest-service-orders">{text.orders}</a></p>}
      {(items.length > 0 || query.isSuccess || (extraAction && !query.isPending)) && <ServiceCatalog items={items} language={language} empty={text.emptyCatalog} renderAction={id => {
        const offer = offers.find(row => row.id === id);
        const entry = published.find(row => row.id === id);
        if (entry) return <Dialog><DialogTrigger className="min-h-11 font-medium">{t('details', { ns: 'catalog' })}</DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-auto">
            <ServiceCover name={entry.serviceName} category={entry.category} photo={entry.photoUrl} className="max-h-44 rounded-lg" />
            <DialogTitle>{entry.serviceName}</DialogTitle><DialogDescription>{text.seller.replace('{seller}', () => entry.supplierName)}</DialogDescription>
            {entry.summary && <p>{entry.summary}</p>}
            {entry.totalCents != null && <strong>{orderMoney(entry.totalCents, language, entry.currency)}</strong>}
          </DialogContent></Dialog>;
        return offer ? <OfferForm key={submittedOrders[id] ?? id} offer={offer} language={language} sandbox={sandbox} earliestDate={earliestDate} latestDate={checkOut?.slice(0, 10)}
          busy={change.isPending} submit={body => change.mutate({ suffix: '', body })} /> : extraAction?.(id);
      }} />}
      {(query.data?.orders.length ?? 0) > 0 && <h2 id="guest-service-orders" tabIndex={-1}>{text.orders}</h2>}
      {query.data?.orders.map((order) => (
        <article aria-label={order.serviceName + " · " + orderStatus(order.state, language)} className="stay-card stay-content" key={order.id}>
          <h3>{order.serviceName}</h3>
          <p>{text.seller.replace('{seller}', () => order.supplierName)} · {orderStatus(order.state, language)}</p>
          <p>{new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })
            .format(new Date(order.requestedFor))}</p>
          {order.totalCents > 0 && <dl>
            <div><dt>{text.total}</dt><dd>{orderMoney(order.totalCents, language, order.currency)}</dd></div>
            {(order.refundStatus === 'processing' || order.refundStatus === 'failed' || order.refundStatus === 'review') &&
              <div><dt>{checkoutText(language)(order.refundStatus === 'processing' ? 'refundProcessing' :
                order.refundStatus === 'failed' ? 'refundFailed' : 'refundReview')}</dt>
                <dd>{orderMoney(order.refundRequestedCents ?? 0, language, order.currency)}</dd></div>}
            {order.refundCents > 0 && <div><dt>{text.refund}</dt><dd>{orderMoney(order.refundCents, language, order.currency)}</dd></div>}
          </dl>}
          <GuestSupplierCasePanel endpoint={endpoint} role="guest" language={language} order={order} />
          {order.stripeSandbox && (['Quoted', 'PaymentActionRequired', 'PaymentFailed', 'PaymentProcessing'].includes(order.state) || returnId === order.id) && (
            <GuestSupplierCheckout key={order.totalCents} endpoint={endpoint} order={order} language={language} returned={returnId === order.id} refresh={() => { void query.refetch(); }}
              update={verified => client.setQueryData<Catalog>(['guest-supplier-orders', endpoint], previous =>
                previous && { ...previous, orders: previous.orders.map(item => item.id === verified.id ? verified : item) })} />
          )}
          {!sandbox && !order.stripeSandbox && order.state === 'Quoted' && <button className="stay-action-primary" disabled={change.isPending} onClick={() => change.mutate({
            suffix: `/${order.id}/authorize`, body: { totalCents: order.totalCents },
          })}>{text.authorize}</button>}
          {order.state === 'Completed' && (!order.stripeSandbox || (order.completedAt && now < Date.parse(order.completedAt) + 24 * 3600000)) && <form onSubmit={(event) => {
            event.preventDefault();
            const text = new FormData(event.currentTarget).get('complaint');
            change.mutate({ suffix: `/${order.id}/dispute`, body: { text } });
          }}>
            <label>{text.complaint}<textarea className="stay-supplier-input" name="complaint" required maxLength={2000} /></label>
            <button disabled={change.isPending}>{text.dispute}</button>
          </form>}
          {order.complaint && <p>{text.report}: {order.complaint}</p>}
          {order.decision && <p>{text.decision}: {order.decision}</p>}
        </article>
      ))}
      {change.isError && <p role="alert">{text.actionFailed}</p>}
    </div>
  );
}

function OfferForm({ offer, language, sandbox, earliestDate, latestDate, busy, submit }: {
  offer: Offer; language: string; sandbox: boolean; earliestDate: string; latestDate?: string; busy: boolean; submit: (body: object) => void;
}) {
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [invalidTime, setInvalidTime] = useState(false);
  const text = supplierOrderText(language);
  function order(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const requestedFor = romeWallTimeToUtc(String(data.get('date')), String(data.get('time')));
    const time = Date.parse(requestedFor);
    if (!requestedFor || (sandbox && time <= Date.now())) {
      setInvalidTime(true);
      return;
    }
    submit({ requestId, offerId: offer.id, requestedFor, note: data.get('note') });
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
        <label>{text.date} <input className="stay-supplier-input" type="date" name="date" min={sandbox ? earliestDate : undefined} max={sandbox ? latestDate : undefined} required /></label>
        <label>{text.time} <input className="stay-supplier-input" type="time" name="time" required /></label>
        {invalidTime && <p role="alert">{sandbox ? checkoutText(language)('sandboxTime') : text.invalidTime}</p>}
        <label>{text.note} <textarea className="stay-supplier-input" name="note" maxLength={2000} /></label>
        <button disabled={busy}>{price === null ? text.ask : text.place}</button>
      </form>
    </details>
  );
}
