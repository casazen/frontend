import { useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, MessageSquarePlus, Phone, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { messageHubApi } from '@/api/message-hub.api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { getProblemMessage } from '@/lib/api-errors';
import { messageThreadPath } from '@/lib/message-hub-routes';
import { invalidateMessageHubLists, MESSAGE_HUB_QUERY } from '@/queries/use-message-hub';
import { newIdempotencyKey } from '@/queries/use-thread-send';

export function StartWhatsAppChat() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const id = useId();
  const recipientField = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [senderId, setSenderId] = useState('');
  const [recipient, setRecipient] = useState('');
  const [key, setKey] = useState(newIdempotencyKey);
  const [invalid, setInvalid] = useState(false);
  const senders = useQuery({ queryKey: [MESSAGE_HUB_QUERY, 'whatsapp-senders'], queryFn: messageHubApi.whatsAppSenders });
  const available = senders.data ?? [];
  const sender = available.find(s => s.id === senderId) ?? available[0];
  const send = useMutation({
    mutationFn: ({ numberId, phone }: { numberId: string; phone: string }) => messageHubApi.startWhatsApp(numberId, phone, key),
    onSuccess: result => {
      invalidateMessageHubLists(cache);
      if (result.threadKey) {
        setOpen(false);
        setRecipient('');
        setKey(newIdempotencyKey());
        navigate(messageThreadPath(result.threadKey));
      }
    },
  });
  if (!sender) return null;
  function edit() {
    setKey(newIdempotencyKey());
    send.reset();
    setInvalid(false);
  }
  return (
    <Dialog open={open} onOpenChange={value => { if (!send.isPending) { setOpen(value); setInvalid(false); send.reset(); } }}>
      <DialogTrigger asChild><Button className="min-h-11"><MessageSquarePlus aria-hidden="true" className="size-4" />{t('messages.whatsApp.start')}</Button></DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-h-[90dvh] sm:max-w-md sm:overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-3 text-left">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success-soft text-success-foreground"><MessageCircle aria-hidden="true" className="size-5" /></span>
          {t('messages.whatsApp.start')}
        </DialogTitle></DialogHeader>
        <form className="space-y-5" noValidate onSubmit={event => {
          event.preventDefault();
          if (send.isPending) return;
          const phone = recipient.replace(/[\s().-]/g, '').replace(/^00/, '+');
          if (!/^\+[1-9]\d{4,14}$/.test(phone)) { setInvalid(true); recipientField.current?.focus(); return; }
          send.mutate({ numberId: sender.id, phone });
        }}>
          <div className="space-y-1.5">
            {available.length > 1 ? <>
              <label className="text-sm font-medium" htmlFor={id + '-sender'}>{t('messages.whatsApp.sender')}</label>
              <Select id={id + '-sender'} value={sender.id} className="min-h-11" disabled={send.isPending} onChange={e => { setSenderId(e.target.value); edit(); }}>
                {available.map(s => <option key={s.id} value={s.id}>{s.displayNumber}</option>)}
              </Select>
            </> : <div className="flex items-center gap-3 rounded-lg bg-muted/70 px-3 py-2">
              <Phone className="size-4 text-muted-foreground" aria-hidden="true" />
              <p><span className="block text-xs text-muted-foreground">{t('messages.whatsApp.sender')}</span><bdi className="text-sm font-semibold tabular-nums">{sender.displayNumber}</bdi></p>
            </div>}
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor={id}>{t('messages.whatsApp.recipient')}</label>
            <Input id={id} ref={recipientField} className="h-11" type="tel" autoComplete="off" dir="ltr" required placeholder="+39 333 123 4567" value={recipient}
              aria-invalid={invalid || undefined} aria-describedby={invalid ? id + '-error' : undefined}
              disabled={send.isPending} onChange={e => { setRecipient(e.target.value); edit(); }} />
            {invalid && <p id={id + '-error'} role="alert" className="text-sm text-destructive">{t('messages.whatsApp.invalidNumber')}</p>}
          </div>
          <div className="space-y-2 rounded-xl bg-muted/55 p-3.5">
            <p className="flex items-center gap-2 text-sm font-medium"><MessageCircle className="size-4 text-success-foreground" aria-hidden="true" />{t('messages.whatsApp.opening')}</p>
            <p className="ml-3 whitespace-pre-wrap rounded-xl rounded-tr-sm border border-success-border bg-success-soft px-3 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere]">{sender.openingText}</p>
          </div>
          {send.isError && <p role="alert" className="text-sm text-destructive">{getProblemMessage(send.error, t) ?? t('messages.problem.generic')}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            <DialogClose asChild><Button type="button" className="min-h-11" variant="ghost" disabled={send.isPending}>{t('common.cancel')}</Button></DialogClose>
            <Button type="submit" className="min-h-11" loading={send.isPending}><Send aria-hidden="true" className="size-4" />{t('messages.whatsApp.send')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
