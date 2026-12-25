import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, MapPin, type LucideIcon } from 'lucide-react';
import type { Language } from './guest-host-extra-model';
import type { RedesignText } from './stay-redesign-copy';
import { StayPageHead } from './stay-page-head';

export interface StayBookingLink {
  key: string;
  href: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  tone: 'green' | 'blue' | 'amber' | 'orange';
  onClick?: () => void;
}

export function StayBooking({ say, language, stay, photo, backHref, links, note, lead, children }: {
  say: RedesignText;
  language: Language;
  stay: { propertyName: string; city: string; address: string | null; checkIn: string; checkOut: string; guests: number; bookingCode: string;
    agreedCheckInTime?: string | null; agreedCheckOutTime?: string | null };
  photo?: string;
  backHref: string;
  links: readonly StayBookingLink[];
  note?: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  const day = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00Z`)
    .toLocaleDateString(language, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const addressLine = [stay.address, stay.city].filter(Boolean).join(', ');
  return (
    <main className="sz-sub sb-page" data-testid="guest-stay-booking">
      <StayPageHead photo={photo} title={say('yourBooking')} subtitle={`${stay.propertyName} · ${stay.bookingCode}`} backHref={backHref} backLabel={say('back')} />
      <div className="sz-sub-body sb-body">
        <div className="sb-lead">{lead}</div>
        <section className="sb-summary" aria-label={say('yourBooking')}>
          <dl>
            <div><dt>{say('arrival')}</dt><dd><time dateTime={stay.checkIn.slice(0, 10)}>{day(stay.checkIn)}</time></dd>
              {stay.agreedCheckInTime && <dd className="sb-muted">{say('from', { time: stay.agreedCheckInTime })}</dd>}</div>
            <div><dt>{say('departure')}</dt><dd><time dateTime={stay.checkOut.slice(0, 10)}>{day(stay.checkOut)}</time></dd>
              {stay.agreedCheckOutTime && <dd className="sb-muted">{say('by', { time: stay.agreedCheckOutTime })}</dd>}</div>
            <div><dt>{say('guests')}</dt><dd>{stay.guests === 1 ? say('guestsOne') : say('guestsMany', { n: stay.guests })}</dd></div>
            <div><dt>{say('code')}</dt><dd>{stay.bookingCode}</dd></div>
          </dl>
          {addressLine && <p className="sb-address"><MapPin aria-hidden="true" />{addressLine}</p>}
        </section>

        <div className="sb-forms">{children}</div>

        <nav className="sb-menu" aria-labelledby="sb-menu-title">
          <h2 id="sb-menu-title">{say('manage')}</h2>
          <ul>
            {links.map((link) => (
              <li key={link.key} data-tone={link.tone}>
                <Link to={link.href} onClick={link.onClick}>
                  <span className="sb-icon"><link.icon aria-hidden="true" /></span>
                  <span className="sb-text"><strong>{link.label}</strong>{link.hint && <small>{link.hint}</small>}</span>
                  <ChevronRight aria-hidden="true" className="sb-chevron" />
                </Link>
              </li>
            ))}
          </ul>
          {note && <p className="sb-note">{note}</p>}
        </nav>
      </div>
    </main>
  );
}
