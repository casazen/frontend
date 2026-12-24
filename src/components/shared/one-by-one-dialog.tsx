import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { OneByOneRun } from '@/hooks/use-one-by-one';

interface OneByOneDialogProps<T> {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
  run: OneByOneRun<T> | null;
  title: string;
  description: string;
  confirmLabel: string;
  children?: ReactNode;
  summary: (run: OneByOneRun<T>) => string;
  stoppedNote?: string;
  labelOf: (item: T) => string;
  reasonOf: (error: unknown) => string;
}

export function OneByOneDialog<T>({ open, onClose, onStart, run, title, description, confirmLabel, children, summary, stoppedNote, labelOf, reasonOf }: OneByOneDialogProps<T>) {
  const { t } = useTranslation();
  // The confirmation closes itself once confirmed: here it gives way to the progress instead.
  const confirmed = useRef(false);
  if (!run) {
    return (
      <ConfirmationDialog
        open={open}
        onOpenChange={() => {
          if (confirmed.current) confirmed.current = false;
          else onClose();
        }}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        onConfirm={() => {
          confirmed.current = true;
          onStart();
        }}
      >
        {children}
      </ConfirmationDialog>
    );
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && run.finished && onClose()}>
      <DialogContent data-testid="one-by-one-dialog">
        <DialogHeader>
          <DialogTitle>{confirmLabel}</DialogTitle>
          <DialogDescription role="status">
            {run.finished ? summary(run) : t('alloggiatiPage.send.progress', { current: run.current, total: run.total })}
          </DialogDescription>
        </DialogHeader>
        {run.stopped && stoppedNote ? <p className="text-sm font-medium text-destructive">{stoppedNote}</p> : null}
        {run.failures.length > 0 ? (
          <section aria-label={t('alloggiatiPage.send.failures')} className="space-y-2">
            <h3 className="text-sm font-semibold">{t('alloggiatiPage.send.failures')}</h3>
            <ul className="max-h-72 space-y-2 overflow-y-auto">
              {run.failures.map(({ item, error }) => (
                <li key={labelOf(item)} className="rounded-md border border-border p-3 text-sm">
                  <p className="break-words font-medium">{labelOf(item)}</p>
                  <p className="mt-0.5 break-words text-foreground/70">{reasonOf(error)}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <DialogFooter>
          <Button type="button" disabled={!run.finished} onClick={onClose}>{t('fiscalDocuments.batch.result.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
