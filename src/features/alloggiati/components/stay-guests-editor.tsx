import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getProblemMessage } from '@/lib/api-errors';
import { useAlloggiatiGuestSummary } from '@/queries/use-alloggiati';
import { StayGuestsEditDialog } from './stay-guests-edit-dialog';

interface StayGuestsEditorProps {
  bookingId: string;
  onClose: () => void;
  waitTestId?: string;
}

/**
 * «Modifica ospiti» of a stay opened from another page, over it: the guests are read when the form opens and let go when it closes (`gcTime: 0`: they hold
 * the documents). Render it next to the page and not inside one of its forms: the form has one of its own, and the events of a layer go up the tree of the page.
 */
export function StayGuestsEditor({ bookingId, onClose, waitTestId = 'stay-guests-editor-wait' }: StayGuestsEditorProps) {
  const { t } = useTranslation();
  const summary = useAlloggiatiGuestSummary(bookingId, { gcTime: 0 });
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  if (summary.data && !summary.isError) {
    return <StayGuestsEditDialog bookingId={bookingId} summary={summary.data} open onOpenChange={onOpenChange} />;
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent data-testid={waitTestId}>
        <DialogHeader>
          <DialogTitle>{t('alloggiati.editGuests.title')}</DialogTitle>
          <DialogDescription role={summary.isError ? 'alert' : 'status'}>
            {summary.isError ? (getProblemMessage(summary.error, t) ?? t('alloggiati.guestSummary.error')) : t('alloggiati.editGuests.loadingDocuments')}
          </DialogDescription>
        </DialogHeader>
        {summary.isError ? (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => void summary.refetch()}>
              {t('alloggiati.guestSummary.retry')}
            </Button>
            <Button type="button" onClick={onClose}>
              {t('shared.close')}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
