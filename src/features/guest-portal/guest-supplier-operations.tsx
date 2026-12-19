import { Plus, Store } from 'lucide-react';
import { PortalSetupDialog } from './portal-setup-dialog';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { ServiceCatalog } from '@/components/shared/service-catalog/service-catalog';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useEffect, useRef, useState } from 'react';
import { SupplierOrderFiles } from './guest-supplier-files';
import { GuestSupplierCasePanel } from './guest-supplier-case-panel';
import { MarketplaceBrowser } from './guest-supplier-marketplace';
import { SupplierInviteIdentityFields } from '@/features/supplier/supplier-invite-identity-fields';
import { readSupplierInviteIdentity } from '@/features/supplier/read-supplier-invite-identity';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { getHttpStatus } from '@/lib/api-errors';
import { supplierOrderText } from './guest-supplier-order-copy';
import { orderOwner, orderedServices, orderNeedsUpdates, GUEST_ORDER_REFRESH_MS, orderMoney, orderStatus, type GuestSupplierOrder } from './guest-supplier-order-model';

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

interface TrustedCatalogItem {
  category?: string;
  summary?: string | null;
  photoUrl?: string | null;
  currency?: string;
  priceFromCents?: number | null;
  fixedGuestPrice?: boolean;
  orgId: string;
  id: string;
  name: string;
  supplier: string;
  hostOrigin: boolean;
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
    refetchInterval: ({ state }) => state.data && !state.error && (scope.role === 'supplier' || state.data.orders.some(o => orderNeedsUpdates(o) || o.bankDisputeStatus === 'recovery_pending')) ? GUEST_ORDER_REFRESH_MS : false,
  });
  const lastFocusedOrder = useRef('');
  useEffect(() => {
    if (scope.role === 'admin' || !query.data) return;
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
      void queryClient.invalidateQueries({ queryKey: ['guest-supplier-operations'] });
      void queryClient.invalidateQueries({ queryKey: ['guest-supplier-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['guest-supplier-marketplace-view', endpoint] });
      void queryClient.invalidateQueries({ queryKey: ['guest-supplier-catalog', endpoint] });
    },
  });
  if (query.isPending) return <p role="status">{t('workQueue.loading')}</p>;
  if (query.isError) return getHttpStatus(query.error) === 404 || getHttpStatus(query.error) === 403
    ? null : <p role="alert">{t('workQueue.error')}</p>;
  if (scope.role === 'supplier' && !query.data.orders.length && !query.data.offers.length) return null;

  const orders = orderedServices(query.data.orders, scope.role);
  const active: GuestSupplierOrder[] = [];
  const closed: GuestSupplierOrder[] = [];
  for (const order of orders) {
    if (orderNeedsUpdates(order) || order.bankDisputeStatus || order.decision) active.push(order);
    else closed.push(order);
  }

  return (
    <section className="grid min-w-0 gap-3 border-y py-3">
      <h2 className="font-semibold">{t('workQueue.guestOrders')} <span className="ml-1 tabular-nums text-muted-foreground">{orders.length}</span></h2>
      {scope.role === 'host' && <>
        <ConfigureOffer endpoint={endpoint} offers={query.data.offers}
          busy={change.isPending} save={(id, commissionBasisPoints, enabled) =>
            change.mutate({ suffix: `/offers/${id}`, method: 'put', body: { commissionBasisPoints, enabled } })} />
      </>}
      {scope.role === 'supplier' && query.data.offers.map((offer) => (
        <div className="grid gap-2 rounded border p-3" key={offer.id}>
          <h3 className="font-semibold">{offer.serviceName}</h3>
          {(offer.propertyName || offer.hostName) && <p>{[offer.propertyName, offer.hostName].filter(Boolean).join(' · ')}</p>}
          <span>{t('workQueue.commission', { by: offer.hostOrigin ? 'host' : 'CasaZen', rate: offer.commissionBasisPoints / 100 })} · {t(offer.accepted ? 'workQueue.approved' : 'workQueue.waiting')}</span>
          <Button disabled={change.isPending} onClick={() => change.mutate({
            suffix: `/offers/${offer.id}/consent`,
            body: { accepted: !offer.accepted, commissionBasisPoints: offer.commissionBasisPoints, version: offer.version },
          })}>{t(offer.accepted ? 'workQueue.revoke' : 'workQueue.consent')}</Button>
        </div>
      ))}
      {orders.length === 0 && <p>{t('workQueue.noOrders')}</p>}
      {[active, closed].map((group, index) => {
        if (!group.length) return null;
        const rows = group.map((order) => {
          const owner = orderOwner(order);
          const transition = (action: string, data = {}) => change.mutate({
            suffix: `/${order.id}/transition`, body: { action, ...data },
          });
          const disputable = order.state === 'Disputed';
          const canResolve = disputable && (scope.role === 'admin' ? !order.hostOrigin : scope.role === 'host' && order.hostOrigin) &&
            (!order.bankDisputeStatus || order.bankDisputeStatus === 'closed');
          return (
            <article className="grid min-w-0 gap-1 border-t py-2 text-sm [overflow-wrap:anywhere] first:border-0" key={order.id} id={`guest-order-${order.id}`} tabIndex={-1}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="font-semibold">{order.serviceName} · {order.supplierName}</h3>
                <time dateTime={order.requestedFor}>{new Date(order.requestedFor).toLocaleString(i18n.language, { timeZone: 'Europe/Rome', dateStyle: 'medium', timeStyle: 'short' })}</time>
              </div>
              {owner && <p className="font-medium">{supplierOrderText(i18n.language.split('-')[0])(owner)}</p>}
              <p>{orderStatus(order.state, i18n.language, order.stripeLive)} · {orderMoney(order.totalCents, i18n.language, order.currency)} · {order.stripeLive ? t('serviceAuthorization.live') : order.stripeSandbox ? t('workQueue.sandbox') : t('serviceAuthorization.simulated')}</p>
              {order.documentPlan && <details>
                <summary className="min-h-11 cursor-pointer py-3 font-medium">{t(order.stripeLive ? 'serviceAuthorization.documents' : 'supplier.documentPlan.title')}</summary>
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
                <p className="text-sm">{t(order.stripeLive ? 'serviceAuthorization.documentNote' : 'supplier.documentPlan.note')}</p>
              </details>}
              {order.completionReport && <p>{t('serviceAuthorization.report')} · {order.completionReport}</p>}
              {scope.role === 'supplier' && order.payout?.cardFeeCents != null && <p>{t('serviceAuthorization.cardFee')} · {orderMoney(order.payout.cardFeeCents, i18n.language, order.currency)}</p>}
              {scope.role === 'supplier' && order.payout?.supplierTransferred && order.payout.supplierTransferCents != null && (
                <p>{t('serviceAuthorization.transfer')} · {orderMoney(order.payout.supplierTransferCents, i18n.language, order.currency)}</p>
              )}
              {order.requestNote && <p>{t('workQueue.notes')}: {order.requestNote}</p>}
              {order.complaint && <p>{t('workQueue.complaint')}: {order.complaint}</p>}
              {order.supplierReply && <p>{t('workQueue.reply')}: {order.supplierReply}</p>}
              {order.decision && <p>{t('workQueue.decision')}: {order.decision}{(!order.refundStatus || order.refundStatus === 'not_requested') && <> · {t('workQueue.refund')} {orderMoney(order.refundCents, i18n.language, order.currency)}</>}</p>}
              {order.refundStatus && order.refundStatus !== 'not_requested' &&
                <p role="status">{t('supplier.adjustments.' + order.refundStatus)} · {orderMoney(order.refundRequestedCents ?? order.refundCents, i18n.language, order.currency)}</p>}
              {order.bankDisputeStatus && <p>{t(`supplier.adjustments.bank_${order.bankDisputeStatus}`)}</p>}
              {scope.role === 'supplier' && <>
                {(order.stripeLive || order.stripeSandbox) && ['Accepted', 'Completed', 'Disputed', 'Resolved', 'Released'].includes(order.state) &&
                  <SupplierOrderFiles orderId={order.id} />}
                {order.state === 'PendingQuote' && <ActionForm amountLabel={t('workQueue.price')} button={t('workQueue.offer')} busy={change.isPending}
                  send={(priceCents) => transition('quote', { priceCents })} />}
                <div className="flex flex-wrap gap-2">
                  {['Authorized', 'CardSaved'].includes(order.state) && <Button disabled={change.isPending} onClick={() => transition('accept')}>{t('workQueue.accept')}</Button>}
                  {['PendingQuote', 'Quoted', 'Authorized', 'CardSaved', 'PaymentFailed', 'PaymentActionRequired'].includes(order.state) && <Button variant="outline"
                    disabled={change.isPending} onClick={() => transition('decline')}>{t('workQueue.reject')}</Button>}
                  {order.state === 'Accepted' && <CompletionReport order={order} busy={change.isPending} submit={text => transition('complete', { text })} />}
                </div>
                {disputable && !order.supplierReply && <ActionForm textLabel={t('workQueue.response')} button={t('workQueue.send')}
                  busy={change.isPending} send={(_, text) => transition('reply', { text })} />}
              </>}
              {canResolve && !order.refundStatus && <ActionForm
                amountLabel={t('supplier.adjustments.amount')} textLabel={t('workQueue.reason')}
                button={t('supplier.adjustments.confirm')} maxCents={order.maxRefundCents ?? order.totalCents}
                busy={change.isPending} send={(refundCents, text) => change.mutate({ suffix: `/${order.id}/resolve`, body: { refundCents, text } })} />}
              {canResolve && order.refundStatus === 'failed' && order.decision && <Button disabled={change.isPending}
                onClick={() => change.mutate({ suffix: `/${order.id}/resolve`, body: {
                  refundCents: order.refundRequestedCents, text: order.decision, retry: true,
                } })}>{t('supplier.adjustments.retry')}</Button>}
              <GuestSupplierCasePanel endpoint={endpoint} role={scope.role} language={i18n.language} order={order} />
            </article>
          );
        });
        return index === 0 ? <div key="active">{rows}</div> : (
          <details key="archive" open={group.some(order => window.location.hash === '#guest-order-' + order.id)}>
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{t('workQueue.history', { count: group.length })}</summary>
            {rows}
          </details>
        );
      })}
      {change.isSuccess && change.variables.suffix.endsWith('/resolve') && <p role="status">{t('supplier.adjustments.recorded')}</p>}
      {change.isSuccess && change.variables.method === 'put' && <p role="status">{t('supplier.trusted.serviceSaved')}</p>}
      {change.isError && <p role="alert">{t('workQueue.failed')}</p>}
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
  const { t, i18n } = useTranslation();
  const catalog = useQuery({
    queryKey: ['guest-supplier-catalog', endpoint, 'host'],
    queryFn: ({ signal }) => ApiClient.get<TrustedCatalogItem[]>(`${endpoint}/catalog`, { origin: 'host' }, { signal }),
    retry: false,
    refetchOnWindowFocus: 'always',
  });
  const configured = new Map(offers.filter(offer => offer.hostOrigin).map(offer => [offer.serviceId, offer]));
  const items = (catalog.data ?? []).filter(item => item.hostOrigin && item.fixedGuestPrice && (item.priceFromCents ?? 0) > 0);
  return <>
    {catalog.isPending && <p role="status">{t('supplier.trusted.directoryLoading')}</p>}
    {catalog.isError && <p role="alert">{t('supplier.trusted.directoryLoadError')}</p>}
    {catalog.isSuccess && <section className="grid gap-3">
      <h3 className="font-semibold">{t('supplier.trusted.availableServices')}</h3>
      <ServiceCatalog searchLabel={t('supplier.trusted.findServices')} empty={t('supplier.trusted.marketEmpty')}
        items={items.map(item => {
          const enabled = configured.get(item.id)?.enabled ?? false;
          return { id: item.id, name: item.name, seller: item.supplier, summary: item.summary, photo: item.photoUrl,
            category: item.category && getServiceCategoryLabel(item.category, t),
            price: item.priceFromCents == null ? null : item.priceFromCents / 100,
            priceLabel: item.priceFromCents == null ? undefined : orderMoney(item.priceFromCents, i18n.language, item.currency),
            status: t(enabled ? 'serviceCatalog.visible' : 'serviceCatalog.hidden'), active: enabled };
        })}
        renderAction={id => {
          const item = items.find(row => row.id === id)!;
          return <TrustedServiceSettings key={configured.get(id)?.version ?? 'new'} item={item} offer={configured.get(id)} busy={busy} save={save} />;
        }} />
    </section>}
    <InviteTrustedSupplier endpoint={endpoint} />
  </>;
}

function TrustedServiceSettings({ item, offer, busy, save }: {
  item: TrustedCatalogItem; offer?: OfferTerms; busy: boolean;
  save: (id: string, commissionBasisPoints: number, enabled: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const [rate, setRate] = useState(String((offer?.commissionBasisPoints ?? 0) / 100));
  const [open, setOpen] = useState(false);
  const rateBps = Math.round(Number(rate) * 100);
  return <div className="flex flex-wrap items-center justify-between gap-2">
    {offer && <small>{t('supplier.trusted.hostRate')} · {offer.commissionBasisPoints / 100}%</small>}
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (value) setRate(String((offer?.commissionBasisPoints ?? 0) / 100)); }}>
      <DialogTrigger asChild><Button variant="ghost">{t(offer?.enabled ? 'serviceCatalog.manage' : 'serviceCatalog.configure')}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-auto"><ServiceCover photo={item.photoUrl} name={item.name} category={item.category} className="max-h-40 rounded-lg" /><DialogTitle>{item.name}</DialogTitle><DialogDescription>{item.supplier}</DialogDescription>
        <form className="grid gap-3" onSubmit={event => {
          event.preventDefault();
          save(item.id, rateBps, new FormData(event.currentTarget).has('enabled'));
          setOpen(false);
        }}>
          <label>{t('supplier.trusted.hostRate')}<Input type="number" min={0} max={50} step={0.01} required value={rate} onChange={e => setRate(e.target.value)} /></label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={offer?.enabled ?? true} />{t('supplier.trusted.showService')}</label>
          {item.fixedGuestPrice && item.priceFromCents != null && <p>{t('serviceCatalog.guestPrice')} · {orderMoney(item.priceFromCents + Math.round(item.priceFromCents * rateBps / 10000), i18n.language, item.currency)}</p>}
          <Button disabled={busy}>{t('supplier.trusted.save')}</Button>
        </form>
      </DialogContent>
    </Dialog>
  </div>;
}

function InviteTrustedSupplier({ endpoint }: { endpoint: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const invite = useMutation({
    mutationFn: (body: { email: string } & ReturnType<typeof readSupplierInviteIdentity>) =>
      ApiClient.post<void>(`${endpoint}/invite`, body),
    onSuccess: () => setOpen(false),
  });

  return <div className="grid gap-2">
    <Button className="justify-self-start" variant="outline" type="button" onClick={() => {
      invite.reset();
      setEmail('');
      setOpen(true);
    }}><Plus className="size-4" aria-hidden="true" />{t('portalSetupDialog.addSupplier')}</Button>
    {open && <PortalSetupDialog title={t('portalSetupDialog.addSupplier')}
      cover={<span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Store aria-hidden="true" /></span>}
      description={t('supplier.trusted.privateDirectory')}
      steps={[t('portalSetupDialog.contact'), t('supplier.identity.fields')]}
      busy={invite.isPending} error={invite.isError ? t('supplier.trusted.inviteError') : undefined}
      finishLabel={t('supplier.trusted.inviteSend')} onClose={() => setOpen(false)}
      onFinish={form => invite.mutate({ email: email.trim(), ...readSupplierInviteIdentity(form) })}>
      {step => <>
        <div hidden={step !== 0}>
          <label className="grid gap-1">{t('supplier.trusted.inviteEmail')}
            <Input type="email" autoComplete="email" required maxLength={255} value={email}
              placeholder={t('supplier.trusted.inviteEmailPlaceholder')} onChange={event => setEmail(event.target.value)} />
          </label>
        </div>
        <div hidden={step !== 1} className="space-y-4">
          <p className="break-words rounded-lg bg-muted px-3 py-2 text-sm">{t('supplier.trusted.inviteEmail')} · {email}</p>
          <SupplierInviteIdentityFields />
        </div>
      </>}
    </PortalSetupDialog>}
    {invite.isSuccess && <p role="status">{t('portalSetupDialog.inviteRecorded')}</p>}
  </div>;
}

export function MarketplaceSettings() {
  const { t } = useTranslation();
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
      <label>{t('admin.suppliers.marketplace.search')}<Input name="search" required minLength={2} maxLength={100} /></label>
      <Button className="self-end" variant="outline">{t('admin.suppliers.marketplace.submit')}</Button>
    </form>
    {suppliers.isFetching && <p role="status">{t('admin.suppliers.marketplace.searching')}</p>}
    {suppliers.data?.length === 0 && <p>{t('admin.suppliers.marketplace.empty')}</p>}
    {suppliers.isError && <p role="alert">{t('admin.suppliers.marketplace.searchError')}</p>}
    {suppliers.data?.map((supplier) => <div className="flex flex-wrap items-center gap-2" key={supplier.orgId}>
      <span>{supplier.legalName}</span>
      <Button variant="outline" disabled={publish.isPending} onClick={() => publish.mutate({
        orgId: supplier.orgId, enabled: !supplier.enabled,
      })}>{t(supplier.enabled ? 'admin.suppliers.marketplace.unpublish' : 'admin.suppliers.marketplace.publish')}</Button>
    </div>)}
    {publish.isError && <p role="alert">{t('admin.suppliers.marketplace.updateError')}</p>}
  </div>;
}

function CompletionReport({ order, busy, submit }: { order: GuestSupplierOrder; busy: boolean; submit: (text: string) => void }) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState('');
  const [now, setNow] = useState(Date.now);
  const end = Date.parse(order.scheduledEndUtc ?? order.requestedFor);
  useEffect(() => {
    if (!Number.isFinite(end) || end <= now) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.min(end - now, 2_147_483_647));
    return () => window.clearTimeout(timeout);
  }, [end, now]);
  if (!Number.isFinite(end)) return <p role="alert">{t('serviceRequest.actionFailed')}</p>;
  if (end > now) return <p>{t('supplier.requests.evidence.early', {
    when: new Date(end).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' }),
  })}</p>;
  const valid = (text.match(/[\p{L}\p{Nd}]/gu)?.length ?? 0) >= 10;
  return <form className="grid gap-2" onSubmit={event => {
    event.preventDefault();
    if (valid && !busy) submit(text.trim());
  }}>
    <label>{t('serviceAuthorization.report')}<Textarea required disabled={busy} maxLength={2000}
      value={text} onChange={event => setText(event.target.value)} /></label>
    <p className="text-sm">{t('serviceAuthorization.evidence')}</p>
    <Button type="submit" disabled={busy || !valid}>{t('serviceAuthorization.complete')}</Button>
  </form>;
}
