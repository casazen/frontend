import { useEffect, useId, useRef, useState } from 'react';
import { SupplierOrderFiles } from './guest-supplier-files';
import { GuestSupplierCasePanel } from './guest-supplier-case-panel';
import { ArrowLeft } from 'lucide-react';
import { MarketplaceBrowser, SupplierCard } from './guest-supplier-marketplace';
import { SupplierInviteIdentityFields } from '@/features/supplier/supplier-invite-identity-fields';
import { readSupplierInviteIdentity } from '@/features/supplier/read-supplier-invite-identity';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { getHttpStatus } from '@/lib/api-errors';
import { GUEST_ORDER_REFRESH_MS, orderMoney, orderStatus, type GuestSupplierOrder } from './guest-supplier-order-model';

interface OfferTerms {
  id: string;
  serviceId: string;
  serviceName: string;
  supplierName: string;
  propertyName?: string;
  hostName?: string;
  commissionBasisPoints: number;
  hostOrigin: boolean;
  accepted: boolean;
  enabled: boolean;
  version: number;
}

interface OrderList {
  offers: OfferTerms[];
  orders: GuestSupplierOrder[];
}

interface CatalogItem {
  id: string;
  name: string;
  supplier: string;
  hostOrigin: boolean;
  commissionBasisPoints: number;
}

interface TrustedCatalogItem extends CatalogItem {
  orgId: string;
}

type Scope = { role: 'host'; propertyId: string } | { role: 'supplier' } | { role: 'admin' };

export function GuestSupplierOperations({ scope }: { scope: Scope }) {
  const { t, i18n } = useTranslation();
  const endpoint = scope.role === 'host' ? `/properties/${scope.propertyId}/guest-supplier-orders`
    : scope.role === 'supplier' ? '/supplier/guest-orders' : '/admin/guest-supplier-orders';
  const query = useQuery({
    queryKey: ['guest-supplier-operations', endpoint],
    queryFn: async ({ signal }): Promise<OrderList> => {
      if (scope.role === 'admin') {
        return { offers: [], orders: await ApiClient.get<GuestSupplierOrder[]>(endpoint, undefined, { signal }) };
      }
      return ApiClient.get<OrderList>(endpoint, undefined, { signal });
    },
    retry: false,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => state.data && !state.error && (scope.role === 'supplier' || state.data.orders.some(o => o.refundStatus === 'processing' || o.bankDisputeStatus === 'recovery_pending')) ? GUEST_ORDER_REFRESH_MS : false,
  });
  const lastFocusedOrder = useRef('');
  useEffect(() => {
    if (scope.role !== 'supplier' || !query.data) return;
    const anchor = window.location.hash.slice(1);
    if (!anchor.startsWith('guest-order-') || lastFocusedOrder.current === anchor) return;
    const order = document.getElementById(anchor);
    if (order) {
      lastFocusedOrder.current = anchor;
      order.focus();
    }
  }, [scope.role, query.data]);
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: ({ suffix, body, method }: { suffix: string; body: object; method?: 'put' }) =>
      method === 'put' ? ApiClient.put(`${endpoint}${suffix}`, body) : ApiClient.post(`${endpoint}${suffix}`, body),
    onSuccess: () => {
      void query.refetch();
      void queryClient.invalidateQueries({ queryKey: ['guest-supplier-marketplace-view', endpoint] });
      void queryClient.invalidateQueries({ queryKey: ['guest-supplier-catalog', endpoint] });
    },
  });
  if (query.isPending) return <p role="status">Caricamento ordini ospiti…</p>;
  if (query.isError) return getHttpStatus(query.error) === 404 || getHttpStatus(query.error) === 403
    ? null : <p role="alert">Impossibile caricare gli ordini ospiti.</p>;

  return (
    <section className="grid gap-4 rounded-lg border bg-card p-4">
      <h2 className="font-semibold">Servizi e ordini ospiti</h2>
      <p>Ambiente di test per gli ordini ospiti.</p>
      {scope.role === 'host' && <>
        <ConfigureOffer endpoint={endpoint} offers={query.data.offers}
          busy={change.isPending} save={(id, commissionBasisPoints, enabled) =>
            change.mutate({ suffix: `/offers/${id}`, method: 'put', body: { commissionBasisPoints, enabled } })} />
      </>}
      {scope.role === 'supplier' && query.data.offers.map((offer) => (
        <div className="grid gap-2 rounded border p-3" key={offer.id}>
          <h3 className="font-semibold">{offer.serviceName}</h3>
          {(offer.propertyName || offer.hostName) && <p>{[offer.propertyName, offer.hostName].filter(Boolean).join(' · ')}</p>}
          <span>Commissione {offer.hostOrigin ? 'host' : 'CasaZen'} {offer.commissionBasisPoints / 100}% · {offer.accepted ? 'Accettata' : 'In attesa'}</span>
          <Button disabled={change.isPending} onClick={() => change.mutate({
            suffix: `/offers/${offer.id}/consent`,
            body: { accepted: !offer.accepted, commissionBasisPoints: offer.commissionBasisPoints, version: offer.version },
          })}>{offer.accepted ? 'Revoca consenso' : 'Accetta commissione'}</Button>
        </div>
      ))}
      {query.data.orders.length === 0 && <p>Nessun ordine.</p>}
      {query.data.orders.map((order) => {
        const transition = (action: string, data = {}) => change.mutate({
          suffix: `/${order.id}/transition`, body: { action, ...data },
        });
        const disputable = order.state === 'Disputed';
        const canResolve = disputable && (scope.role === 'admin' ? !order.hostOrigin : scope.role === 'host' && order.hostOrigin) &&
          (!order.bankDisputeStatus || order.bankDisputeStatus === 'closed');
        return (
          <article className="grid gap-2 rounded-lg border p-3" key={order.id} id={`guest-order-${order.id}`} tabIndex={-1}>
            <h3 className="font-semibold">{order.serviceName} · {order.supplierName}</h3>
            <p>{orderStatus(order.state)} · {orderMoney(order.totalCents, undefined, order.currency)} · {order.stripeSandbox ? 'Stripe sandbox' : 'Simulazione'}</p>
            <p>{new Date(order.requestedFor).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}</p>
            {order.documentPlan && <details>
              <summary className="min-h-11 cursor-pointer py-3 font-medium">{t('supplier.documentPlan.title')}</summary>
              <dl className="grid gap-2">
                <div><dt>{t('supplier.documentPlan.sale', { seller: order.supplierName })}</dt>
                  <dd>{orderMoney(order.documentPlan.guestGrossCents, i18n.language, order.currency)}</dd></div>
                {order.documentPlan.guestRefundCents > 0 && <div><dt>{t('supplier.documentPlan.saleRefund')}</dt>
                  <dd>{orderMoney(order.documentPlan.guestRefundCents, i18n.language, order.currency)}</dd></div>}
                {order.documentPlan.commission && <>
                  <div><dt>{t(order.documentPlan.commission.issuerRole === 'host' ? 'supplier.documentPlan.hostFee' : 'supplier.documentPlan.platformFee', { seller: order.supplierName })}</dt>
                    <dd>{orderMoney(order.documentPlan.commission.grossCents, i18n.language, order.currency)}</dd></div>
                  {order.documentPlan.commission.refundedCents > 0 && <div><dt>{t('supplier.documentPlan.feeRefund')}</dt>
                    <dd>{orderMoney(order.documentPlan.commission.refundedCents, i18n.language, order.currency)}</dd></div>}
                </>}
              </dl>
              <p className="text-sm">{t('supplier.documentPlan.note')}</p>
            </details>}
            {order.requestNote && <p>Note: {order.requestNote}</p>}
            {order.complaint && <p>Segnalazione: {order.complaint}</p>}
            {order.supplierReply && <p>Risposta fornitore: {order.supplierReply}</p>}
            {order.decision && <p>Decisione: {order.decision}{(!order.refundStatus || order.refundStatus === 'not_requested') && <> · Rimborso {orderMoney(order.refundCents, undefined, order.currency)}</>}</p>}
            {order.refundStatus && order.refundStatus !== 'not_requested' &&
              <p role="status">{t('supplier.adjustments.' + order.refundStatus)} · {orderMoney(order.refundRequestedCents ?? order.refundCents, undefined, order.currency)}</p>}
            {order.bankDisputeStatus && <p>{t(`supplier.adjustments.bank_${order.bankDisputeStatus}`)}</p>}
            {scope.role === 'supplier' && <>
              {order.stripeSandbox && ['Accepted', 'Completed', 'Disputed', 'Resolved', 'Released'].includes(order.state) &&
                <SupplierOrderFiles orderId={order.id} />}
              {order.state === 'PendingQuote' && <ActionForm amountLabel="Prezzo in euro" button="Invia preventivo" busy={change.isPending}
                send={(priceCents) => transition('quote', { priceCents })} />}
              <div className="flex flex-wrap gap-2">
                {['Authorized', 'CardSaved'].includes(order.state) && <Button disabled={change.isPending} onClick={() => transition('accept')}>Accetta ordine</Button>}
                {['PendingQuote', 'Quoted', 'Authorized', 'CardSaved', 'PaymentFailed', 'PaymentActionRequired'].includes(order.state) && <Button variant="outline"
                  disabled={change.isPending} onClick={() => transition('decline')}>Rifiuta ordine</Button>}
                {order.state === 'Accepted' && <Button disabled={change.isPending} onClick={() => transition('complete')}>Completa servizio</Button>}
              </div>
              {disputable && !order.supplierReply && <ActionForm textLabel="Risposta alla segnalazione" button="Invia risposta"
                busy={change.isPending} send={(_, text) => transition('reply', { text })} />}
            </>}
            {canResolve && !order.refundStatus && <ActionForm
              amountLabel={t('supplier.adjustments.amount')} textLabel="Motivazione della decisione"
              button={t('supplier.adjustments.confirm')} maxCents={order.maxRefundCents ?? order.totalCents}
              busy={change.isPending} send={(refundCents, text) => change.mutate({ suffix: `/${order.id}/resolve`, body: { refundCents, text } })} />}
            {canResolve && order.refundStatus === 'failed' && order.decision && <Button disabled={change.isPending}
              onClick={() => change.mutate({ suffix: `/${order.id}/resolve`, body: {
                refundCents: order.refundRequestedCents, text: order.decision, retry: true,
              } })}>{t('supplier.adjustments.retry')}</Button>}
            <GuestSupplierCasePanel endpoint={endpoint} role={scope.role} language={i18n.language} order={order} />
          </article>
        );
      })}
      {change.isSuccess && change.variables.suffix.endsWith('/resolve') && <p role="status">{t('supplier.adjustments.recorded')}</p>}
      {change.isSuccess && change.variables.method === 'put' && <p role="status">{t('supplier.trusted.serviceSaved')}</p>}
      {change.isError && <p role="alert">Operazione non riuscita. Aggiorna la pagina e riprova.</p>}
    </section>
  );
}

function ActionForm({ amountLabel, textLabel, button, busy, maxCents, send }: {
  amountLabel?: string;
  textLabel?: string;
  button: string;
  busy: boolean;
  maxCents?: number;
  send: (cents: number, text: string) => void;
}) {
  return <form className="grid gap-2" onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send(Math.round(Number(data.get('amount')) * 100), String(data.get('text') ?? '').trim());
  }}>
    {amountLabel && <label>{amountLabel}<Input type="number" name="amount" required
      min={maxCents === undefined ? 0.01 : 0} step={0.01} max={maxCents === undefined ? 100000 : maxCents / 100} /></label>}
    {textLabel && <label>{textLabel}<Textarea name="text" required maxLength={2000} /></label>}
    <Button className="justify-self-start" disabled={busy}>{button}</Button>
  </form>;
}

function ConfigureOffer({ endpoint, offers, busy, save }: {
  endpoint: string; offers: OfferTerms[]; busy: boolean;
  save: (id: string, commissionBasisPoints: number, enabled: boolean) => void;
}) {
  const { t } = useTranslation();
  const [origin, setOrigin] = useState<'host' | 'marketplace'>('host');
  const hostOrigin = origin === 'host';

  return <section className="grid gap-4">
    <div role="group" aria-label={t('supplier.trusted.source')} className="flex flex-wrap gap-2">
      <Button type="button" aria-pressed={hostOrigin} variant={hostOrigin ? 'default' : 'outline'} onClick={() => setOrigin('host')}>{t('supplier.trusted.privateDirectory')}</Button>
      <Button type="button" aria-pressed={!hostOrigin} variant={hostOrigin ? 'outline' : 'default'} onClick={() => setOrigin('marketplace')}>{t('supplier.trusted.marketplace')}</Button>
    </div>
    <p>{hostOrigin ? t('supplier.trusted.hostTerms') : t('supplier.trusted.marketplaceTerms')}</p>
    {!hostOrigin && <MarketplaceBrowser endpoint={endpoint} busy={busy} save={save} />}
    {hostOrigin && <TrustedSupplierBrowser key={endpoint} endpoint={endpoint} offers={offers} busy={busy} save={save} />}
  </section>;
}

function TrustedSupplierBrowser({ endpoint, offers, busy, save }: {
  endpoint: string; offers: OfferTerms[]; busy: boolean;
  save: (id: string, commissionBasisPoints: number, enabled: boolean) => void;
}) {
  const { t } = useTranslation();
  const suppliersId = useId();
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const catalog = useQuery({
    queryKey: ['guest-supplier-catalog', endpoint, 'host'],
    queryFn: ({ signal }) => ApiClient.get<TrustedCatalogItem[]>(`${endpoint}/catalog`, { origin: 'host' }, { signal }),
    retry: false,
    refetchOnWindowFocus: 'always',
  });
  const configured = offers.filter((offer) => offer.hostOrigin);
  const configuredByService = new Map(configured.map((offer) => [offer.serviceId, offer]));
  const normalizedTerm = term.toLocaleLowerCase();
  const groups = new Map<string, TrustedCatalogItem[]>();
  for (const item of catalog.data ?? []) {
    if (!item.hostOrigin || ![item.name, item.supplier].some((value) => value.toLocaleLowerCase().includes(normalizedTerm))) continue;
    const services = groups.get(item.orgId);
    if (services) services.push(item);
    else groups.set(item.orgId, [item]);
  }
  const suppliers = [...groups.values()].sort(([a], [b]) => a.supplier.localeCompare(b.supplier));
  const selected = supplierId ? groups.get(supplierId) : undefined;

  return <>
    <form className="grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
      event.preventDefault();
      setSupplierId(null);
      setTerm(search.trim());
    }}>
      <label>{t('supplier.trusted.findServices')}
        <Input name="search" value={search} onChange={(event) => setSearch(event.target.value)}
          minLength={2} maxLength={100} className="min-h-11" />
      </label>
      <Button className="min-h-11 self-end" variant="outline">{t('supplier.trusted.marketSearch')}</Button>
    </form>
    {selected && <>
      <Button type="button" variant="ghost" className="min-h-11 justify-self-start px-2" onClick={() => {
        setSupplierId(null);
        setSearch('');
        setTerm('');
      }}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('supplier.trusted.marketBack')}
      </Button>
      <h3 className="text-lg font-semibold">{selected[0].supplier}</h3>
      {selected.map((item) => {
        const offer = configuredByService.get(item.id);
        return <ServiceOfferForm key={item.id + ':' + offer?.version}
          item={offer ? { ...item, commissionBasisPoints: offer.commissionBasisPoints } : item} offer={offer} busy={busy} save={save} />;
      })}
    </>}
    {catalog.isPending && <p role="status">{t('supplier.trusted.directoryLoading')}</p>}
    {catalog.isError && <p role="alert">{t('supplier.trusted.directoryLoadError')}</p>}
    {!selected && suppliers.length > 0 && <section aria-labelledby={suppliersId} className="grid gap-3">
      <h3 id={suppliersId} className="font-semibold">{t('supplier.trusted.privateDirectory')}</h3>
      <ul role="list" className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {suppliers.map((services) => {
          const { orgId, supplier: name } = services[0];
          return <SupplierCard key={orgId} supplier={{ orgId, name, logoUrl: null, photoUrl: null, servicesCount: services.length }}
            onOpen={(supplier) => setSupplierId(supplier.orgId)} />;
        })}
      </ul>
    </section>}
    {catalog.isSuccess && suppliers.length === 0 && <p role="status">
      {t(term ? 'supplier.trusted.noMatches' : 'supplier.trusted.marketEmpty')}
    </p>}
    {!selected && <>
      <h3 className="font-semibold">{t('supplier.trusted.configured')}</h3>
      {configured.length === 0 && <p>{t('supplier.trusted.noneConfigured')}</p>}
      {configured.map((offer) => <ServiceOfferForm key={offer.id + ':' + offer.version}
        item={{ id: offer.serviceId, name: offer.serviceName, supplier: offer.supplierName, hostOrigin: true, commissionBasisPoints: offer.commissionBasisPoints }}
        offer={offer} busy={busy} save={save} />)}
      <InviteTrustedSupplier endpoint={endpoint} />
    </>}
  </>;
}

function ServiceOfferForm({ item, offer, busy, save }: {
  item: CatalogItem; offer?: OfferTerms; busy: boolean;
  save: (id: string, commissionBasisPoints: number, enabled: boolean) => void;
}) {
  const { t } = useTranslation();
  return <form className="grid gap-2 rounded border p-3" onSubmit={(event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const rate = item.hostOrigin ? Math.round(Number(fields.get('commission')) * 100) : item.commissionBasisPoints;
    save(item.id, rate, fields.has('enabled'));
  }}>
    <h4 className="font-semibold">{item.name} · {item.supplier}</h4>
    {offer && <p>{offer.accepted ? t('supplier.trusted.accepted') : t('supplier.trusted.pending')}</p>}
    {item.hostOrigin ? <label>{t('supplier.trusted.hostRate')}
      <Input name="commission" type="number" required step={0.01} min={0} max={50} defaultValue={item.commissionBasisPoints / 100} />
    </label> : <p>{t('supplier.trusted.platformRate', { rate: item.commissionBasisPoints / 100 })}</p>}
    <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={offer?.enabled ?? true} /> {t('supplier.trusted.exposed')}</label>
    <Button className="justify-self-start" disabled={busy}>{t('supplier.trusted.save')}</Button>
  </form>;
}

function InviteTrustedSupplier({ endpoint }: { endpoint: string }) {
  const [email, setEmail] = useState('');
  const invite = useMutation({
    mutationFn: (form: HTMLFormElement) => ApiClient.post<void>(`${endpoint}/invite`, { email: email.trim(), ...readSupplierInviteIdentity(form) }),
    onSuccess: (_, form) => { setEmail(''); form.reset(); },
  });

  return <div className="grid gap-2">
    <form className="grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
      event.preventDefault();
      invite.mutate(event.currentTarget);
    }}>
      <label>Email del fornitore di fiducia<Input type="email" required maxLength={255} value={email}
        onChange={(event) => setEmail(event.target.value)} /></label>
      <div className="sm:col-span-2"><SupplierInviteIdentityFields /></div>
      <Button className="justify-self-start" variant="outline" disabled={invite.isPending}>Invita fornitore</Button>
    </form>
    {invite.isSuccess && <p role="status">Richiesta registrata. Dopo la verifica il fornitore riceverà il link per accettare.</p>}
    {invite.isError && <p role="alert">Impossibile creare l’invito.</p>}
  </div>;
}

export function MarketplaceSettings() {
  const endpoint = '/admin/suppliers/marketplace';
  const [term, setTerm] = useState('');
  const suppliers = useQuery({
    queryKey: ['guest-supplier-marketplace', term],
    queryFn: ({ signal }) => ApiClient.get<{ orgId: string; legalName: string; enabled: boolean }[]>(
      endpoint, { search: term }, { signal },
    ),
    enabled: term.length >= 2,
    retry: false,
  });
  const publish = useMutation({
    mutationFn: ({ orgId, enabled }: { orgId: string; enabled: boolean }) =>
      ApiClient.put<void>(`${endpoint}/${orgId}`, { enabled }),
    onSuccess: () => { void suppliers.refetch(); },
  });

  return <div className="grid gap-2">
    <form className="grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
      event.preventDefault();
      setTerm(String(new FormData(event.currentTarget).get('search')).trim());
    }}>
      <label>Fornitori nel marketplace CasaZen<Input name="search" required minLength={2} maxLength={100} /></label>
      <Button className="self-end" variant="outline">Cerca</Button>
    </form>
    {suppliers.isFetching && <p role="status">Ricerca in corso…</p>}
    {suppliers.data?.length === 0 && <p>Nessun fornitore trovato.</p>}
    {suppliers.isError && <p role="alert">Ricerca non riuscita.</p>}
    {suppliers.data?.map((supplier) => <div className="flex flex-wrap items-center gap-2" key={supplier.orgId}>
      <span>{supplier.legalName}</span>
      <Button variant="outline" disabled={publish.isPending} onClick={() => publish.mutate({
        orgId: supplier.orgId, enabled: !supplier.enabled,
      })}>{supplier.enabled ? 'Rimuovi dal marketplace' : 'Pubblica nel marketplace'}</Button>
    </div>)}
    {publish.isError && <p role="alert">Impossibile aggiornare il marketplace.</p>}
  </div>;
}
