import { isAxiosError } from 'axios';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getHttpStatus, getProblemCode } from '@/lib/api-errors';
import { useDeleteSegment } from '@/queries/campaigns';
import type { Segment } from '@/types/campaign.types';
import { marketingErrorText } from './marketing-error';
import { isSegmentInUse } from './segment-usage';
import { SegmentUsageChips } from './segment-usage-chips';

interface DeleteGroupDialogProps {
  segment: Segment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (segment: Segment) => void;
}

const SEGMENT_IN_USE = 409;
const SEGMENT_SHARED = 'segment_shared';

export function DeleteGroupDialog({ segment, open, onOpenChange, onEdit }: DeleteGroupDialogProps) {
  const { t } = useTranslation();
  const remove = useDeleteSegment();
  // The list can be older than the server: a campaign written meanwhile makes the server refuse, and the way out is the same.
  // A group shared with homes the user does not manage is refused with the same status, but changing its rules is refused too.
  const shared = isAxiosError(remove.error) && getProblemCode(remove.error.response?.data) === SEGMENT_SHARED;
  const refused = getHttpStatus(remove.error) === SEGMENT_IN_USE && !shared;
  const inUse = isSegmentInUse(segment) || refused;
  const editable = segment.canEdit !== false && !shared;
  const name = segment.name;
  const reason = refused ? marketingErrorText(remove.error, t) : t('marketingHub.groups.delete.inUseText');

  const change = (value: boolean) => {
    if (!value && remove.isPending) return;
    if (!value) remove.reset();
    onOpenChange(value);
  };

  const editRules = () => {
    change(false);
    onEdit(segment);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent data-testid="group-delete-dialog">
        <DialogHeader>
          <span aria-hidden="true" className="mb-1 grid size-11 place-items-center rounded-xl bg-danger-soft text-danger-foreground">
            <Trash2 className="size-5" />
          </span>
          <DialogTitle className="break-words leading-snug">
            {inUse ? t('marketingHub.groups.delete.inUseTitle', { name }) : t('marketingHub.groups.delete.title', { name })}
          </DialogTitle>
          <DialogDescription data-testid="group-delete-reason">{inUse ? reason : t('marketingHub.groups.delete.text')}</DialogDescription>
        </DialogHeader>

        {inUse ? (
          <div className="space-y-3">
            <SegmentUsageChips segment={segment} />
            {editable ? <p className="text-sm text-foreground/80">{t('marketingHub.groups.delete.inUseHint')}</p> : null}
          </div>
        ) : null}

        {remove.isError && !refused ? (
          <Alert variant="danger" data-testid="group-delete-error">
            {marketingErrorText(remove.error, t, t('marketingHub.groups.delete.error'))}
          </Alert>
        ) : null}

        <DialogFooter className="gap-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={() => change(false)} disabled={remove.isPending}>
            {inUse || shared ? t('marketingHub.groups.delete.close') : t('marketingHub.groups.delete.cancel')}
          </Button>
          {inUse ? (
            editable ? (
              <Button type="button" onClick={editRules} data-testid="group-delete-edit">
                <Pencil aria-hidden="true" className="size-4" />
                {t('marketingHub.groups.delete.editRules')}
              </Button>
            ) : null
          ) : shared ? null : (
            <Button
              type="button"
              variant="destructive"
              loading={remove.isPending}
              onClick={() => remove.mutate(segment, { onSuccess: () => onOpenChange(false) })}
              data-testid="group-delete-confirm"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              {t('marketingHub.groups.delete.confirm')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
