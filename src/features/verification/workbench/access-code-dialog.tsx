import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check, Copy, Eye, EyeOff, KeyRound, Send } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import type { AccessCodeDelivery } from '@/types/verification.types';
import { useRevealAccessCode, useSendAccessCode } from '@/queries/verification';
import { copyTextToClipboard } from '@/lib/utils';
import { channelLabelKey } from './workbench-model';

export function CopyButton({ value }: { value: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await copyTextToClipboard(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => void copy()} data-testid="workbench-copy">
        {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
        {copied ? t('verification.workbench.copied') : t('verification.workbench.copy')}
      </Button>
      <span className="sr-only" role="status">{copied ? t('verification.workbench.copied') : ''}</span>
    </>
  );
}

export function AccessCodeDialog({
  bookingId,
  guestName,
  open,
  onOpenChange,
  delivery,
}: {
  bookingId: string;
  guestName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  delivery?: AccessCodeDelivery | null;
}) {
  const { t } = useTranslation();
  const send = useSendAccessCode();
  const reveal = useRevealAccessCode();
  const [code, setCode] = useState<string | null>(null);
  const shown = send.data ?? delivery;

  const close = (next: boolean) => {
    if (!next) {
      setCode(null);
      send.reset();
      reveal.reset();
    }
    onOpenChange(next);
  };

  const sendAgain = async () => {
    try {
      await send.mutateAsync(bookingId);
    } catch {
      // The mutation already told the operator why: the dialog stays open on the code they can still show.
    }
  };

  const showCode = async () => {
    try {
      setCode((await reveal.mutateAsync(bookingId)).code);
    } catch {
      setCode(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg" data-testid="access-code-dialog">
        <DialogHeader>
          <DialogTitle>{t('verification.workbench.code.title')}</DialogTitle>
          <DialogDescription>{t('verification.workbench.code.description', { name: guestName })}</DialogDescription>
        </DialogHeader>

        {shown?.status === 'sent' ? (
          <Alert variant="success" icon={Send} title={t('verification.workbench.code.sent')} data-testid="access-code-sent">
            <ul className="mt-1 list-disc pl-5">
              {shown.channels.map((channel) => (
                <li key={channel}>{t(channelLabelKey(channel))}</li>
              ))}
            </ul>
          </Alert>
        ) : shown?.status === 'no_channel' ? (
          <Alert variant="warning" icon={AlertTriangle} title={t('verification.workbench.code.noChannel')} data-testid="access-code-no-channel">
            {t('verification.workbench.code.noChannelHint')}
          </Alert>
        ) : null}

        <div className="space-y-3 rounded-lg border border-border/70 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <KeyRound aria-hidden="true" className="size-4" />
            {t('verification.workbench.code.manual')}
          </p>
          {code ? (
            <div className="flex flex-wrap items-center gap-3">
              <output className="rounded-md bg-muted px-3 py-2 font-mono text-2xl tracking-widest" data-testid="access-code-value">
                {code}
              </output>
              <CopyButton value={code} />
              <Button type="button" variant="ghost" size="sm" onClick={() => setCode(null)}>
                <EyeOff aria-hidden="true" className="size-4" />
                {t('verification.workbench.code.hide')}
              </Button>
            </div>
          ) : (
            <Button type="button" variant="outline" size="sm" loading={reveal.isPending} onClick={() => void showCode()}>
              <Eye aria-hidden="true" className="size-4" />
              {t('verification.workbench.code.reveal')}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">{t('verification.workbench.code.revealHint')}</p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" loading={send.isPending} onClick={() => void sendAgain()} data-testid="access-code-send">
            <Send aria-hidden="true" className="size-4" />
            {shown ? t('verification.workbench.code.sendAgain') : t('verification.workbench.code.send')}
          </Button>
          <Button type="button" onClick={() => close(false)}>{t('verification.workbench.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
