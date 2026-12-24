import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpDown, CheckCircle2, ChevronDown, ChevronRight, RefreshCw, Sparkles, TriangleAlert,
} from 'lucide-react';
import { useAppShell } from '@/components/layout/app-shell-context';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { isWithoutAi, type AutomationKind } from '@/features/automation/automation-model';
import { useAutomationStore } from '@/features/automation/automation-store';
import { isOffered, useAutomationOffers, type AutomationOffers } from '@/features/automation/use-automation-offers';
import { channelLabel } from '@/features/bookings/lib/host-timeline';
import { useAutomationFollowing } from '@/queries/use-host-automations';
import { useSender } from '@/queries/use-property-sender';
import { cn } from '@/lib/utils';
import { useTodayPanel, type TodayPanelControl } from '@/features/today-panels/use-today-panel';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import { automationOf, automationSubject, cardSpans, familyOf, inOrder, isFollowed } from '../lib/card-model';
import { isDueToday, propertyLabel, stayDates, stayMoment, workTitle, workWhy, type WorkItem } from '../lib/work-model';
import { FamilyTile } from './family-tile';
import { RowActionControl } from './home-row';
import { OrderPanel } from './order-panel';
import { TodayProgress } from './today-progress';
import { useCardMoves } from './use-card-moves';
import { useWorkOrder } from './use-work-order';
import type { WorkLink } from './work-list';

const SPAN: Readonly<Record<number, string>> = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 6: 'xl:col-span-6', 12: 'md:col-span-12' };
const FOOTER_LINK = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-ring';
const MAX_FACTS = 3;

export interface TodayHeader {
  title: string;
  description: string;
  action: ReactNode;
}

interface TodayCardsProps {
  items: readonly WorkItem[];
  today: string;
  calendar?: HostCalendarResponse;
  phone: boolean;
  pickedId?: string;
  onPick: (item: WorkItem) => void;
  loading: boolean;
  incomplete: boolean;
  onRetry: () => void;
  cut: boolean;
  links: readonly WorkLink[];
  header: (content: TodayHeader) => ReactNode;
}

function StripButton({ kind, item, big }: { kind: AutomationKind; item: WorkItem; big: boolean }) {
  const { t } = useTranslation();
  const open = useAutomationStore((state) => state.open);
  const withoutAi = isWithoutAi(kind);
  const Icon = withoutAi ? RefreshCw : Sparkles;
  const label = t(withoutAi ? 'automation.giveToCasaZen' : 'automation.giveToAi');
  return (
    <button type="button" data-testid="card-automate" data-kind={kind} aria-haspopup="dialog" aria-label={t('automation.forWork', { action: label, title: workTitle(item, t) })}
      onClick={() => open({ kind, propertyId: item.propertyId ?? undefined, ...automationSubject(item) })}
      className={cn('relative z-1 flex min-h-11 items-center gap-2 px-4 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring',
        big ? 'rounded-md border' : '-mx-4 -mb-4 mt-1 rounded-b-[7px] border-t',
        withoutAi ? 'border-(--ink-200) bg-(--ink-50) text-(--ink-700) hover:bg-(--ink-100)' : 'border-(--ametista-200) bg-(--ametista-50) text-(--ametista-700) hover:bg-(--ametista-100)')}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />{label}<ChevronRight aria-hidden="true" className="ms-auto size-4 shrink-0" />
    </button>
  );
}

function PoliceStrip({ item, big, propertyId }: { item: WorkItem; big: boolean; propertyId: string }) {
  const sender = useSender(propertyId);
  // A property that already sends by itself has nothing to automate, even when one sending is left to do by hand.
  if (!sender.data || (sender.data.sender !== 'Manual' && sender.data.state === 'Active')) return null;
  return <StripButton kind="alloggiati" item={item} big={big} />;
}

function AutomateStrip({ item, big, offers }: { item: WorkItem; big: boolean; offers: AutomationOffers }) {
  const kind = automationOf(item);
  if (!kind || !isOffered(offers[kind])) return null;
  if (kind !== 'alloggiati') return <StripButton kind={kind} item={item} big={big} />;
  return item.propertyId ? <PoliceStrip item={item} big={big} propertyId={item.propertyId} /> : null;
}

interface CardProps extends Pick<TodayCardsProps, 'today' | 'calendar' | 'onPick'> {
  item: WorkItem;
  big: boolean;
  span: number;
  index: number;
  picked: boolean;
  offers: AutomationOffers;
  panel: TodayPanelControl;
}

function WorkCard({ item, big, span, index, picked, offers, panel, today, calendar, onPick }: CardProps) {
  const { t, i18n } = useTranslation();
  const { row, stay } = item;
  const opens = panel.of(item);
  const title = workTitle(item, t);
  const why = workWhy(row, t);
  const guest = stay?.guestName ?? row.subject;
  const about = stay || row.detail ? '' : row.sub;
  const facts = [
    { label: t('todayCards.fact.property'), value: propertyLabel(item.propertyId, calendar?.properties, row.property?.name) },
    { label: t('todayCards.fact.guest'), value: [guest, stay?.numberOfGuests ? t('dashboard.today.guests', { count: stay.numberOfGuests }) : ''].filter(Boolean).join(' · ') },
    { label: t('todayCards.fact.stay'), value: stay ? `${stayDates(stay, i18n.language)} · ${stayMoment(stay, today, t, i18n.language)}` : '' },
    { label: t('todayCards.fact.booking'), value: stay ? [stay.bookingCode, channelLabel(stay.channel, t)].filter(Boolean).join(' · ') : '' },
    { label: t('todayCards.fact.about'), value: about ?? '' },
  ].filter((fact) => fact.value).slice(0, big ? undefined : MAX_FACTS);

  return (
    <li data-card={row.id} data-testid="home-work-item" data-group={item.group} data-first={big || undefined} data-selected={picked || undefined}
      style={{ '--card-index': index } as CSSProperties}
      className={cn('cz-card-in relative flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 md:col-span-6', SPAN[span], picked && 'ring-2 ring-ring',
        big && 'border-(--terra-300) bg-[linear-gradient(100deg,#fff4ec,#fff_62%)] md:p-6')}>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-3', big && 'lg:flex-row lg:gap-10')}>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="mb-2.5 flex items-center gap-2.5">
            <FamilyTile family={familyOf(item)} />
            {row.note ? (
              <span data-testid="home-work-note" className={cn('text-sm leading-tight font-semibold wrap-anywhere', item.group === 'now' ? 'text-(--terra-800)' : 'text-muted-foreground')}>{row.note.text}</span>
            ) : null}
          </div>
          <h3 className={cn('font-semibold text-balance wrap-anywhere', big ? 'text-xl leading-snug md:text-[1.375rem]' : 'leading-snug')}>{title}</h3>
          {why ? <p className={cn('text-sm wrap-anywhere', big ? 'text-foreground' : 'line-clamp-3 text-muted-foreground')} data-testid="home-work-reason">{why}</p> : null}
        </div>
        <dl className={cn('space-y-1.5 text-sm', big && 'lg:w-[23.75rem] lg:shrink-0')} data-testid="home-work-subject">
          {facts.map((fact) => (
            <div key={fact.label} className="flex justify-between gap-3">
              <dt className="shrink-0 text-muted-foreground">{fact.label}</dt>
              <dd className="min-w-0 text-right font-semibold wrap-anywhere">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={cn('flex flex-wrap items-center gap-2', big && 'lg:justify-end')}>
        {big ? <div className="me-auto max-lg:order-last max-lg:w-full"><AutomateStrip item={item} big offers={offers} /></div> : null}
        {opens ? (
          <Button type="button" variant={big ? 'default' : 'outline'} size="sm" aria-haspopup="dialog" aria-label={t('dashboard.row.actionFor', { action: opens.cta ? t(opens.cta) : row.action?.label ?? t('panels.frame.open'), name: title })}
            className="min-h-11 after:absolute after:inset-0 after:rounded-lg motion-safe:active:scale-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
            onClick={() => panel.open(item)} data-panel-open="" data-testid="home-work-open">
            {opens.cta ? t(opens.cta) : row.action?.label ?? t('panels.frame.open')}
          </Button>
        ) : (
          <>
            {row.action ? <RowActionControl action={row.action} name={row.subject ?? title} variant={big ? 'default' : 'outline'} panel /> : null}
            <Button type="button" variant={row.action ? 'ghost' : 'outline'} size="sm" className="min-h-11" aria-haspopup="dialog" aria-label={t('todayCards.detailsOf', { title })} onClick={() => onPick(item)} data-testid="home-work-details">
              {t('todayCards.details')}
            </Button>
          </>
        )}
      </div>
      {big ? null : <AutomateStrip item={item} big={false} offers={offers} />}
    </li>
  );
}

export function TodayCards({ items, today, calendar, phone, pickedId, onPick, loading, incomplete, onRetry, cut, links, header }: TodayCardsProps) {
  const { t } = useTranslation();
  const viewKey = useAppShell()?.viewKey;
  const { order, ready: orderReady, failed: orderFailed, save: saveOrder } = useWorkOrder(viewKey);
  const openAutomation = useAutomationStore((state) => state.open);
  const offers = useAutomationOffers();
  const [ordering, setOrdering] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const following = useAutomationFollowing(Object.keys(offers).length > 0);
  const waits = Array.isArray(following.data) ? following.data : [];
  const mine = items.filter((item) => !isFollowed(item, waits, today));
  const followed = items.length - mine.length;
  const due = inOrder(mine.filter(isDueToday), order, today);
  const later = mine.filter((item) => !isDueToday(item));
  useCardMoves(list, due.map((item) => item.row.id).join());
  const spans = cardSpans(due.length);
  const settled = !loading && !incomplete;
  const panel = useTodayPanel({ items: [...due, ...later], today, calendar, phone, onDetails: onPick });
  const card = { today, calendar, onPick, offers, panel };

  return (
    <div className="space-y-4" data-testid="home-work">
      {header({
        title: due.length > 0 ? t('todayCards.title', { count: due.length }) : settled ? t('todayCards.titleDone') : t('todayCards.list'),
        description: due.length > 0 ? t('todayCards.startFrom', { title: workTitle(due[0], t) }) : settled ? t('todayCards.doneHint') : '',
        action: (
          <>
            {Object.keys(offers).length > 0 ? (
              <Button type="button" variant="outline" className="min-h-11 border-(--ametista-300) bg-(--ametista-50) text-(--ametista-700) hover:bg-(--ametista-100)" aria-haspopup="dialog" onClick={() => openAutomation()} data-testid="home-automate">
                <Sparkles aria-hidden="true" className="size-4" />{t('automation.open')}
              </Button>
            ) : null}
            {orderReady && due.length > 1 ? (
              <Button type="button" variant="outline" className="min-h-11" aria-haspopup="dialog" aria-label={t('todayCards.order.open')} onClick={() => setOrdering(true)} data-testid="home-order">
                <ArrowUpDown aria-hidden="true" className="size-4" /><span className="max-sm:hidden">{t('todayCards.order.open')}</span>
              </Button>
            ) : null}
          </>
        ),
      })}
      {settled ? <TodayProgress left={due.length} /> : null}
      {due.length > 0 ? (
        <ul ref={list} role="list" aria-label={t('todayCards.list')} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {due.map((item, index) => <WorkCard key={item.row.id} item={item} index={index} big={index === 0} span={spans[index]} picked={(panel.openId ?? pickedId) === item.row.id} {...card} />)}
        </ul>
      ) : loading ? <SkeletonCard lines={4} /> : null}
      {incomplete ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p role="status" className="flex items-start gap-2 text-sm" data-testid="home-work-incomplete">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning-foreground" />{t('dashboard.work.incomplete')}
          </p>
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onRetry} data-testid="home-work-retry">{t('dashboard.work.retry')}</Button>
        </div>
      ) : null}
      {due.length === 0 && settled ? (
        <section className="flex flex-col items-center gap-3 rounded-lg border bg-card px-5 py-14 text-center" data-testid="home-work-empty">
          <CheckCircle2 aria-hidden="true" className="size-16 text-success" strokeWidth={1.5} />
          <h2 className="text-2xl font-semibold tracking-tight">{t('todayCards.empty.title')}</h2>
          <p className="text-muted-foreground">{later.length > 0 ? t('todayCards.empty.later', { count: later.length }) : t('todayCards.empty.none')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {later.length > 0 && !showLater ? <Button type="button" variant="outline" className="min-h-11" onClick={() => setShowLater(true)}>{t('todayCards.empty.showLater')}</Button> : null}
            <Button asChild variant="outline" className="min-h-11"><Link to="/app/short-rent/bookings/calendar">{t('todayCards.empty.planner')}</Link></Button>
          </div>
        </section>
      ) : null}
      {cut ? <p className="text-sm text-muted-foreground" data-testid="home-work-cut">{t('dashboard.work.cut')}</p> : null}
      {later.length > 0 ? (
        <button type="button" aria-expanded={showLater} onClick={() => setShowLater(!showLater)} className={FOOTER_LINK} data-testid="home-work-later-toggle">
          {t('todayCards.later', { count: later.length })}
          <ChevronDown aria-hidden="true" className={cn('size-4', showLater && 'rotate-180')} />
        </button>
      ) : null}
      {showLater && later.length > 0 ? (
        <ul role="list" aria-label={t('todayCards.later', { count: later.length })} className="grid grid-cols-1 gap-3 md:grid-cols-12" data-testid="home-work-later">
          {later.map((item, index) => <WorkCard key={item.row.id} item={item} index={index} big={false} span={4} picked={(panel.openId ?? pickedId) === item.row.id} {...card} />)}
        </ul>
      ) : null}
      {followed > 0 ? (
        <button type="button" aria-haspopup="dialog" onClick={() => openAutomation()} className={FOOTER_LINK} data-testid="home-work-followed">
          <RefreshCw aria-hidden="true" className="size-4" />{t('automationMore.followed', { count: followed })}
        </button>
      ) : null}
      {links.length > 0 ? (
        <nav aria-label={t('dashboard.work.elsewhere')} className="flex flex-wrap items-center gap-x-5 border-t pt-3" data-testid="home-work-links">
          <h2 className="text-sm text-muted-foreground">{t('dashboard.work.elsewhere')}</h2>
          {links.map((link) => <Link key={link.to} to={link.to} className={FOOTER_LINK}>{link.label}<ChevronRight aria-hidden="true" className="size-4" /></Link>)}
        </nav>
      ) : null}
      {panel.element}
      <OrderPanel open={ordering} order={order} phone={phone} failed={orderFailed} onChange={saveOrder} onClose={() => setOrdering(false)} />
    </div>
  );
}
