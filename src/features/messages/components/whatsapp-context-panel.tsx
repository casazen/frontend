import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, CalendarPlus, Check, ClipboardList, Link2, MessageSquare, Plus, Search, Unlink2, UserRound, UserRoundPlus, Wrench, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { messageHubApi } from '@/api/message-hub.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { interventionPath, requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { invalidateMessageHubLists, MESSAGE_HUB_QUERY } from '@/queries/use-message-hub';
import type { WhatsAppContextItem } from '@/types';

const prefix = 'messages.whatsApp.context';
const recordIcons = { Guest: UserRound, Lead: UserRoundPlus, Booking: CalendarDays, Supplier: Wrench };
const recordColors = {
  Guest: 'bg-info-soft text-info-foreground', Lead: 'bg-info-soft text-info-foreground',
  Booking: 'bg-primary-soft text-primary-text', Supplier: 'bg-success-soft text-success-foreground',
};

function recordPath(item: WhatsAppContextItem, canReadProperties: boolean): string | null {
  const id = encodeURIComponent(item.id);
  switch (item.kind) {
    case 'Guest': return `/app/short-rent/guests/${id}`;
    case 'Supplier': return canReadProperties ? `/app/short-rent/marketplace/suppliers/${id}` : null;
    case 'Booking': return `/app/short-rent/bookings/${id}`;
    case 'Lead': return null;
  }
}

function RecordAction({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="min-w-0 flex-1">{label}</span>
      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

type Change = { item: WhatsAppContextItem; linked: boolean } | 'save-lead';

export function WhatsAppContextPanel({ threadKey, canWrite, canSaveLead, canReadProperties, canRequestService }: {
  threadKey: string; canWrite: boolean; canSaveLead: boolean; canReadProperties: boolean; canRequestService: boolean;
}) {
  const { t, i18n } = useTranslation();
  const cache = useQueryClient();
  const inputId = useId();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const contextKey = [MESSAGE_HUB_QUERY, 'whatsapp-context', threadKey];
  const context = useQuery({
    queryKey: [...contextKey, ''],
    queryFn: ({ signal }) => messageHubApi.whatsAppContext(threadKey, '', signal),
    refetchInterval: 60_000,
  });
  const lookup = useQuery({
    queryKey: [...contextKey, search],
    queryFn: ({ signal }) => messageHubApi.whatsAppContext(threadKey, search, signal),
    enabled: canWrite && Boolean(search),
  });
  const change = useMutation({
    mutationFn: (action: Change) => action === 'save-lead'
      ? messageHubApi.saveWhatsAppLead(threadKey)
      : messageHubApi.setWhatsAppLink(threadKey, action.item.kind, action.item.id, action.linked),
    onSuccess: async () => {
      invalidateMessageHubLists(cache);
      await cache.invalidateQueries({ queryKey: contextKey });
    },
  });

  const linked = context.data?.linked ?? [];
  const stays = linked.filter(item => item.kind === 'Booking');
  const stay = stays.length === 1 ? stays[0] : undefined;
  const results = search ? lookup : context;
  const candidates = results.data?.candidates ?? [];

  function row(item: WhatsAppContextItem, confirmed: boolean) {
    const Icon = recordIcons[item.kind];
    const path = recordPath(item, canReadProperties);
    const name = item.name || item.bookingCode || t(`${prefix}.kinds.${item.kind}`);
    const action = t(confirmed ? `${prefix}.unlink` : `${prefix}.link`);
    const facts = [item.bookingCode, item.property, item.checkIn && formatStayDate(item.checkIn, i18n.language)].filter(Boolean);
    const hasActions = confirmed && (item.kind === 'Booking' || (item.kind === 'Lead' && canWrite) ||
      (item.kind === 'Supplier' && ((item.lastJobId && canReadProperties) || canRequestService)));
    const pending = change.isPending && change.variables !== 'save-lead' && change.variables.item.kind === item.kind && change.variables.item.id === item.id;
    return (
      <li key={item.kind + item.id} className={cn('min-w-0', confirmed ? 'rounded-xl border bg-card p-2.5 shadow-sm' : 'py-1')}>
        <div className="flex items-start gap-2">
          <span className={cn('mt-1 grid size-8 shrink-0 place-items-center rounded-lg', recordColors[item.kind])}><Icon aria-hidden="true" className="size-4" /></span>
          <div className="min-w-0 flex-1">
            {path ? (
              <Link to={path} aria-label={name} className="group flex min-h-11 flex-col justify-center rounded-md [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="text-xs text-muted-foreground">{t(`${prefix}.kinds.${item.kind}`)}</span>
                <span className="text-sm font-semibold leading-snug group-hover:underline">{name}</span>
              </Link>
            ) : <div className="flex min-h-11 flex-col justify-center"><span className="text-xs text-muted-foreground">{t(`${prefix}.kinds.${item.kind}`)}</span><span className="text-sm font-semibold [overflow-wrap:anywhere]">{name}</span></div>}
            {facts.length > 0 && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{facts.join(' · ')}</p>}
          </div>
          {canWrite && <Button type="button" size="icon" variant={confirmed ? 'ghost' : 'outline'} className="size-11 shrink-0"
            aria-label={`${action} · ${name}`} title={action} loading={pending} disabled={change.isPending && !pending}
            onClick={() => change.mutate({ item, linked: !confirmed })}>
            {confirmed ? <Unlink2 className="size-4 text-muted-foreground" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          </Button>}
        </div>
        {hasActions && <div className="mt-2 border-t pt-1">
          {item.kind === 'Booking' && <RecordAction to={messagesOfBookingPath(item.id)} icon={MessageSquare} label={t(`${prefix}.bookingMessages`)} />}
          {item.kind === 'Supplier' && item.lastJobId && canReadProperties && <RecordAction to={interventionPath(item.lastJobId)} icon={ClipboardList} label={t(`${prefix}.lastJob`)} />}
          {item.kind === 'Supplier' && canRequestService && <RecordAction to={requestInterventionPath(stay?.propertyId ?? undefined, { supplierOrgId: item.id, bookingId: stay?.id })} icon={Plus} label={t(`${prefix}.requestJob`)} />}
          {item.kind === 'Lead' && canWrite && <RecordAction to={`/app/short-rent/bookings/create?whatsAppChat=${encodeURIComponent(threadKey.slice(3))}`} icon={CalendarPlus} label={t(`${prefix}.newBooking`)} />}
        </div>}
      </li>
    );
  }

  const success = change.isSuccess && (change.variables === 'save-lead' ? t(`${prefix}.leadSaved`) :
    t(change.variables.linked ? `${prefix}.added` : `${prefix}.removed`, { name: change.variables.item.name || change.variables.item.bookingCode }));
  function applySearch(value: string) {
    setSearch(value.trim());
    setShowAll(false);
  }

  return (
    <div className="min-w-0 space-y-5 text-sm">
      <section aria-labelledby={inputId + '-linked'} className="space-y-3">
        <h2 id={inputId + '-linked'} className="flex items-center gap-2 font-semibold">
          <Link2 aria-hidden="true" className="size-4 text-primary-text" />{t(`${prefix}.linked`)}
          {linked.length > 0 && <span className="ml-auto text-xs font-medium tabular-nums text-muted-foreground">{linked.length}</span>}
        </h2>
        {context.isPending && <p role="status">{t('messages.thread.loading')}</p>}
        {context.isError && <div role="alert"><p>{t(`${prefix}.loadError`)}</p><Button variant="outline" onClick={() => void context.refetch()}>{t(`${prefix}.retry`)}</Button></div>}
        {context.data && (linked.length ? <ul className="space-y-2">{linked.map(item => row(item, true))}</ul> :
          <p className="rounded-lg border border-dashed p-3 text-muted-foreground">{t(`${prefix}.empty`)}</p>)}
      </section>
      {canWrite && <>
        <section className="space-y-3 border-t pt-4">
          <form onSubmit={event => { event.preventDefault(); applySearch(input); }}>
            <label htmlFor={inputId} className="mb-2 block font-semibold">{t(`${prefix}.find`)}</label>
            <div className="flex min-w-0 gap-1.5">
              <div className="relative min-w-0 flex-1">
                <Input id={inputId} type="search" className="h-11 pr-11 [&::-webkit-search-cancel-button]:hidden" placeholder={t(`${prefix}.searchHint`)} enterKeyHint="search"
                  maxLength={80} value={input} onChange={e => { setInput(e.target.value); if (!e.target.value) applySearch(''); }} />
                {input && <Button type="button" variant="ghost" size="icon" className="absolute inset-y-0 right-0 size-11" aria-label={t(`${prefix}.clearSearch`)} onClick={() => { setInput(''); applySearch(''); document.getElementById(inputId)?.focus(); }}>
                  <X className="size-4" aria-hidden="true" /></Button>}
              </div>
              <Button type="submit" size="icon" variant="outline" className="size-11 shrink-0" aria-label={t(`${prefix}.search`)} title={t(`${prefix}.search`)}>
                <Search className="size-4" aria-hidden="true" /></Button>
            </div>
          </form>
          <h3 className="text-sm font-medium text-muted-foreground">{t(search ? `${prefix}.results` : `${prefix}.suggested`)}</h3>
          {search && lookup.isPending && <p role="status">{t(`${prefix}.searching`)}</p>}
          {search && lookup.isError && <div role="alert"><p>{t(`${prefix}.loadError`)}</p><Button variant="outline" onClick={() => void lookup.refetch()}>{t(`${prefix}.retry`)}</Button></div>}
          {results.data && (candidates.length ? <ul className="divide-y">{(showAll ? candidates : candidates.slice(0, 3)).map(item => row(item, false))}</ul> : <p className="text-muted-foreground">{t(`${prefix}.noMatches`)}</p>)}
          {candidates.length > 3 && <Button type="button" size="sm" variant="ghost" className="min-h-11" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
            {t(showAll ? `${prefix}.showLess` : `${prefix}.showMore`, { count: candidates.length - 3 })}</Button>}
        </section>
        {context.data?.canSaveLead && canSaveLead && <div className="border-t pt-4"><Button type="button" size="sm" variant="outline" className="min-h-11 w-full whitespace-normal" loading={change.isPending && change.variables === 'save-lead'}
          disabled={change.isPending && change.variables !== 'save-lead'} onClick={() => change.mutate('save-lead')}><UserRoundPlus aria-hidden="true" className="size-4" />{t(`${prefix}.saveLead`)}</Button></div>}
      </>}
      <div role="status" aria-live="polite" className="empty:hidden">
        {success && <p className="flex items-start gap-2 text-sm text-success-foreground"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{success}</p>}
      </div>
      {change.isError && <p role="alert" className="text-destructive">{t(`${prefix}.saveError`)}</p>}
    </div>
  );
}
