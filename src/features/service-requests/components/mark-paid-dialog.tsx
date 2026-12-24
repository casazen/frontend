import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { cn } from '@/lib/utils';
import type { ServiceRequest } from '@/types/service-request';
import { hasWorkProof } from '../lib/work-proof';
import { WorkProofReview } from '../lib/work-proof-review';

export function MarkPaidDialog({
  request,
  isPending,
  onCancel,
  onConfirm,
}: {
  request: ServiceRequest;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const [checked, setChecked] = useState(false);
  const checkId = useId();
  const category = getServiceCategoryLabel(request.category, t);

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onCancel()}>
      <DialogContent className={cn(DESK_DIALOG, 'max-h-[90vh] overflow-y-auto')} data-testid="mark-paid-dialog">
        <DialogHeader>
          <DialogTitle>{t('serviceRequest.markPaidDialog.title')}</DialogTitle>
          <DialogDescription>
            {request.supplierName
              ? t('serviceRequest.markPaidDialog.description', { supplier: request.supplierName, category })
              : t('serviceRequest.markPaidDialog.descriptionNoSupplier', { category })}
          </DialogDescription>
        </DialogHeader>
        <section className="space-y-1.5" data-testid="mark-paid-proof">
          <h3 className="text-sm font-semibold">{t('workProof.checkBeforePaying')}</h3>
          <WorkProofReview request={request} testId="mark-paid-photos" />
        </section>
        <label htmlFor={checkId} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox id={checkId} checked={checked} onCheckedChange={(value) => setChecked(value === true)} disabled={isPending} data-testid="mark-paid-checked" />
          {t(hasWorkProof(request) ? 'workProof.checked' : 'workProof.missing.payAnyway')}
        </label>
        <p className="text-sm text-muted-foreground" data-testid="mark-paid-warning">
          {t('serviceRequest.markPaidDialog.irreversible')}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isPending} data-testid="mark-paid-cancel">
            {t('serviceRequest.markPaidDialog.cancel')}
          </Button>
          <Button onClick={onConfirm} disabled={isPending || !checked} data-testid="mark-paid-confirm">
            {t('serviceRequest.markPaidDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
