import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function ConfirmOkDialog({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className={DESK_DIALOG} data-testid="host-guarantee-confirm-dialog">
        <DialogHeader>
          <DialogTitle>{t('serviceGuarantee.confirmOk.title')}</DialogTitle>
          <DialogDescription>{t('serviceGuarantee.confirmOk.text')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {t('serviceGuarantee.confirmOk.back')}
          </Button>
          <Button onClick={onConfirm} disabled={busy} data-testid="host-guarantee-confirm-send">
            {t('serviceGuarantee.confirmOk.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
