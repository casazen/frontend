import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { MessageHubMessage } from '@/types';

export function MessageQuote({ author, message, children }: { author: string; message: Pick<MessageHubMessage, 'text' | 'sentAt' | 'attachment'>; children?: ReactNode }) {
  const { t, i18n } = useTranslation();
  return (
    <figure className="space-y-1.5 rounded-lg bg-muted px-3.5 py-3 text-sm" data-testid="panel-guest-message">
      <figcaption className="text-muted-foreground">{author} · {formatRomeDateTime(message.sentAt, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</figcaption>
      {message.text ? <blockquote className="text-base whitespace-pre-wrap wrap-anywhere">{t('panels.frame.quote', { text: message.text })}</blockquote> : null}
      {message.attachment ? <p>{t('panels.replies.attachment')}</p> : null}
      {children}
    </figure>
  );
}
