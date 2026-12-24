import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check, Copy, Eye, EyeOff, KeyRound, Send } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { StatusPill } from '@/components/shared/status/status-pill';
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

function useAccessCode(bookingId: string, delivery?: AccessCodeDelivery | null) {
  const send = useSendAccessCode();
  const reveal = useRevealAccessCode();
  const [code, setCode] = useState<string | null>(null);
  return {
    code,
    shown: send.data ?? delivery,
    sending: send.isPending,
    revealing: reveal.isPending,
    hide: () => setCode(null),
    reset: () => {
      setCode(null);
      send.reset();
      reveal.reset();
    },
    send: async () => {
      try {
        await send.mutateAsync(bookingId);
      } catch {
        // The mutation already told the operator why: the code can still be shown.
      }
    },
    reveal: async () => {
      try {
        setCode((await reveal.mutateAsync(bookingId)).code);
      } catch {
        setCode(null);
      }
    },
  };
}

function DeliveryOutcome({ delivery }: { delivery?: AccessCodeDelivery | null }) {
  const { t } = useTranslation();
  if (delivery?.status === 'sent')
    return (
      <Alert variant="success" icon={Send} title={t('verification.workbench.code.sent')} data-testid="access-code-sent">
        <ul className="mt-1 list-disc pl-5">
          {delivery.channels.map((channel) => (
            <li key={channel}>{t(channelLabelKey(channel))}</li>
          ))}
        </ul>
      </Alert>
    );
  if (delivery?.status === 'no_channel')
    return (
      <Alert variant="warning" icon={AlertTriangle} title={t('verification.workbench.code.noChannel')} data-testid="access-code-no-channel">
        {t('verification.workbench.code.noChannelHint')}
      </Alert>
    );
  return null;
}

function ShownCode({ code, onHide }: { code: string; onHide: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <output className="rounded-md bg-muted px-3 py-2 font-mono text-2xl tracking-widest" data-testid="access-code-value">
        {code}
      </output>
      <CopyButton value={code} />
      <Button type="button" variant="ghost" size="sm" onClick={onHide}>
        <EyeOff aria-hidden="true" className="size-4" />
        {t('verification.workbench.code.hide')}
      </Button>
    </div>
  );
}

export function AccessCodeCard({ bookingId, delivery }: { bookingId: string; delivery?: AccessCodeDelivery | null }) {
  const { t } = useTranslation();
  const access = useAccessCode(bookingId, delivery);
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4" aria-labelledby="access-code-card-title" data-testid="access-code-card">
      <div className="flex items-center justify-between gap-2">
        <h3 id="access-code-card-title" className="text-base font-semibold">{t('verification.workbench.code.title')}</h3>
        <StatusPill tone="info" icon={KeyRound}>{t('verification.workbench.code.ready')}</StatusPill>
      </div>
      <p className="text-sm">{t('verification.workbench.code.cardHint')}</p>
      <DeliveryOutcome delivery={access.shown} />
      {access.code ? <ShownCode code={access.code} onHide={access.hide} /> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="button" className="min-h-11" loading={access.sending} onClick={() => void access.send()} data-testid="access-code-send">
          <Send aria-hidden="true" className="size-4" />
          {access.shown ? t('verification.workbench.code.sendAgain') : t('verification.workbench.code.send')}
        </Button>
        {access.code ? null : (
          <Button type="button" variant="outline" className="min-h-11" loading={access.revealing} onClick={() => void access.reveal()} data-testid="access-code-reveal">
            <Eye aria-hidden="true" className="size-4" />
            {t('verification.workbench.code.reveal')}
          </Button>
        )}
      </div>
    </section>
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
  const access = useAccessCode(bookingId, delivery);
  const close = (next: boolean) => {
    if (!next) access.reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg" data-testid="access-code-dialog">
        <DialogHeader>
          <DialogTitle>{t('verification.workbench.code.title')}</DialogTitle>
          <DialogDescription>{t('verification.workbench.code.description', { name: guestName })}</DialogDescription>
        </DialogHeader>

        <DeliveryOutcome delivery={access.shown} />

        <div className="space-y-3 rounded-lg border border-border/70 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <KeyRound aria-hidden="true" className="size-4" />
            {t('verification.workbench.code.manual')}
          </p>
          {access.code ? (
            <ShownCode code={access.code} onHide={access.hide} />
          ) : (
            <Button type="button" variant="outline" size="sm" loading={access.revealing} onClick={() => void access.reveal()}>
              <Eye aria-hidden="true" className="size-4" />
              {t('verification.workbench.code.reveal')}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">{t('verification.workbench.code.revealHint')}</p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" loading={access.sending} onClick={() => void access.send()} data-testid="access-code-send">
            <Send aria-hidden="true" className="size-4" />
            {access.shown ? t('verification.workbench.code.sendAgain') : t('verification.workbench.code.send')}
          </Button>
          <Button type="button" onClick={() => close(false)}>{t('verification.workbench.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
