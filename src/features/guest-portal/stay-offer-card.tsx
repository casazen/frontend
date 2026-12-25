import { useEffect, useRef, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, Clock } from 'lucide-react';
import { guestStayChangeApi } from '@/api/stay-change.api';
import { formatStayDate, nightsBetween, parseStayDate } from '@/lib/stay-dates';
import type { ClosedStayOffer, GuestStayChangeState, StayOffer } from '@/types/stay-change.types';
import { formatExtraPrice, type Language } from './guest-host-extra-model';
import { redesignText, type RedesignText } from './stay-redesign-copy';
import { closedOfferOf, offerDeadline, useGuestStayChange } from './use-guest-stay-change';
import './stay-offer.css';

interface Stay {
  checkIn: string;
  checkOut: string;
}

const noon = (day: string) => new Date(`${parseStayDate(day)}T12:00:00Z`);

function offerTitle(say: RedesignText, offer: StayOffer, arrival: string, departure: string): string {
  if (offer.arrival === arrival && offer.departure === departure) return say('offerChange');
  const extra = nightsBetween(offer.arrival, offer.departure) - nightsBetween(arrival, departure);
  if (extra < 1 || offer.arrival > arrival || offer.departure < departure) return say('offerDates');
  return extra === 1 ? say('offerNight') : say('offerNights', { n: extra });
}

/** A proposal of the host waiting for the guest, or how the last one ended. Without either there is nothing to see. */
export function StayOfferCard({ path, language, stay, paymentsHref }: { path: string; language: Language; stay: Stay; paymentsHref: string }) {
  const change = useGuestStayChange(path);
  const say = redesignText(language);
  const heading = useRef<HTMLHeadingElement>(null);
  const reread = change.refetch;
  const answer = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => guestStayChangeApi.answerOffer(path, id, accept ? 'accept' : 'decline'),
    // A refusal can mean that the offer is already over: only the state read again says which of the two to show.
    onSettled: () => reread(),
  });
  const offer = change.data?.offer;
  const closed = change.data ? closedOfferOf(change.data) : null;
  const justAnswered = closed !== null && closed.id === answer.variables?.id && !answer.isPending;
  useEffect(() => {
    if (justAnswered) heading.current?.focus();
  }, [justAnswered]);

  if (offer) {
    const mine = answer.variables?.id === offer.id;
    return (
      <OpenOffer say={say} language={language} stay={stay} state={change.data!} offer={offer} pending={answer.isPending}
        failed={mine && answer.isError} onAnswer={(accept) => answer.mutate({ id: offer.id, accept })} />
    );
  }
  if (!closed || !change.data) return null;
  const outcome = outcomeOf(say, language, closed, change.data, stay);
  const latest = change.data.latest;
  const toPay = closed.status === 'accepted' && latest?.id === closed.id && latest.newTotal > latest.previousTotal;
  return (
    <section className="stay-card stay-content stay-offer" data-testid="stay-offer-outcome" data-outcome={closed.status}>
      <h2 ref={heading} tabIndex={-1}>{outcome.title}</h2>
      <p role="status" data-good={closed.status === 'accepted' || undefined}>{outcome.text}</p>
      {toPay && <div className="stay-offer-actions"><Link to={paymentsHref}>{say('offerPay')}</Link></div>}
    </section>
  );
}

function outcomeOf(say: RedesignText, language: Language, closed: ClosedStayOffer, state: GuestStayChangeState, stay: Stay): { title: string; text: string } {
  const kept = [say('offerKept'), ...(state.canRequest ? [say('offerAskBelow')] : [])];
  switch (closed.status) {
    case 'accepted': return {
      title: say('offerAccepted'),
      text: say('offerAcceptedText', { ...fromTo(language, closed.checkIn, closed.checkOut), amount: formatExtraPrice(language, closed.total, closed.currency) }),
    };
    case 'accepted_to_confirm': return { title: say('offerToConfirm'), text: say('offerToConfirmText') };
    case 'declined': return { title: say('offerDeclined'), text: say('offerDeclinedText', fromTo(language, stay.checkIn, stay.checkOut)) };
    case 'expired': return { title: say('offerExpired'), text: kept.join(' ') };
    case 'withdrawn': return { title: say('offerWithdrawn'), text: kept.join(' ') };
    case 'unavailable': return { title: say('offerUnavailable'), text: [say('offerMoved'), ...kept].join(' ') };
  }
}

function fromTo(language: Language, start: string, end: string): { from: string; to: string } {
  const [first, last] = [parseStayDate(start), parseStayDate(end)];
  const full = (day: string) => formatStayDate(day, language, { day: 'numeric', month: 'long' });
  const dayOnly = `${Number(first.slice(8))}${language === 'de' ? '.' : ''}`;
  return { from: first.slice(0, 7) === last.slice(0, 7) ? dayOnly : full(first), to: full(last) };
}

function OpenOffer({ say, language, stay, state, offer, pending, failed, onAnswer }: {
  say: RedesignText;
  language: Language;
  stay: Stay;
  state: GuestStayChangeState;
  offer: StayOffer;
  pending: boolean;
  failed: boolean;
  onAnswer: (accept: boolean) => void;
}) {
  const [arrival, departure] = [parseStayDate(stay.checkIn), parseStayDate(stay.checkOut)];
  const money = (amount: number) => formatExtraPrice(language, amount, offer.currency);
  const samePeople = offer.adults === state.adults && offer.children === state.children;
  const people = (adults: number, children: number) => [
    adults === 1 ? say('adultsOne') : say('adultsMany', { n: adults }),
    ...(children > 0 ? [children === 1 ? say('childrenOne') : say('childrenMany', { n: children })] : []),
  ].join(', ');
  const side = (from: string, to: string, adults: number, children: number, total: number): ReactNode => {
    const nights = nightsBetween(from, to);
    return (
      <>
        <strong>{new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(noon(from), noon(to))}</strong>
        <span>{nights === 1 ? say('nightsOne') : say('nightsMany', { n: nights })}{samePeople ? '' : ` · ${people(adults, children)}`}</span>
        <b>{money(total)}</b>
      </>
    );
  };
  const difference = Math.round((offer.newTotal - offer.previousTotal) * 100) / 100;
  return (
    <section className="stay-card stay-content stay-offer" data-testid="stay-offer" aria-labelledby="stay-offer-title">
      <h2 id="stay-offer-title">{offerTitle(say, offer, arrival, departure)}</h2>
      <span className="stay-offer-until"><Clock aria-hidden="true" />{say('offerUntil', { date: offerDeadline(language, offer.expiresAt) })}</span>
      <dl className="stay-offer-sides">
        <div><dt>{say('offerNow')}</dt><dd>{side(arrival, departure, state.adults, state.children, offer.previousTotal)}</dd></div>
        <div data-new><dt>{say('offerNew')}</dt><dd>{side(offer.arrival, offer.departure, offer.adults, offer.children, offer.newTotal)}</dd></div>
      </dl>
      <p className="stay-offer-price">
        {difference === 0 ? say('offerSame') : say(difference > 0 ? 'offerMore' : 'offerLess', { amount: money(Math.abs(difference)) })}
      </p>
      <p>{say('offerUntouched')}</p>
      {failed && !pending && <p role="alert">{say('offerFailed')}</p>}
      <div className="stay-offer-actions">
        <button type="button" disabled={pending} onClick={() => onAnswer(false)}>{say('offerDecline')}</button>
        <button type="button" className="stay-action-primary" disabled={pending} onClick={() => onAnswer(true)}>{say(pending ? 'offerSending' : 'offerAccept')}</button>
      </div>
    </section>
  );
}

/** The e-mail of an offer opens the home of the portal: from there one step leads to it. */
export function StayOfferLink({ path, language, href }: { path: string; language: Language; href: string }) {
  const offer = useGuestStayChange(path).data?.offer;
  const say = redesignText(language);
  if (!offer) return null;
  return (
    <Link className="stay-card stay-offer-link" to={href} data-testid="stay-offer-link">
      <CalendarDays aria-hidden="true" />
      <span><strong>{say('offerTask')}</strong><small>{say('offerTaskHint', { date: offerDeadline(language, offer.expiresAt) })}</small></span>
      <ChevronRight aria-hidden="true" />
    </Link>
  );
}
