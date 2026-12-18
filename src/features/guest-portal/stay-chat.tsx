import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Bot, ChevronRight, Clock, DoorOpen, ExternalLink, KeyRound, LogIn, Phone, SendHorizontal, SquareParking, UserRound, Wifi, X } from 'lucide-react';
import { GUEST_MESSAGE_MAX_LENGTH, type GuestThreadMessage } from '@/types/guest-message.types';
import type { Language } from './guest-host-extra-model';
import { chatLabels, useGuestChat } from './use-guest-chat';
import type { guideFields, HouseGuide } from './house-guide-fields';
import { BrandMark, type StayRedesignBrand } from './stay-redesign';
import type { RedesignText } from './stay-redesign-copy';
import { StayPageHead } from './stay-page-head';
import './stay-chat.css';

type GuideField = (typeof guideFields)[number];

const QUICK: readonly [GuideField, typeof Wifi][] = [
  ['wifi', Wifi], ['arrival', LogIn], ['access', KeyRound], ['parking', SquareParking], ['checkInHours', Clock], ['checkOutHours', DoorOpen],
];

type From = 'guest' | 'host' | 'assistant' | 'automation';

const fromOf = (message: GuestThreadMessage): From => message.sender === 'Guest' ? 'guest'
  : message.origin === 'Assistant' ? 'assistant' : message.origin === 'Automation' ? 'automation' : 'host';

export function StayChat({ say, language, path, brand, photo, propertyName, backHref, guideHref, guide, guideLabels, channel }: {
  say: RedesignText;
  language: Language;
  path: string;
  brand: StayRedesignBrand;
  photo?: string;
  propertyName: string;
  backHref: string;
  guideHref: string;
  guide: HouseGuide;
  guideLabels: Record<GuideField, string>;
  channel?: { name: string; url: string };
}) {
  const who = chatLabels[language];
  const chat = useGuestChat(path, language);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const messages = chat.thread.data?.messages ?? [];
  const time = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' });
  const quick = QUICK.filter(([id]) => guide[id]?.trim());

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length]);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [chat.input]);

  const name = (from: From) => from === 'guest' ? who.guest : from === 'assistant' ? who.assistant : from === 'automation' ? who.automation : brand.name;
  const days = messages.map((message) => dayLabel(say, language, message.createdAt));

  return (
    <main className="sc-page sz-sub" data-testid="guest-stay-chat">
      <StayPageHead photo={photo} title={say('tabMessages')} subtitle={brand.name === propertyName ? say('chatWith', { name: brand.name }) : `${say('chatWith', { name: brand.name })} · ${propertyName}`}
        backHref={backHref} backLabel={say('back')} />

      <div className="sc-body">
        <section className="sc-panel" aria-labelledby="sc-host-name">
          <header className="sc-panel-head">
            <BrandMark brand={brand} />
            <div><strong id="sc-host-name">{brand.name}</strong><small>{brand.name === propertyName ? say('host') : `${say('host')} · ${propertyName}`}</small></div>
            {brand.phone && (
              <a href={`tel:${brand.phone.replace(/[^\d+]/g, '')}`} className="sc-call" aria-label={say('call', { name: brand.name })}><Phone aria-hidden="true" /></a>
            )}
          </header>

          {channel && (
            <a className="sc-ota" href={channel.url} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />{say('chatOta', { channel: channel.name })}
            </a>
          )}

          <div className="sc-log-wrap" ref={log}>
            {chat.thread.isPending && <p role="status" className="sc-note">{say('loading')}</p>}
            {chat.thread.isError && <p role="alert" className="sc-note">{say('failed')}</p>}
            {chat.thread.data && messages.length === 0 && (
              <div className="sc-empty">
                <BrandMark brand={brand} />
                <strong>{say('writeTo', { name: brand.name })}</strong>
                <p>{say('chatEmpty')}</p>
              </div>
            )}
            <ol className="sc-log" role="log">
              {messages.map((message, index) => {
                const from = fromOf(message);
                return [
                  days[index] !== days[index - 1] && <li key={`day-${message.id}`} className="sc-day"><span>{days[index]}</span></li>,
                  <li key={message.id} className="sc-message" data-from={from}>
                    {from !== 'guest' && (
                      <span className="sc-avatar" aria-hidden="true">
                        {from === 'host' ? <BrandMark brand={brand} /> : from === 'assistant' ? <Bot /> : <BellRing />}
                      </span>
                    )}
                    <div className="sc-bubble">
                      <span className="sc-who">{name(from)}</span>
                      <p>{message.text}</p>
                      <time dateTime={message.createdAt}>{time.format(new Date(message.createdAt))}</time>
                    </div>
                  </li>,
                ];
              })}
            </ol>
          </div>

          {chat.thread.data?.state === 'Closed' && <p className="sc-closed">{say('chatClosed')}</p>}
          {chat.thread.data?.state === 'Open' && (
            <form className="sc-composer" onSubmit={chat.submit}>
              {chat.requestHost ? (
                <p className="sc-handoff" role="status">
                  <UserRound aria-hidden="true" />{say('hostAsked')}
                  <button type="button" onClick={() => chat.askHost(false)} aria-label={say('undoHost')}><X aria-hidden="true" /></button>
                </p>
              ) : (
                <button type="button" className="sc-talk" disabled={chat.send.isPending} onClick={() => {
                  chat.askHost(true);
                  field.current?.focus();
                }}><UserRound aria-hidden="true" />{say('talkToHost')}</button>
              )}
              <div className="sc-input">
                <label htmlFor="sc-message" className="sr-only">{say('placeholder')}</label>
                <textarea ref={field} id="sc-message" rows={1} value={chat.input} maxLength={GUEST_MESSAGE_MAX_LENGTH} required
                  disabled={chat.send.isPending} placeholder={say('placeholder')}
                  onChange={(event) => chat.type(event.target.value)}
                  onKeyDown={(event) => {
                    // A phone keyboard needs Enter for new lines; with a physical keyboard Enter sends and Shift+Enter starts a new line.
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia?.('(pointer: fine)').matches) {
                      event.preventDefault();
                      chat.submit();
                    }
                  }} />
                <button type="submit" className="sc-send" aria-label={say('sendMessage')} disabled={!chat.input.trim() || chat.send.isPending}>
                  <SendHorizontal aria-hidden="true" />
                </button>
              </div>
              {chat.send.isError && <p role="alert" className="sc-error">{say('chatFailed')}</p>}
            </form>
          )}
        </section>

        {quick.length > 0 && (
          <aside className="sc-quick" aria-labelledby="sc-quick-title">
            <h2 id="sc-quick-title">{say('quickTitle')}</h2>
            <ul>
              {quick.map(([id, Icon]) => (
                <li key={id}>
                  <Link to={`${guideHref}#guide-${id}`}><span className="sc-quick-icon"><Icon aria-hidden="true" /></span>{guideLabels[id]}<ChevronRight aria-hidden="true" /></Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </main>
  );
}

function dayLabel(say: RedesignText, language: string, iso: string) {
  const key = (date: Date) => date.toLocaleDateString('sv-SE');
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (key(date) === key(today)) return say('today');
  if (key(date) === key(yesterday)) return say('yesterday');
  return date.toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long' });
}
