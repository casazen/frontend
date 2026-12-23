import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export const REJECT_REASON_MAX_LENGTH = 500;

export function RejectServiceRequestDialog({
  open,
  isPending,
  onCancel,
  onConfirm,
  mode = 'reject',
  about,
}: {
  open: boolean;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
  mode?: 'reject' | 'cancel';
  /** The request the answer is about, on one line under the title. */
  about?: string;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const trimmed = reason.trim();
  const cancelling = mode === 'cancel';

  const close = () => {
    setReason('');
    onCancel();
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && close()}>
      <DialogContent className={DESK_DIALOG} {...(about ? {} : { 'aria-describedby': 'reject-reason-hint' })} data-testid={cancelling ? 'cancel-dialog' : 'reject-dialog'}>
        <DialogHeader>
          <DialogTitle>{cancelling ? t('supplier.requests.cancel.title') : t('serviceRequest.reject')}</DialogTitle>
          {about ? <DialogDescription>{about}</DialogDescription> : null}
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor={cancelling ? 'cancel-reason' : 'reject-reason'}>
            {cancelling ? t('supplier.requests.cancel.reason') : t('serviceRequest.rejectReason')}
          </Label>
          <Textarea
            id={cancelling ? 'cancel-reason' : 'reject-reason'}
            value={reason}
            maxLength={REJECT_REASON_MAX_LENGTH}
            onChange={(e) => setReason(e.target.value)}
            aria-describedby="reject-reason-hint"
            data-testid={cancelling ? 'cancel-reason' : 'reject-reason'}
          />
          <p id="reject-reason-hint" className="text-xs text-muted-foreground">{t('supplier.requests.reject.hint')}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {cancelling ? t('supplier.requests.cancel.back') : t('supplier.requests.reject.cancel')}
          </Button>
          <Button
            variant="destructive"
            onClick={() => onConfirm(trimmed)}
            disabled={!trimmed || isPending}
            data-testid={cancelling ? 'cancel-confirm' : 'reject-confirm'}
          >
            {cancelling ? t('supplier.requests.cancel.confirm') : t('serviceRequest.reject')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
