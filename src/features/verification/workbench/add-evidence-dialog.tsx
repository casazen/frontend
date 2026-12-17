import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { FileText, Loader2, MessageCircle, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Segmented } from '@/components/ui/segmented';
import { Alert } from '@/components/ui/alert';
import type { IdentityEvidenceUploadKind, WhatsAppEvidenceCandidate } from '@/types/verification.types';
import { messageHubApi } from '@/api/message-hub.api';
import { useAddIdentityEvidence, useWhatsAppEvidenceCandidates, VERIFICATION_KEY } from '@/queries/verification';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { ACCEPTED_UPLOAD_TYPES, evidenceLabelKey, MAX_UPLOAD_BYTES, UPLOAD_KINDS } from './workbench-model';

type Origin = 'upload' | 'whatsapp';

function WhatsAppThumbnail({ candidate }: { candidate: WhatsAppEvidenceCandidate }) {
  const { t } = useTranslation();
  const media = useQuery({
    queryKey: [VERIFICATION_KEY, 'whatsapp-media', candidate.messageId],
    queryFn: () => messageHubApi.whatsAppMedia(`wa:${candidate.threadId}`, candidate.messageId),
    enabled: candidate.mediaKind === 'image',
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!media.data || !image.current) return;
    const url = URL.createObjectURL(media.data);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [media.data]);

  if (candidate.mediaKind !== 'image') {
    return <FileText aria-label={t('verification.workbench.evidence.whatsappDocument')} className="size-8 text-muted-foreground" />;
  }
  return media.data ? (
    <img ref={image} alt={t('verification.workbench.evidence.whatsappImage')} className="size-full object-cover" />
  ) : (
    <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" />
  );
}

export function AddEvidenceDialog({
  bookingId,
  whatsApp,
  open,
  onOpenChange,
}: {
  bookingId: string;
  whatsApp: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const add = useAddIdentityEvidence();
  const [origin, setOrigin] = useState<Origin>('upload');
  const [kind, setKind] = useState<IdentityEvidenceUploadKind>('documentFront');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const candidates = useWhatsAppEvidenceCandidates(bookingId, open && whatsApp && origin === 'whatsapp');
  const chosen = candidates.data?.find((candidate) => candidate.messageId === picked);

  const reset = () => {
    setFile(null);
    setFileError(null);
    setPicked(null);
    setOrigin('upload');
    add.reset();
  };

  const requestOpen = (next: boolean) => {
    if (!next && add.isPending) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const pickFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    setFile(null);
    setFileError(null);
    if (!next) return;
    if (next.size === 0 || next.size > MAX_UPLOAD_BYTES) {
      setFileError(t('verification.workbench.evidence.tooLarge'));
      return;
    }
    if (next.type && !ACCEPTED_UPLOAD_TYPES.split(',').includes(next.type)) {
      setFileError(t('verification.workbench.evidence.wrongType'));
      return;
    }
    setFile(next);
  };

  const canAdd = origin === 'upload' ? !!file : !!chosen;

  const submit = async () => {
    try {
      if (origin === 'upload' && file) await add.mutateAsync({ bookingId, kind, file });
      else if (chosen) await add.mutateAsync({ bookingId, kind, threadId: chosen.threadId, messageId: chosen.messageId });
      else return;
      reset();
      onOpenChange(false);
    } catch {
      // The mutation tells why; the operator can pick another file.
    }
  };

  return (
    <Dialog open={open} onOpenChange={requestOpen}>
      <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto" data-testid="add-evidence-dialog">
        <DialogHeader>
          <DialogTitle>{t('verification.workbench.evidence.title')}</DialogTitle>
          <DialogDescription>{t('verification.workbench.evidence.description')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="evidence-kind">{t('verification.workbench.evidence.kind')}</Label>
            <Select id="evidence-kind" value={kind} onChange={(event) => setKind(event.target.value as IdentityEvidenceUploadKind)}>
              {UPLOAD_KINDS.map((value) => (
                <option key={value} value={value}>{t(evidenceLabelKey(value))}</option>
              ))}
            </Select>
          </div>

          {whatsApp ? (
            <Segmented<Origin>
              label={t('verification.workbench.evidence.origin')}
              value={origin}
              onValueChange={setOrigin}
              options={[
                { value: 'upload', label: t('verification.workbench.evidence.fromDevice'), icon: Upload },
                { value: 'whatsapp', label: t('verification.workbench.evidence.fromWhatsApp'), icon: MessageCircle },
              ]}
            />
          ) : null}

          {origin === 'upload' ? (
            <div className="space-y-1.5">
              <Label htmlFor="evidence-file">{t('verification.workbench.evidence.file')}</Label>
              <Input
                id="evidence-file"
                type="file"
                accept={ACCEPTED_UPLOAD_TYPES}
                capture="environment"
                onChange={pickFile}
                aria-invalid={!!fileError || undefined}
                aria-describedby="evidence-file-hint"
              />
              <p id="evidence-file-hint" className={cn('text-xs', fileError ? 'text-destructive' : 'text-muted-foreground')}>
                {fileError ?? t('verification.workbench.evidence.fileHint')}
              </p>
            </div>
          ) : candidates.isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
              {t('verification.workbench.evidence.whatsappLoading')}
            </p>
          ) : candidates.isError ? (
            <Alert variant="danger" title={t('verification.workbench.evidence.whatsappFailed')} />
          ) : !candidates.data?.length ? (
            <Alert variant="info" title={t('verification.workbench.evidence.whatsappEmpty')}>
              {t('verification.workbench.evidence.whatsappEmptyHint')}
            </Alert>
          ) : (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{t('verification.workbench.evidence.whatsappPick')}</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {candidates.data.map((candidate) => (
                  <label
                    key={candidate.messageId}
                    className={cn(
                      'relative flex cursor-pointer flex-col gap-1 rounded-lg border p-1 text-xs focus-within:ring-2 focus-within:ring-ring',
                      picked === candidate.messageId ? 'border-primary ring-2 ring-primary' : 'border-border/70',
                    )}
                  >
                    <input
                      type="radio"
                      name="whatsapp-evidence"
                      className="sr-only"
                      checked={picked === candidate.messageId}
                      onChange={() => setPicked(candidate.messageId)}
                    />
                    <span className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">
                      <WhatsAppThumbnail candidate={candidate} />
                    </span>
                    <span className="truncate text-muted-foreground">{formatRomeDateTime(candidate.receivedAt, i18n.language)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <p className="text-xs text-muted-foreground">{t('verification.workbench.evidence.retention')}</p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={add.isPending} onClick={() => requestOpen(false)}>
            {t('verification.workbench.cancel')}
          </Button>
          <Button type="button" disabled={!canAdd} loading={add.isPending} onClick={() => void submit()} data-testid="add-evidence-submit">
            {t('verification.workbench.evidence.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
