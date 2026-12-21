import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { useReopenVerification } from '@/queries/verification';
import { NOTE_MAX_LENGTH, NOTE_MIN_LENGTH } from './workbench-model';

function ReopenForm({ bookingId, guestName, onClose }: { bookingId: string; guestName: string; onClose: () => void }) {
  const { t } = useTranslation();
  const reopen = useReopenVerification();
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);

  const missing = note.trim().length < NOTE_MIN_LENGTH;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (missing || reopen.isPending) return;
    try {
      await reopen.mutateAsync({ bookingId, note: note.trim() });
      toast.success(t('verification.workbench.reopen.done'));
      onClose();
    } catch {
      return;
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4" data-testid="reopen-form">
      <DialogHeader>
        <DialogTitle>{t('verification.workbench.reopen.title', { name: guestName })}</DialogTitle>
        <DialogDescription>{t('verification.workbench.reopen.description')}</DialogDescription>
      </DialogHeader>
      <Field
        label={t('verification.workbench.reopen.label')}
        hint={t('verification.workbench.reopen.hint')}
        counter={`${note.length}/${NOTE_MAX_LENGTH}`}
        error={tried && missing ? t('verification.workbench.reopen.required') : undefined}
      >
        <Textarea data-testid="reopen-note" rows={4} maxLength={NOTE_MAX_LENGTH} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      {reopen.isError ? (
        <Alert variant="danger" icon={AlertCircle} title={getProblemMessage(reopen.error, t) ?? t('verification.workbench.reopen.failed')} />
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={reopen.isPending} onClick={onClose}>
          {t('verification.workbench.cancel')}
        </Button>
        <Button type="submit" loading={reopen.isPending} data-testid="reopen-submit">
          {t('verification.workbench.reopen.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
}

// A rejection stays open to a second look while the stay needs the verification: the case goes back to the queue and the reason to the register.
export function ReopenAction({ bookingId, guestName }: { bookingId: string; guestName: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} data-testid="workbench-reopen">
        <RotateCcw aria-hidden="true" className="size-4" />
        {t('verification.workbench.reopen.open')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          {open ? <ReopenForm bookingId={bookingId} guestName={guestName} onClose={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
