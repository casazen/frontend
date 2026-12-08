import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Images, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatRomeDateTime } from '@/lib/stay-dates';
import {
  useIdentityEvidence,
  useIdentityEvidencePicture,
  useRecordVerification,
  useRequestNewPhoto,
} from '@/queries/verification';
import type { IdentityEvidenceItem } from '@/types/verification.types';

const DOCUMENT_PORTRAIT = 'documentPortrait';

function documentFirst(items: IdentityEvidenceItem[]): IdentityEvidenceItem[] {
  return [...items].sort((a, b) => Number(b.kind === DOCUMENT_PORTRAIT) - Number(a.kind === DOCUMENT_PORTRAIT));
}

function latestExpiry(items: IdentityEvidenceItem[]): string | null {
  return items.reduce<string | null>((latest, item) => (latest === null || item.expiresAt > latest ? item.expiresAt : latest), null);
}

function EvidencePicture({ bookingId, item, label }: { bookingId: string; item: IdentityEvidenceItem; label: string }) {
  const { t } = useTranslation();
  const picture = useIdentityEvidencePicture(bookingId, item.id);
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!picture.data) return;
    const url = URL.createObjectURL(picture.data);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [picture.data]);

  return (
    <figure className="min-w-0 space-y-1.5" data-testid="identity-review-picture" data-kind={item.kind}>
      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-muted">
        {picture.data ? (
          <img ref={image} alt={label} className="size-full object-contain" />
        ) : picture.isError ? (
          <p className="p-3 text-center text-sm text-muted-foreground">{t('verification.review.pictureFailed')}</p>
        ) : (
          <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" />
        )}
      </div>
      <figcaption className="text-sm font-medium">{label}</figcaption>
    </figure>
  );
}

function IdentityReview({ bookingId, guestName, onDone }: { bookingId: string; guestName?: string; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const evidence = useIdentityEvidence(bookingId, true);
  const decide = useRecordVerification();
  const requestPhoto = useRequestNewPhoto();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const busy = decide.isPending || requestPhoto.isPending;

  const items = documentFirst(evidence.data ?? []);
  const expiry = latestExpiry(items);
  const documents = items.filter((item) => item.kind === DOCUMENT_PORTRAIT).length;
  const labelOf = (item: IdentityEvidenceItem, index: number) =>
    item.kind === DOCUMENT_PORTRAIT ? t('verification.review.document') : t('verification.review.selfie', { number: index - documents + 1 });

  const accept = () => {
    if (busy) return;
    decide.mutate({ bookingId, data: { outcome: true } }, { onSuccess: onDone });
  };
  const reject = () => {
    if (busy || !reason.trim()) return;
    decide.mutate({ bookingId, data: { outcome: false, note: reason.trim() } }, { onSuccess: onDone });
  };
  const askNewPhoto = () => {
    if (busy) return;
    requestPhoto.mutate(bookingId, { onSuccess: onDone });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('verification.review.title')}</DialogTitle>
        <DialogDescription>
          {guestName ? t('verification.review.descriptionNamed', { name: guestName }) : t('verification.review.description')}
        </DialogDescription>
      </DialogHeader>

      {evidence.isPending ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {t('verification.review.loading')}
        </p>
      ) : evidence.isError ? (
        <p className="text-sm text-destructive" role="alert" data-testid="identity-review-error">
          {t('verification.review.loadFailed')}
        </p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="identity-review-none">
          {t('verification.review.none')}
        </p>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="identity-review-pictures">
            {items.map((item, index) => (
              <EvidencePicture key={item.id} bookingId={bookingId} item={item} label={labelOf(item, index)} />
            ))}
          </div>
          {expiry ? (
            <p className="text-xs text-muted-foreground">
              {t('verification.review.expires', { date: formatRomeDateTime(expiry, i18n.language) })}
            </p>
          ) : null}
        </div>
      )}

      {rejecting ? (
        <div className="space-y-2">
          <Label htmlFor="identity-review-reason">{t('verification.review.reasonLabel')}</Label>
          <Textarea
            id="identity-review-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            required
            aria-required="true"
            aria-describedby="identity-review-reason-hint"
          />
          <p id="identity-review-reason-hint" className="text-xs text-muted-foreground">
            {t('verification.review.reasonHint')}
          </p>
        </div>
      ) : null}

      <DialogFooter className="gap-2">
        {rejecting ? (
          <>
            <Button variant="outline" onClick={() => setRejecting(false)} disabled={busy}>
              {t('shared.back')}
            </Button>
            <Button
              variant="destructive"
              onClick={reject}
              disabled={busy || !reason.trim()}
              loading={decide.isPending}
              data-testid="identity-review-confirm-reject"
            >
              {t('verification.dialog.confirmReject')}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={askNewPhoto} disabled={busy} loading={requestPhoto.isPending} data-testid="identity-review-request-photo">
              {t('verification.action.request_photo')}
            </Button>
            <Button variant="destructive" onClick={() => setRejecting(true)} disabled={busy} data-testid="identity-review-reject">
              {t('verification.review.reject')}
            </Button>
            <Button onClick={accept} disabled={busy} loading={decide.isPending} data-testid="identity-review-accept">
              {t('verification.review.accept')}
            </Button>
          </>
        )}
      </DialogFooter>
    </>
  );
}

export function IdentityReviewAction({ bookingId, guestName }: { bookingId: string; guestName?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="sm" className="min-h-11 md:min-h-0" onClick={() => setOpen(true)} data-testid="identity-review-open">
        <Images aria-hidden="true" className="size-4" />
        {t('verification.review.open')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl" data-testid="identity-review-dialog">
          <IdentityReview bookingId={bookingId} guestName={guestName} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
