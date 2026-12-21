import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, MessageCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { useMessageGuest } from '@/queries/verification';
import { CopyButton } from './access-code-dialog';
import { channelLabelKey, MESSAGE_MAX_LENGTH } from './workbench-model';

interface GuestMessageProps {
  bookingId: string;
  guestName: string;
  propertyName: string;
  busy: boolean;
}

function GuestMessageForm({ bookingId, guestName, propertyName, onClose }: Omit<GuestMessageProps, 'busy'> & { onClose: () => void }) {
  const { t } = useTranslation();
  const send = useMessageGuest();
  const [text, setText] = useState(() => t('verification.workbench.message.template', { name: guestName, property: propertyName }));
  const [tried, setTried] = useState(false);
  const [sentOn, setSentOn] = useState<string[] | null>(null);

  const missing = text.trim() === '';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (missing || send.isPending) return;
    try {
      const result = await send.mutateAsync({ bookingId, text: text.trim() });
      setSentOn(result.channels);
    } catch {
      setSentOn(null);
    }
  };

  if (sentOn) {
    return (
      <div className="grid gap-4" data-testid="guest-message-result">
        <DialogHeader>
          <DialogTitle>{t('verification.workbench.message.title', { name: guestName })}</DialogTitle>
        </DialogHeader>
        {sentOn.length > 0 ? (
          <Alert
            variant="success"
            icon={CheckCircle2}
            title={t('verification.workbench.message.sentBy', { channels: sentOn.map((channel) => t(channelLabelKey(channel))).join(', ') })}
          />
        ) : (
          <>
            <Alert variant="warning" icon={AlertCircle} title={t('verification.workbench.message.noChannel')}>
              {t('verification.workbench.message.noChannelHint')}
            </Alert>
            <div className="flex flex-wrap items-start gap-2">
              <p className="min-w-0 flex-1 whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm" data-testid="guest-message-copy">{text.trim()}</p>
              <CopyButton value={text.trim()} />
            </div>
          </>
        )}
        <DialogFooter>
          <Button type="button" onClick={onClose}>{t('verification.workbench.close')}</Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4" data-testid="guest-message-form">
      <DialogHeader>
        <DialogTitle>{t('verification.workbench.message.title', { name: guestName })}</DialogTitle>
        <DialogDescription>{t('verification.workbench.message.description')}</DialogDescription>
      </DialogHeader>
      <Field
        label={t('verification.workbench.message.label')}
        hint={t('verification.workbench.message.hint')}
        counter={`${text.length}/${MESSAGE_MAX_LENGTH}`}
        error={tried && missing ? t('verification.workbench.message.required') : undefined}
      >
        <Textarea
          data-testid="guest-message-text"
          rows={6}
          maxLength={MESSAGE_MAX_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      {send.isError ? (
        <Alert variant="danger" icon={AlertCircle} title={getProblemMessage(send.error, t) ?? t('verification.workbench.message.failed')} />
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={send.isPending} onClick={onClose}>
          {t('verification.workbench.cancel')}
        </Button>
        <Button type="submit" loading={send.isPending} data-testid="guest-message-send">
          {t('verification.workbench.message.send')}
        </Button>
      </DialogFooter>
    </form>
  );
}

// The operator reaches the guest where the guest already talks to the host: the CasaZen chat of the booking and its WhatsApp conversations.
export function GuestMessageAction({ bookingId, guestName, propertyName, busy }: GuestMessageProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(true)} data-testid="workbench-message-guest">
        <MessageCircle aria-hidden="true" className="size-4" />
        {t('verification.workbench.message.open')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          {open ? (
            <GuestMessageForm bookingId={bookingId} guestName={guestName} propertyName={propertyName} onClose={() => setOpen(false)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
