import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { DISPUTE_PHOTO_MAX, SERVICE_DISPUTE_ASKS, SERVICE_DISPUTE_REASONS, type ServiceDisputeAsk } from '@/types/service-dispute';
import type { ServicePaymentTermTexts } from '@/queries/use-service-payment-terms';
import type { ServiceRequest } from '@/types/service-request';
import { attachedProof, attachedProofText } from '../lib/work-proof';
import { sortPickedPhotos, type PhotoFailure } from './dispute-photo-upload';
import { PhotoFailures, PhotoPickButton, PickedPhotos } from './dispute-photos';

const TEXT_MAX = 1000;

export interface ProblemReport {
  reason: string;
  text: string;
  ask: ServiceDisputeAsk | null;
  photos: File[];
}

interface ReportProblemDialogProps {
  request: ServiceRequest;
  deadline: string | null;
  terms: ServicePaymentTermTexts;
  withEvidence: boolean;
  busy: boolean;
  // Set once the report went but some photos did not: the dialog then shows only what is left to know.
  sentWithFailures: PhotoFailure[] | null;
  onCancel: () => void;
  onConfirm: (report: ProblemReport) => void;
}

export function ReportProblemDialog({ request, deadline, terms, withEvidence, busy, sentWithFailures, onCancel, onConfirm }: ReportProblemDialogProps) {
  const { t } = useTranslation();
  const textId = useId();
  const hintId = useId();
  const [reason, setReason] = useState<string | null>(null);
  const [ask, setAsk] = useState<ServiceDisputeAsk | null>(null);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [rejected, setRejected] = useState<PhotoFailure[]>([]);
  const [tried, setTried] = useState(false);
  const trimmed = text.trim();
  const textMissing = reason === 'other' && trimmed.length === 0;
  const textTooLong = trimmed.length > TEXT_MAX;
  const proof = attachedProof(request);

  const submit = () => {
    setTried(true);
    if (reason === null || textMissing || textTooLong) return;
    onConfirm({ reason, text: trimmed, ask: withEvidence ? ask : null, photos: withEvidence ? photos : [] });
  };

  const addPhotos = (files: File[]) => {
    const sorted = sortPickedPhotos(files, DISPUTE_PHOTO_MAX - photos.length, t);
    setPhotos([...photos, ...sorted.accepted]);
    setRejected(sorted.failures);
  };

  if (sentWithFailures) {
    return (
      <Dialog open onOpenChange={(open) => !open && onCancel()}>
        <DialogContent data-testid="host-guarantee-report-dialog" data-phase="sent">
          <DialogHeader>
            <DialogTitle>{t('serviceGuarantee.report.sentTitle')}</DialogTitle>
            <DialogDescription>{t('serviceGuarantee.report.sentPhotosFailed')}</DialogDescription>
          </DialogHeader>
          <PhotoFailures failures={sentWithFailures} testId="host-guarantee-report-photo-failures" />
          <DialogFooter>
            <Button onClick={onCancel} data-testid="host-guarantee-report-close">
              {t('serviceGuarantee.report.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto" data-testid="host-guarantee-report-dialog">
        <DialogHeader>
          <DialogTitle>{t('serviceGuarantee.report.title')}</DialogTitle>
          <DialogDescription>{t('serviceGuarantee.report.text', { reply: terms.supplierReply, close: terms.close })}</DialogDescription>
        </DialogHeader>
        {deadline ? <p className="text-sm text-muted-foreground">{t('serviceGuarantee.report.deadline', { when: deadline })}</p> : null}

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">{t('serviceGuarantee.report.reasonLegend')}</legend>
          {SERVICE_DISPUTE_REASONS.map((code) => (
            <label key={code} className="flex min-h-11 items-center gap-3 rounded-md border border-border px-3 py-2 text-sm has-[:checked]:border-primary">
              <input type="radio" name="host-problem-reason" value={code} checked={reason === code} onChange={() => setReason(code)} />
              <span>{t(`serviceDispute.reasons.${code}`)}</span>
            </label>
          ))}
          {tried && reason === null ? (
            <p role="alert" className="text-sm text-destructive">
              {t('serviceGuarantee.report.reasonRequired')}
            </p>
          ) : null}
        </fieldset>

        <div className="space-y-1">
          <label htmlFor={textId} className="text-sm font-medium">
            {t('serviceGuarantee.report.textLabel')}
          </label>
          <Textarea
            id={textId}
            rows={4}
            maxLength={TEXT_MAX + 200}
            value={text}
            aria-describedby={hintId}
            aria-invalid={tried && (textMissing || textTooLong) ? true : undefined}
            onChange={(event) => setText(event.target.value)}
            data-testid="host-guarantee-report-text"
          />
          <p id={hintId} className="text-xs text-muted-foreground">
            {t('serviceGuarantee.report.textHint')}
            {reason === 'other' ? ` ${t('serviceGuarantee.report.textHintOther')}` : ''}
          </p>
          {tried && (textMissing || textTooLong) ? (
            <p role="alert" className="text-sm text-destructive">
              {t(textTooLong ? 'serviceGuarantee.report.textTooLong' : 'serviceGuarantee.report.textRequired')}
            </p>
          ) : null}
        </div>

        {withEvidence ? (
          <fieldset className="space-y-2" data-testid="host-guarantee-report-ask">
            <legend className="mb-1 text-sm font-medium">{t('serviceGuarantee.report.askLegend')}</legend>
            {SERVICE_DISPUTE_ASKS.map((code) => (
              <label key={code} className="flex min-h-11 items-center gap-3 rounded-md border border-border px-3 py-2 text-sm has-[:checked]:border-primary">
                <input type="radio" name="host-problem-ask" value={code} checked={ask === code} onChange={() => setAsk(code)} />
                <span>{t(`serviceDispute.asks.${code}`)}</span>
              </label>
            ))}
          </fieldset>
        ) : null}

        {proof || withEvidence ? (
          <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-sm" data-testid="host-guarantee-report-proof">
            {proof ? (
              <>
                <p className="flex items-center gap-2 font-semibold">
                  <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-success-foreground" />
                  {t('serviceGuarantee.report.proofTitle')}
                </p>
                <p data-testid="host-guarantee-report-proof-summary">
                  {attachedProofText(proof, t, true)}. {t('serviceGuarantee.report.proofNothingToDo')}
                </p>
              </>
            ) : null}
            {withEvidence ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PhotoPickButton
                    label={t('serviceGuarantee.report.addPhoto')}
                    disabled={busy || photos.length >= DISPUTE_PHOTO_MAX}
                    onFiles={addPhotos}
                    testId="host-guarantee-report-photo"
                  />
                  <span className="text-xs text-muted-foreground">{t('serviceGuarantee.report.photoHint', { max: DISPUTE_PHOTO_MAX })}</span>
                </div>
                <PickedPhotos files={photos} onRemove={(index) => setPhotos(photos.filter((_, at) => at !== index))} testId="host-guarantee-report-photos" />
                <PhotoFailures failures={rejected} testId="host-guarantee-report-photo-rejected" />
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {t('serviceGuarantee.report.back')}
          </Button>
          <Button onClick={submit} loading={busy} disabled={busy} data-testid="host-guarantee-report-send">
            {t('serviceGuarantee.report.send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
