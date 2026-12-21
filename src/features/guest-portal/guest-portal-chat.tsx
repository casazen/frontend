import { useRef } from 'react';
import { channelLabels, chatLabels, useGuestChat } from './use-guest-chat';

interface Labels {
  message: string;
  send: string;
  loading: string;
  failed: string;
  empty: string;
  closed: string;
}

interface GuestPortalChatProps {
  path: string;
  language: keyof typeof chatLabels;
  labels: Labels;
  isOta: boolean;
  channel?: { name: string; url: string };
}

export function GuestPortalChat({ path, language, labels, isOta, channel }: GuestPortalChatProps) {
  const copy = chatLabels[language];
  const time = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: 'numeric' });
  const messageField = useRef<HTMLTextAreaElement>(null);
  const { thread, send, input, requestHost, type, askHost, submit } = useGuestChat(path, language);

  return (
    <section className="stay-card stay-content">
      {isOta && channel && (
        <p><a href={channel.url} rel="noreferrer">{channelLabels[language].open.replace('{channel}', channel.name)}</a></p>
      )}
      {isOta && <h2>{channelLabels[language].local}</h2>}
      {thread.isPending && <p role="status">{labels.loading}</p>}
      {(thread.isError || send.isError) && <p role="alert">{labels.failed}</p>}
      {thread.data?.messages.length === 0 && <p>{labels.empty}</p>}
      <ul className="stay-chat" role="log">
        {thread.data?.messages.map((message) => (
          <li key={message.id} data-sender={message.sender}>
            <div className="stay-chat-meta">
              <strong>{message.sender === 'Guest' ? copy.guest
                : message.origin === 'Assistant' ? copy.assistant
                : message.origin === 'Automation' ? copy.automation : copy.host}</strong>
              <time dateTime={message.createdAt}>{time.format(new Date(message.createdAt))}</time>
            </div>
            {message.text}
          </li>
        ))}
      </ul>
      {thread.data?.state === 'Closed' && <p>{labels.closed}</p>}
      {thread.data?.state === 'Open' && (
        <form onSubmit={submit} className="stay-chat-form">
          <label htmlFor="stay-message">{requestHost ? copy.handoff : labels.message}</label>
          <textarea ref={messageField} id="stay-message" value={input} maxLength={2000} required disabled={send.isPending}
            onChange={(event) => type(event.target.value)} />
          {!requestHost && (
            <button type="button" disabled={send.isPending} onClick={() => {
              askHost(true);
              messageField.current?.focus();
            }}>{copy.handoff}</button>
          )}
          <button type="submit" disabled={!input.trim() || send.isPending}>{labels.send}</button>
        </form>
      )}
    </section>
  );
}
