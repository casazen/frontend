import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AdminBillingApi } from '@/api/admin-billing.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus, getProblemMessage, isTransientRequestError } from '@/lib/api-errors';

export type SdiAction = 'submit' | 'manual';

type Props = {
  invoiceId: string;
  description: string;
  action: SdiAction;
  onClose: () => void;
};

class InvalidXmlFile extends Error {}

async function readXml(file: File | null) {
  if (!file || !/\.xml$/i.test(file.name) || file.size === 0 || file.size > 1_048_576) throw new InvalidXmlFile();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new InvalidXmlFile();
  }
}

export function SdiActionDialog({ invoiceId, description, action, onClose }: Props) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { flags } = useFeatureFlags();
  const [confirmed, setConfirmed] = useState(false);
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const manual = action === 'manual';

  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async () => manual
      ? AdminBillingApi.markIssued(invoiceId, reference.trim())
      : AdminBillingApi.submit(invoiceId, await readXml(file)),
    onSuccess: (updated) => {
      if (updated.sdiStatus === (manual ? 'manual_issued' : 'submitted')) {
        toast.success(t(manual ? 'admin.billing.registered' : 'admin.billing.submittedHint'));
      } else {
        toast.error(t('admin.billing.failed'));
      }
      onClose();
    },
    onError: () => setConfirmed(false),
    onSettled: (_, error) => {
      if (error instanceof InvalidXmlFile) return;
      void client.invalidateQueries({ queryKey: ['admin', 'platform-invoices'] });
      void client.invalidateQueries({ queryKey: ['admin', 'overview'] });
      void client.invalidateQueries({ queryKey: ['platform-fiscal'] });
      if (getHttpStatus(error) === 409) void client.invalidateQueries({ queryKey: ['admin', 'sdi-config'] });
    },
  });
  // A lost response may follow a completed send. Require a fresh look at the queue before another attempt.
  const unknownOutcome = isTransientRequestError(mutation.error);
  const blocked = unknownOutcome || getHttpStatus(mutation.error) === 409;
  const canConfirm = confirmed && !blocked && (manual ? Boolean(reference.trim()) : Boolean(file));
  const fileError = mutation.error instanceof InvalidXmlFile;
  const message = (unknownOutcome ? undefined : getProblemMessage(mutation.error, t)) ?? t('admin.billing.unknownResult');
  function reset() {
    setConfirmed(false);
    mutation.reset();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="sm:max-h-[90dvh] sm:overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(manual ? (flags.platformFiscalAutomation ? 'admin.billing.reconcile' : 'admin.billing.manual') : 'admin.billing.submit')}</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">
            {description}
          </DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (canConfirm && !mutation.isPending) mutation.mutate();
          }}
        >
          {manual ? (
            <Field label={t('admin.billing.reference')} hint={t('admin.billing.manualHint')}>
              <Input
                value={reference}
                onChange={(event) => { setReference(event.target.value); reset(); }}
                required
                maxLength={255}
                disabled={blocked || mutation.isPending}
              />
            </Field>
          ) : (
            <Field label={t('admin.billing.xml')} hint={t('admin.billing.xmlHint')} error={fileError ? t('admin.billing.xmlError') : undefined}>
              <Input
                type="file"
                accept=".xml,application/xml,text/xml"
                required
                disabled={blocked || mutation.isPending}
                onChange={(event) => { setFile(event.target.files?.[0] ?? null); reset(); }}
              />
            </Field>
          )}
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 accent-primary"
              checked={confirmed}
              required
              disabled={blocked || mutation.isPending}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            {t(manual ? 'admin.billing.confirmManual' : 'admin.billing.confirmSubmit')}
          </label>
          {mutation.isError && !fileError && <Alert variant="danger">{message}</Alert>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={!canConfirm} loading={mutation.isPending}>
              {t(manual ? 'admin.billing.register' : 'admin.billing.confirmSend')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
