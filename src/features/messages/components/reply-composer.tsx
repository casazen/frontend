import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { GUEST_MESSAGE_MAX_LENGTH, LISTING_LANGUAGES } from '@/types';
import { TemplatePicker } from './template-picker';
import { TranslateButton } from './translate-button';

const COUNTER_FROM = 1800;

const DEFAULT_GUEST_LANGUAGE = 'en';

interface ReplyComposerProps {
  threadKey: string;
  withChannelTemplates: boolean;
  value: string;
  onChange: (value: string) => void;
  onSend: (text: string) => void;
  busy: boolean;
  disabledReason?: string | null;
  contactDetailsAllowed: boolean;
  /** The page of a booking: the way out, the templates and the assistant above the text. */
  booking?: { channel: string; placeholder: string; language?: string; assistant: ReactNode };
}

/**
 * The box where the host answers a conversation (NF-63), the same for a conversation of a channel and a direct one: up to 2,000
 * characters, Enter sends and Shift+Enter starts a new line (on a touch screen Enter starts a new line and the button sends). The text is
 * emptied when it is handed to the send, which shows it as «sending» with its own retry and one `Idempotency-Key`; while a message is on its
 * way the button is off, so a second click never sends it twice. The templates and the translation of the draft sit beside the button; a
 * template is a draft the host edits, never a message that goes by itself. On a request before the booking, it says that contact details
 * and links cannot be sent (the refusal of the channel, if one comes, is shown on the message as that same sentence).
 */
export function ReplyComposer({ threadKey, withChannelTemplates, value, onChange, onSend, busy, disabledReason, contactDetailsAllowed, booking }: ReplyComposerProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const hintId = useId();
  const touch = useMediaQuery('(pointer: coarse)');
  const [guestLanguage, setGuestLanguage] = useState(() => booking?.language ?? DEFAULT_GUEST_LANGUAGE);
  const [notice, setNotice] = useState<string | null>(null);
  const isWhatsApp = threadKey.startsWith('wa:');
  const trimmed = value.trim();
  const blocked = Boolean(disabledReason);
  const canSend = trimmed.length > 0 && !blocked && !busy;

  const change = (next: string) => {
    setNotice(null);
    onChange(next);
  };

  const submit = () => {
    if (!canSend) return;
    onSend(trimmed);
  };

  const insert = (text: string) => {
    const next = trimmed ? `${value.trimEnd()}\n\n${text}` : text;
    if (next.length > GUEST_MESSAGE_MAX_LENGTH) {
      setNotice(t('messages.template.tooLong', { max: GUEST_MESSAGE_MAX_LENGTH }));
      return;
    }
    change(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || touch || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  const form = (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className={booking ? 'space-y-2.5 max-md:flex max-md:flex-wrap max-md:items-end max-md:gap-2 max-md:space-y-0' : 'space-y-2 rounded-2xl border bg-card p-3 shadow-sm focus-within:ring-2 focus-within:ring-ring sm:p-4'}
      data-testid="reply-composer"
      data-guide="reply"
    >
      <label htmlFor={fieldId} className={booking ? 'sr-only' : 'block text-sm font-semibold text-foreground'}>
        {t(isWhatsApp ? 'messages.whatsApp.reply' : 'messages.composer.label')}
      </label>
      <Textarea
        id={fieldId}
        value={value}
        onChange={(event) => change(event.target.value)}
        onKeyDown={onKeyDown}
        maxLength={GUEST_MESSAGE_MAX_LENGTH}
        rows={isWhatsApp ? 2 : 3}
        placeholder={booking ? booking.placeholder : t(isWhatsApp ? 'messages.whatsApp.reply' : 'messages.composer.placeholder')}
        aria-describedby={hintId}
        className={booking ? 'min-h-24 resize-y max-md:min-h-14 max-md:w-auto max-md:min-w-40 max-md:flex-1' : isWhatsApp ? 'min-h-14 resize-y border-transparent bg-transparent px-1 shadow-none' : 'min-h-20 resize-y border-transparent bg-transparent px-1 shadow-none'}
      />
      <div id={hintId} className={cn('space-y-1 text-xs text-muted-foreground empty:hidden', booking && 'max-md:order-last max-md:w-full')}>
        {blocked ? (
          <p role="status">{disabledReason}</p>
        ) : value.length >= COUNTER_FROM ? (
          <p>{t('messageThread.counter', { count: value.length, max: GUEST_MESSAGE_MAX_LENGTH })}</p>
        ) : touch ? null : (
          <p>{t('messageThread.enterHint')}</p>
        )}
        {!contactDetailsAllowed ? <p data-testid="reply-no-contacts">{t('messages.request.noContacts')}</p> : null}
        {notice ? <p role="status">{notice}</p> : null}
      </div>

      <div className={booking ? 'flex flex-wrap items-center gap-2' : 'flex flex-wrap items-center gap-2 border-t pt-3'}>
        {!isWhatsApp && <>
          {!booking && <TemplatePicker threadKey={threadKey} withChannelTemplates={withChannelTemplates} onInsert={insert} />}
          {(!booking || trimmed) && <Select
            size="sm"
            wrapperClassName="w-32 max-w-full"
            aria-label={t('messages.composer.language')}
            value={guestLanguage}
            onChange={(event) => setGuestLanguage(event.target.value)}
            data-testid="translate-language"
          >
            {LISTING_LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {t(`propertyWizard.descriptions.languages.${language}`)}
              </option>
            ))}
          </Select>}
          {trimmed ? (
            <TranslateButton threadKey={threadKey} source={{ text: trimmed }} targetLanguage={guestLanguage} label={t('messages.composer.translate')} onUse={change} />
          ) : null}
        </>}
        <Button type="submit" className="ml-auto" disabled={!canSend} data-testid="reply-send">
          <Send className="size-4" aria-hidden="true" />
          {t('messages.composer.send')}
        </Button>
      </div>
    </form>
  );
  if (!booking) return form;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${fieldId}-channel`} className="text-[0.8125rem] font-semibold">{t('messages.composer.sendWith')}</label>
          <Select id={`${fieldId}-channel`} size="sm" wrapperClassName="w-56 max-w-full max-md:w-auto max-md:flex-1" defaultValue={booking.channel}>
            <option value={booking.channel}>{booking.channel}</option>
          </Select>
          <TemplatePicker threadKey={threadKey} withChannelTemplates={withChannelTemplates} onInsert={insert} label={t('messages.composer.useTemplate')} />
          {booking.assistant}
        </div>
      {form}
    </div>
  );
}
