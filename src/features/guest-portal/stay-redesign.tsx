import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useMutation, useQuery, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BookOpen, CalendarClock, CalendarDays, Check, ChevronRight, Clock, Compass, Copy, CreditCard, FileText, Gift, House, IdCard, Images,
  KeyRound, Landmark, Lock, MapPin, MessageCircle, Phone, Plus, ShoppingCart, Star, UsersRound, Wifi, X,
} from 'lucide-react';
import { ApiClient } from '@/api/client';
import { ServiceCover } from '@/components/shared/service-catalog/service-cover';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { canPayExtraOrder, formatExtraPrice, useGuestHostExtras, type Language } from './guest-host-extra-model';
import { extrasText } from './stay-extras-copy';
import { boughtServices, type ExtraOrderView } from './stay-extras-model';
import { useGuestSupplierCatalog } from './use-guest-supplier-catalog';
import type { HouseGuide } from './house-guide-fields';
import { languageNames, type RedesignText } from './stay-redesign-copy';
import { offerDeadline, useGuestStayChange } from './use-guest-stay-change';
import './stay-redesign.css';

type Tone = 'orange' | 'amber' | 'blue' | 'green';
type Phase = 'before' | 'during' | 'after';
type Page = 'checkin' | 'services' | 'extras' | 'guide' | 'details' | 'chat' | 'documents' | 'payments' | 'review' | 'privacy';

export interface StayRedesignWelcome {
  guestFirstName?: string | null;
  checkInFrom?: string | null;
  checkOutBy?: string | null;
}

export interface StayRedesignBrand {
  name: string;
  logoUrl: string | null;
  phone?: string | null;
}

export interface StayRedesignStay {
  propertyName: string;
  city: string;
  address: string | null;
  checkIn: string;
  checkOut: string;
  agreedCheckInTime?: string | null;
  agreedCheckOutTime?: string | null;
  bookingCode: string;
  guests: number;
  status: string;
  isDirect: boolean;
  guide: HouseGuide;
  arrivalTime: string | null;
  canEditArrival: boolean;
  checkInAvailable: boolean;
  accessCodeAvailable?: boolean;
  reviewAvailable?: boolean;
}

export type StayHref = (page?: Page, extra?: Record<string, string>) => string;

export interface StayTab {
  key: 'stay' | 'checkin' | 'extras' | 'guide' | 'chat';
  href: string;
  label: string;
  shortLabel: string;
  current: boolean;
  dot?: boolean;
  badge?: number;
}

export function StayShell({ say, language, onLanguage, brand, tabs, overHero, photos, onPhotos, children }: {
  say: RedesignText;
  language: Language;
  onLanguage: (language: Language) => void;
  brand: StayRedesignBrand;
  tabs: readonly StayTab[];
  overHero: boolean;
  photos: number;
  onPhotos: () => void;
  children: ReactNode;
}) {
  const tabLabel = (tab: StayTab) => tab.badge ? say('badge', { label: tab.label, n: tab.badge }) : tab.dot ? say('todo', { label: tab.label }) : undefined;
  return (
    <>
      <nav className="sz-top" aria-label={say('sections')} data-over-hero={overHero || undefined}>
        <div className="sz-top-inner">
          <Link to={tabs[0].href} className="sz-brand">
            <BrandMark brand={brand} />
            <span>{brand.name}</span>
          </Link>
          <ul className="sz-tabs">
            {tabs.map((tab) => (
              <li key={tab.key}>
                <Link to={tab.href} aria-current={tab.current ? 'page' : undefined} aria-label={tabLabel(tab)}>
                  {tab.label}
                  {tab.dot && <span className="sz-dot" aria-hidden="true" />}
                  {tab.badge ? <span className="sz-count" aria-hidden="true">{tab.badge}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
          <span className="sz-spacer" />
          <label className="sz-language">
            <span aria-hidden="true"><span className="sz-language-full">{languageNames[language]}</span><span className="sz-language-code">{language.toUpperCase()}</span></span>
            <select aria-label={say('language')} value={language} onChange={(event) => onLanguage(event.target.value as Language)}>
              {(Object.keys(languageNames) as Language[]).map((code) => <option key={code} value={code}>{languageNames[code]}</option>)}
            </select>
          </label>
          {overHero && photos > 1 && (
            <button type="button" className="sz-photos-icon" aria-label={say('photos', { n: photos })} onClick={onPhotos}>
              <Images aria-hidden="true" />
            </button>
          )}
        </div>
      </nav>
      {children}
      <nav className="sz-bottom" aria-label={say('sections')}>
        {tabs.filter((tab) => tab.key !== 'guide').map((tab) => {
          const Icon = { stay: House, checkin: IdCard, extras: Gift, guide: BookOpen, chat: MessageCircle }[tab.key];
          return (
            <Link key={tab.key} to={tab.href} aria-current={tab.current ? 'page' : undefined} aria-label={tabLabel(tab)}>
              <span className="sz-bottom-icon"><Icon aria-hidden="true" /></span>
              {tab.shortLabel}
              {tab.dot && <span className="sz-dot" aria-hidden="true" />}
              {tab.badge ? <span className="sz-count" aria-hidden="true">{tab.badge}</span> : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function BrandMark({ brand }: { brand: StayRedesignBrand }) {
  return brand.logoUrl
    ? <img className="sz-logo" src={brand.logoUrl} alt="" referrerPolicy="no-referrer" />
    : <span className="sz-mark" aria-hidden="true">{initials(brand.name)}</span>;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
}

interface Task {
  key: string;
  tone: Tone;
  icon: typeof IdCard;
  title: string;
  hint?: string;
  action?: { href: string; label: string; short: string; primary?: boolean };
}

interface Balance { amount: number; total: number; currency: string; canPay: boolean }

const dayOf = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00Z`);

export function StayHome({ say, language, path, stay, brand, welcome, photos, phase, daysToArrival, checkInCompleted, identityRequested = false, payTax, extraToPay, supplierServices = false, offersToCome = false, href, photosDialog, onPhotos }: {
  say: RedesignText;
  language: Language;
  path: string;
  stay: StayRedesignStay;
  brand: StayRedesignBrand;
  welcome?: StayRedesignWelcome | null;
  photos: readonly string[];
  phase: Phase;
  daysToArrival: number;
  checkInCompleted: boolean;
  identityRequested?: boolean;
  payTax: boolean;
  extraToPay?: string;
  supplierServices?: boolean;
  offersToCome?: boolean;
  href: StayHref;
  photosDialog: ReactNode;
  onPhotos: () => void;
}) {
  const cancelled = stay.status === 'cancelled';
  const queryClient = useQueryClient();
  const extras = useGuestHostExtras(path, language, !cancelled, true);
  const { flags } = useFeatureFlags();
  const supplier = useGuestSupplierCatalog(`${path}/supplier-orders`, supplierServices && !cancelled);
  const offer = useGuestStayChange(path, offersToCome).data?.offer;
  const bought = cancelled ? [] : boughtServices(extras.data?.orders ?? [], supplier.data?.orders ?? []);
  const cart = flags.guestExtrasCart ? (extras.data?.orders ?? []).filter((item) => item.inCart && item.status === 'ReadyToPay') : [];
  const balance = useQuery({
    queryKey: ['guest-portal-payments', `${path}/payments`],
    queryFn: ({ signal }) => ApiClient.get<Balance>(`${path}/payments`, undefined, { public: true, signal }),
    enabled: stay.isDirect && !cancelled,
    gcTime: 0,
    retry: false,
  });
  const doorCode = useMutation({
    mutationFn: () => ApiClient.post<{ code: string }>(`${path}/access-code`, undefined, { public: true }),
    gcTime: 0,
  });
  const codeReady = !cancelled && phase !== 'after' && Boolean(stay.accessCodeAvailable);
  const name = welcome?.guestFirstName?.trim();
  const checkInFrom = stay.agreedCheckInTime ?? welcome?.checkInFrom ?? null;
  const checkOutBy = stay.agreedCheckOutTime ?? welcome?.checkOutBy ?? null;
  const nights = Math.max(1, Math.round((dayOf(stay.checkOut).getTime() - dayOf(stay.checkIn).getTime()) / 86_400_000));
  const guestCount = stay.guests === 1 ? say('guestsOne') : say('guestsMany', { n: stay.guests });
  const greetingTail = cancelled ? say('cancelled') : phase === 'after' ? say('after') : phase === 'during' ? say('during')
    : daysToArrival <= 0 ? say('arrivalToday') : daysToArrival === 1 ? say('daysOne') : say('daysMany', { n: daysToArrival });
  const sameMonth = dayOf(stay.checkIn).getUTCMonth() === dayOf(stay.checkOut).getUTCMonth();
  const short = (value: string, month?: 'long' | 'short') => dayOf(value).toLocaleDateString(language, { weekday: 'short', day: 'numeric', month, timeZone: 'UTC' });
  const range = (month: 'long' | 'short') => `${short(stay.checkIn, sameMonth ? undefined : month)} → ${short(stay.checkOut, month)}`;
  const price = (amount: number, currency: string) => formatExtraPrice(language, amount, currency);
  const order = extraToPay ? extras.data?.orders.find((item) => item.id === extraToPay) : undefined;
  // The overview names the extra to pay when it loads; the order list is polled, so it decides whether it is still due.
  const extraDue = extras.data === undefined || (order !== undefined && canPayExtraOrder(order.status));
  const staleExtra = extraToPay !== undefined && extras.data !== undefined && !extraDue;
  useEffect(() => {
    if (staleExtra) void queryClient.invalidateQueries({ queryKey: ['guest-portal', path.split('/').pop()] });
  }, [staleExtra, queryClient, path]);
  const addressLine = [stay.address, stay.city].filter(Boolean).join(', ');
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine)}`;

  const todo: Task[] = [];
  const done: string[] = [];
  if (offer) {
    todo.push({
      key: 'offer', tone: 'orange', icon: CalendarDays, title: say('offerTask'), hint: say('offerTaskHint', { date: offerDeadline(language, offer.expiresAt) }),
      action: { href: href('details'), label: say('offerTaskAction'), short: say('offerTaskAction'), primary: true },
    });
  }
  if (!cancelled && phase !== 'after' && identityRequested) {
    todo.push({
      key: 'identity', tone: 'orange', icon: IdCard, title: say('identityTitle'), hint: say('identityHint'),
      action: { href: href('checkin'), label: say('identityAction'), short: say('start'), primary: true },
    });
  }
  if (!cancelled && phase === 'before') {
    if (checkInCompleted) done.push(say('checkInDone'));
    else todo.push({
      key: 'checkin', tone: 'orange', icon: IdCard, title: say('checkInTitle'),
      hint: stay.checkInAvailable ? say('checkInHint', { guests: guestCount }) : say('checkInWait'),
      action: stay.checkInAvailable ? { href: href('checkin'), label: say('checkInStart'), short: say('start'), primary: true } : undefined,
    });
  }
  const when = (iso: string) => new Date(iso).toLocaleString(language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  if (!cancelled && phase !== 'after' && cart.length > 0) {
    const total = Math.round(cart.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    const due = cart.map((item) => item.paymentDueAt).filter((value): value is string => Boolean(value)).sort()[0];
    const names = cart.map((item) => item.name).join(', ');
    const amount = price(total, cart[0].currency);
    todo.push({
      key: 'cart', tone: 'orange', icon: ShoppingCart,
      title: cart.length === 1 ? say('cartTaskOne', { amount }) : say('cartTaskMany', { n: cart.length, amount }),
      hint: due ? say('cartHintDue', { names, date: when(due) }) : say('cartHint', { names }),
      action: { href: href('extras', { cart: '1' }), label: say('payAll'), short: say('pay') },
    });
  } else if (!cancelled && phase !== 'after' && extraToPay && extraDue) {
    todo.push({
      key: 'extra', tone: 'amber', icon: CreditCard,
      title: order ? `${order.name} · ${price(order.amount, order.currency)}` : say('tabExtras'),
      hint: order?.paymentDueAt
        ? say('extraHint', { date: new Date(order.paymentDueAt).toLocaleString(language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }) })
        : say('extraHintNoDate'),
      action: { href: href('extras', { order: extraToPay }), label: say('payConfirm'), short: say('pay') },
    });
  }
  if (!cancelled && phase !== 'after' && payTax) {
    todo.push({ key: 'tax', tone: 'blue', icon: Landmark, title: say('taxTitle'), hint: say('taxHint'), action: { href: href('checkin'), label: say('pay'), short: say('pay') } });
  }
  if (!cancelled && phase !== 'after' && balance.data && balance.data.total > 0) {
    if (balance.data.amount > 0 && balance.data.canPay) {
      todo.push({
        key: 'balance', tone: 'blue', icon: CreditCard, title: say('balanceTitle', { amount: price(balance.data.amount, balance.data.currency) }),
        hint: say('balanceHint'), action: { href: href('payments'), label: say('pay'), short: say('pay') },
      });
    } else if (balance.data.amount === 0) done.push(say('paid', { amount: price(balance.data.total, balance.data.currency) }));
  }
  if (!cancelled && phase === 'before') {
    if (stay.arrivalTime) done.push(stay.arrivalTime === 'late' ? say('arrivalLate') : say('arrivalSet', { time: stay.arrivalTime }));
    else if (stay.canEditArrival) todo.push({
      key: 'arrival', tone: 'blue', icon: CalendarClock, title: say('arrivalTitle'), hint: say('arrivalHint'),
      action: { href: href('details'), label: say('arrivalAction'), short: say('arrivalAction') },
    });
  }
  if (!cancelled && phase === 'after' && stay.reviewAvailable) {
    todo.push({ key: 'review', tone: 'amber', icon: Star, title: say('review'), hint: say('reviewHint'), action: { href: href('review'), label: say('review'), short: say('start'), primary: true } });
  }
  const total = todo.length + done.length;
  const offers = extras.data?.offers ?? [];

  return (
    <div className="sz-home">
      <header className="sz-hero" data-photo={photos[0] ? true : undefined}>
        {photos[0] && <img className="sz-hero-photo" src={photos[0]} alt="" referrerPolicy="no-referrer" decoding="async" fetchPriority="high" />}
        <div className="sz-hero-inner">
          <p className="sz-eyebrow">{say('eyebrow', { city: stay.city || stay.propertyName })}</p>
          <h1>
            {name && <>{say('hello', { name })},<br className="sz-mobile-break" />{' '}</>}
            {name ? greetingTail : capitalize(greetingTail, language)}
          </h1>
          <div className="sz-chips">
            <span><CalendarClock aria-hidden="true" /><span className="sz-range-long">{range('long')}</span><span className="sz-range-short">{range('short')}</span><span className="sz-nights"> · {nights === 1 ? say('nightsOne') : say('nightsMany', { n: nights })}</span></span>
            <span><UsersRound aria-hidden="true" />{guestCount}</span>
            {photos.length > 1 && <button type="button" className="sz-photos" onClick={onPhotos}>{say('photos', { n: photos.length })}</button>}
          </div>
        </div>
      </header>
      {photosDialog}

      <div className="sz-layout">
        <main className="sz-main">
          {total > 0 && (
            <section className="sz-progress" aria-labelledby="sz-progress-title" data-testid="guest-stay-checklist">
              <header>
                <span className="sz-ring" role="img" aria-label={say('ring', { done: done.length, total })}
                  style={{ '--sz-ring': `${(done.length / total) * 100}%` } as CSSProperties}>
                  <span>{done.length}/{total}</span>
                </span>
                <div>
                  <h2 id="sz-progress-title">{say(phase === 'during' ? 'duringTitle' : 'beforeTitle')}</h2>
                  <p>{todo.length === 0 ? say('stepsNone') : todo.length === 1 ? say('stepsOne') : say('stepsMany', { n: todo.length })}</p>
                </div>
              </header>
              {todo.length > 0 && (
                <ol className="sz-tasks">
                  {todo.map((task) => (
                    <li key={task.key} data-tone={task.tone} data-testid={`guest-checklist-${task.key}`}>
                      <div className="sz-task-head">
                        <span className="sz-task-icon"><task.icon aria-hidden="true" /></span>
                        <div>
                          <strong>{task.title}</strong>
                          {task.hint && <small>{task.hint}</small>}
                        </div>
                      </div>
                      {task.action && (
                        <Link to={task.action.href} className="sz-task-action" data-primary={task.action.primary || undefined}>
                          <span className="sz-label-full">{task.action.label}</span>
                          <span className="sz-label-short">{task.action.short}</span>
                        </Link>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {done.length > 0 && (
                <ul className="sz-done">
                  {done.map((label) => <li key={label}><span className="sz-done-icon"><Check aria-hidden="true" /></span>{label}</li>)}
                </ul>
              )}
            </section>
          )}

          {bought.length > 0 && <BoughtServices say={say} language={language} orders={bought} href={href} />}

          {!cancelled && phase !== 'after' && (
            <section className="sz-house" aria-label={say('houseTitle')}>
              <div className="sz-tile" data-tone="dark" data-testid="guest-door-code-tile">
                <Lock aria-hidden="true" />
                <span><small>{say('doorCode')}</small>
                  {codeReady ? <DoorCodeReveal say={say} reveal={doorCode} /> : <strong>{checkInCompleted ? say('codeSoon') : say('unlocksWithCheckIn')}</strong>}
                </span>
              </div>
              <Link to={href('guide')} className="sz-tile" data-tone="green">
                <Wifi aria-hidden="true" />
                <span><small>{say('wifi')}</small><strong>{checkInCompleted ? say('wifiInGuide') : say('wifiLocked')}</strong></span>
              </Link>
              <div className="sz-tile" data-tone="blue">
                <MapPin aria-hidden="true" />
                <span><small>{say('directions')}</small><strong>{stay.address ?? stay.city}</strong>
                  {addressLine && <a href={maps} target="_blank" rel="noreferrer">{say('openMaps')}</a>}</span>
              </div>
              <div className="sz-tile" data-tone="amber">
                <Clock aria-hidden="true" />
                <span><small>{say('hours')}</small>
                  <strong>{checkInFrom ? say('arrivalFrom', { time: checkInFrom }) : short(stay.checkIn, 'short')}</strong>
                  <em>{checkOutBy ? say('departureBy', { time: checkOutBy }) : short(stay.checkOut, 'short')}</em>
                </span>
              </div>
            </section>
          )}

          {offers.length > 0 && phase !== 'after' && (
            <section className="sz-extras" aria-labelledby="sz-extras-title">
              <div className="sz-section-head">
                <h2 id="sz-extras-title">{say('extrasTitle')}</h2>
                <Link to={href('services')}><span className="sz-label-full">{say('allExtras', { n: offers.length })}</span><span className="sz-label-short">{say('all')}</span></Link>
              </div>
              <ul>
                {offers.slice(0, 6).map((offer) => (
                  <li key={offer.id} data-tone={offer.requiresApproval ? 'blue' : 'green'}>
                    <div className="sz-extra-cover">
                      <ServiceCover name={offer.name} />
                      <span>{offer.requiresApproval ? say('onRequest') : say('instant')}</span>
                    </div>
                    <div className="sz-extra-body">
                      <strong>{offer.name}</strong>
                      {offer.description && <small>{offer.description}</small>}
                      <div className="sz-extra-foot">
                        <span className="sz-price">{price(offer.unitPrice, offer.currency)}{offer.byQuantity && <small> {say('perUnit')}</small>}</span>
                        <Link to={href('services', { offer: offer.id })} data-primary={!offer.requiresApproval || undefined}
                          aria-label={say(offer.requiresApproval ? 'requestNamed' : 'addNamed', { name: offer.name })}>
                          <Plus aria-hidden="true" /><span>{say(offer.requiresApproval ? 'request' : 'add')}</span>
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <nav className="sz-guide" aria-label={say('tabGuide')}>
            <Link to={href('guide')} data-tone="green"><BookOpen aria-hidden="true" /><strong>{say('guideTile')}</strong><small>{say('guideTileHint')}</small><ChevronRight aria-hidden="true" /></Link>
            {stay.guide.localTips
              ? <Link to={href('guide')} data-tone="blue"><Compass aria-hidden="true" /><strong>{say('tipsTile')}</strong><small>{say('tipsTileHint')}</small><ChevronRight aria-hidden="true" /></Link>
              : <Link to={href('details')} data-tone="blue"><CalendarClock aria-hidden="true" /><strong>{say('bookingTile')}</strong><small>{say('bookingTileHint')}</small><ChevronRight aria-hidden="true" /></Link>}
            <Link to={href('documents')} data-tone="amber"><FileText aria-hidden="true" /><strong>{say('documentsTile')}</strong><small>{say('documentsTileHint')}</small><ChevronRight aria-hidden="true" /></Link>
          </nav>
        </main>

        <aside className="sz-aside" aria-label={say('yourBooking')}>
          <section className="sz-booking">
            <h2>{say('yourBooking')}</h2>
            <dl>
              <div><dt>{say('arrival')}</dt><dd><time dateTime={stay.checkIn.slice(0, 10)}>{short(stay.checkIn, 'short')}</time></dd>
                {checkInFrom && <dd className="sz-muted">{say('from', { time: checkInFrom })}</dd>}</div>
              <div><dt>{say('departure')}</dt><dd><time dateTime={stay.checkOut.slice(0, 10)}>{short(stay.checkOut, 'short')}</time></dd>
                {checkOutBy && <dd className="sz-muted">{say('by', { time: checkOutBy })}</dd>}</div>
              <div><dt>{say('guests')}</dt><dd>{guestCount}</dd></div>
              <div><dt>{say('code')}</dt><dd>{stay.bookingCode}</dd></div>
            </dl>
            {codeReady ? (
              <div className="sz-lock" data-testid="guest-door-code-panel">
                <KeyRound aria-hidden="true" />
                <span><small>{say('doorCode')}</small><DoorCodeReveal say={say} reveal={doorCode} /></span>
              </div>
            ) : !cancelled && phase !== 'after' && (
              <p className="sz-lock"><Lock aria-hidden="true" />{say(checkInCompleted ? 'codeLater' : 'lockedPanel')}</p>
            )}
            {addressLine && <a className="sz-address" href={maps} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" />{addressLine} · {say('maps')}</a>}
            <Link to={href('details')} className="sz-booking-link">{say('viewBooking')}<ChevronRight aria-hidden="true" /></Link>
          </section>
          <section className="sz-host" aria-label={say('host')}>
            <BrandMark brand={brand} />
            <div><strong>{brand.name}</strong><small>{say('host')}</small></div>
            {!cancelled && <Link to={href('chat')} aria-label={say('writeTo', { name: brand.name })}><MessageCircle aria-hidden="true" /><span>{say('write')}</span></Link>}
            {brand.phone && <a href={`tel:${brand.phone.replace(/[^\d+]/g, '')}`} className="sz-call" aria-label={say('call', { name: brand.name })}><Phone aria-hidden="true" /></a>}
          </section>
        </aside>
      </div>
    </div>
  );
}

function DoorCodeReveal({ say, reveal }: { say: RedesignText; reveal: UseMutationResult<{ code: string }, Error, void> }) {
  const [asked, setAsked] = useState(false);
  const [copied, setCopied] = useState(false);
  const shown = useRef<HTMLElement>(null);
  const code = reveal.data?.code;
  useEffect(() => {
    if (asked && code) shown.current?.focus();
  }, [asked, code]);
  return (
    <span className="sz-code-box" aria-live="polite">
      {code ? (
        <>
          <strong ref={shown} tabIndex={-1} className="sz-code" data-testid="guest-door-code-value">{code}</strong>
          {navigator.clipboard && (
            <button type="button" className="sz-code-button" onClick={() => { void navigator.clipboard.writeText(code).then(() => setCopied(true)); }}>
              <Copy aria-hidden="true" />{say(copied ? 'copied' : 'copy')}
            </button>
          )}
        </>
      ) : (
        <button type="button" className="sz-code-button" disabled={reveal.isPending} aria-busy={reveal.isPending}
          onClick={() => { setAsked(true); reveal.mutate(); }}>
          <KeyRound aria-hidden="true" />{say('showCode')}
        </button>
      )}
      {reveal.isError && <small role="alert">{say('codeError')}</small>}
    </span>
  );
}

function capitalize(value: string, language: string) {
  return value.charAt(0).toLocaleUpperCase(language) + value.slice(1);
}

export function StayPhotos({ dialogRef, photos, say }: { dialogRef: RefObject<HTMLDialogElement | null>; photos: readonly string[]; say: RedesignText }) {
  if (photos.length < 2) return null;
  return (
    <dialog ref={dialogRef} className="sz-gallery" aria-label={say('photosLabel')}>
      <form method="dialog"><button type="submit" aria-label={say('closePhotos')}><X aria-hidden="true" /></button></form>
      <ul>
        {photos.map((photo, index) => (
          <li key={photo}><img src={photo} alt={`${say('photosLabel')} ${index + 1}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" /></li>
        ))}
      </ul>
    </dialog>
  );
}

function BoughtServices({ say, language, orders, href }: { say: RedesignText; language: Language; orders: readonly ExtraOrderView[]; href: StayHref }) {
  const text = extrasText(language);
  return (
    <section className="sz-bought" aria-labelledby="sz-bought-title" data-testid="guest-stay-bought">
      <div className="sz-section-head">
        <h2 id="sz-bought-title">{say('boughtTitle')}</h2>
        <Link to={href('extras')}>{say('boughtAll')}</Link>
      </div>
      <ul>
        {orders.map((order) => {
          const amount = formatExtraPrice(language, order.amount, order.currency);
          const when = order.when && new Date(order.when).toLocaleString(language, {
            weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome',
          });
          const detail = [order.seller ?? text('fromHouse'), when,
            order.stage === 'done' && order.pill !== 'pillWithStay' ? text('paidAmount', { amount }) : amount].filter(Boolean).join(' · ');
          return (
            <li key={order.key} data-tone={order.tone}>
              <Link to={href('extras', order.kind === 'host' ? { order: order.id } : {})} data-testid={`guest-stay-bought-${order.id}`}>
                <ServiceCover name={order.name} className="sz-bought-cover" />
                <span className="sz-bought-text">
                  <strong>{order.quantity > 1 ? text('quantity', { name: order.name, n: order.quantity }) : order.name}</strong>
                  <small>{detail}</small>
                </span>
                <span className="sz-bought-pill">{order.tone === 'green' && <Check aria-hidden="true" />}{text(order.pill)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
