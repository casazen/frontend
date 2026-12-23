import { deskDay } from '@/lib/desk-when';
import { aboutRequest } from './request-model';
import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadServiceRequestPhoto } from '@/api/service-requests.api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { SupplierServiceRequest } from '@/types/service-request';
import { MAX_WORK_PHOTOS, useWorkProofDraft } from './use-work-proof-draft';
import { WorkProofSection } from './work-proof-section';

const hasReport = (notes: string) => (notes.match(/[\p{L}\p{Nd}]/gu)?.length ?? 0) >= 10;

interface Props {
  request: SupplierServiceRequest;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (notes?: string) => void;
}

export function CompleteDialog({ request, isPending, onCancel, onConfirm }: Props) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: (photo: File) => uploadServiceRequestPhoto(request.id, photo),
    onSuccess: () => client.invalidateQueries({ queryKey: ['supplier', 'inbox'] }),
  });
  const end = request.scheduledEnd ?? request.scheduledStart;
  const [now, setNow] = useState(() => Date.now());
  const early = end && Date.parse(end) > now;
  useEffect(() => {
    if (!early || !end) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(Date.parse(end) - now, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [early, end, now]);
  const proof = useWorkProofDraft(request);
  const hasPhoto = !proof && request.allowsPhotoInsteadOfReport && (upload.isSuccess || request.workPhotos?.some(
    (photo) => !request.scheduledStart || Date.parse(photo.uploadedAt) >= Date.parse(request.scheduledStart),
  ));
  const canAttach = !proof && request.allowsPhotoInsteadOfReport && !hasPhoto && (request.workPhotos?.length ?? 0) < MAX_WORK_PHOTOS;
  const valid = proof
    ? proof.status.missingPhotos === 0 && proof.status.missingBefore === 0 && (proof.status.openItems.length === 0 || hasReport(notes))
    : hasPhoto || file || hasReport(notes);
  const busy = isPending || upload.isPending || !!proof?.busy;
  const confirm = () => {
    const finish = () => onConfirm(notes.trim() || undefined);
    // Keep an uploaded photo on retry if the subsequent completion fails.
    if (file && !upload.isSuccess) upload.mutate(file, { onSuccess: finish });
    else finish();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className={cn(DESK_DIALOG, 'max-h-[90dvh] overflow-y-auto')}>
        <DialogHeader><DialogTitle>{t('supplier.requests.action.complete')}</DialogTitle><DialogDescription>{aboutRequest(request, t, i18n.language, deskDay)}</DialogDescription></DialogHeader>
        {early ? (
          <p>{t('supplier.requests.evidence.early', {
            when: new Date(end).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' }),
          })}</p>
        ) : (
          <div className="space-y-3">
            {proof && <WorkProofSection draft={proof} photos={request.workPhotos ?? []} disabled={busy} />}
            <Label htmlFor="completion-notes">{t('supplier.requests.evidence.report')}</Label>
            <Textarea id="completion-notes" disabled={busy} value={notes} onChange={(e) => setNotes(e.target.value)}
              maxLength={1000} aria-describedby="completion-help" />
            <p id="completion-help" className="text-xs text-muted-foreground">
              {proof ? t(proof.status.openItems.length > 0 ? 'supplier.requests.evidence.required' : 'workProof.supplier.reportOptional') : hasPhoto ? t('supplier.requests.evidence.attached') : canAttach ? t('supplier.requests.evidence.choice') : t('supplier.requests.evidence.required')}
            </p>
            {canAttach && (
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
                aria-label={t('supplier.requests.evidence.photo')}
                onChange={(event) => { upload.reset(); setFile(event.target.files?.[0] ?? null); }} />
            )}
            {upload.isError && <p role="alert">{t('supplier.requests.evidence.error')}</p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onCancel}>{t('supplier.requests.reject.cancel')}</Button>
          {!early && <Button disabled={busy || !valid} onClick={confirm} data-testid="completion-confirm">
            {t('supplier.requests.action.complete')}
          </Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
