import { useRef, useState, type ChangeEvent } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Camera, Loader2, ScanLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { StayGuestsFormValues } from '@/features/checkin/schemas/checkin.schema';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useReadCheckInDocument } from '@/queries/use-checkin-wizard';
import type { DocumentReading } from '@/types/checkin-wizard.types';
import { ISSUE_FIELD_LABEL_KEYS, formValuesFromReading, mergeReading, type ReadableGuestField, type ReadingMerge } from '../wizard/lib/checkin-wizard-model';

const MAX_PHOTO_BYTES = 10_000_000;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];

interface ReadingReview {
  reading: DocumentReading;
  merge: ReadingMerge;
  read: Partial<Record<ReadableGuestField, string>>;
}

interface DocumentPhotoReaderProps {
  bookingId: string;
  form: UseFormReturn<StayGuestsFormValues>;
  index: number;
  /** The button stands among those of a heading and what it has to say goes below them. */
  inline?: boolean;
}

/**
 * The photo of the document of one guest (`capabilities.documentReading`): the server reads it (MRZ, then OCR) and the page fills the fields
 * that are still empty. A field the host already typed is never overwritten without asking. The photo is held only for the request: its
 * preview is revoked as soon as the reading ends, the mutation is reset, the file field is emptied, and nothing goes to the draft (the wizard
 * has none), to a storage or to a log.
 */
export function DocumentPhotoReader({ bookingId, form, index, inline = false }: DocumentPhotoReaderProps) {
  const { t } = useTranslation();
  const read = useReadCheckInDocument(bookingId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [review, setReview] = useState<ReadingReview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const field = (name: ReadableGuestField) => `guests.${index}.${name}` as const;

  const readPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setReview(null);
    if (!PHOTO_TYPES.includes(file.type)) {
      setProblem(t('checkin.wizard.documents.photoType'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setProblem(t('checkin.wizard.documents.photoTooLarge'));
      return;
    }

    setProblem(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    try {
      const reading = await read.mutateAsync({ photo: file, fileName: file.type === 'image/png' ? 'document.png' : 'document.jpg' });
      const values = formValuesFromReading(reading.fields);
      const current = form.getValues(`guests.${index}`);
      const merge = mergeReading(current, values);
      for (const name of merge.filled) form.setValue(field(name), values[name] ?? '', { shouldDirty: true });
      setReview({ reading, merge, read: values });
    } catch (error) {
      setProblem(getProblemMessage(error, t) ?? t('checkin.wizard.documents.readFailed'));
    } finally {
      URL.revokeObjectURL(url);
      setPreview(null);
      read.reset();
    }
  };

  const applyPhotoValues = () => {
    if (!review) return;
    for (const { field: name, read: value } of review.merge.conflicts) form.setValue(field(name), value, { shouldDirty: true });
    setReview({ ...review, merge: { ...review.merge, conflicts: [] } });
  };

  const keepTyped = () => {
    if (review) setReview({ ...review, merge: { ...review.merge, conflicts: [] } });
  };

  const nothingRead = review !== null && (review.reading.method === 'None' || review.reading.fields == null);

  return (
    <section className={inline ? 'contents [&>*:not(:first-child)]:order-last [&>*:not(:first-child)]:basis-full' : 'space-y-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 sm:p-5'} data-testid={`document-photo-${index}`}>
      <div className={cn('flex flex-wrap items-center justify-between gap-3', inline && 'contents')}>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          data-testid={`document-photo-${index}-input`}
          onChange={(event) => void readPhoto(event)}
        />
        <Button
          type="button"
          variant="outline"
          size={inline ? 'sm' : 'default'}
          className={inline ? 'pointer-coarse:min-h-11 max-md:grow' : undefined}
          disabled={read.isPending}
          onClick={() => fileInput.current?.click()}
          data-testid={`document-photo-${index}-button`}
        >
          {read.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : inline ? <ScanLine aria-hidden="true" className="size-4" /> : <Camera className="mr-2 h-4 w-4" aria-hidden="true" />}
          {t(inline ? 'bookingWorkspace.guestSlots.readDocument' : 'checkin.wizard.documents.photoButton')}
        </Button>
        {!inline && <p className="min-w-0 flex-1 text-sm text-muted-foreground">{t('checkin.wizard.documents.photoHint')}</p>}
      </div>

      {read.isPending && preview && (
        <div className="flex items-center gap-3" role="status" data-testid={`document-photo-${index}-reading`}>
          <img src={preview} alt={t('checkin.wizard.documents.photoAlt')} className="h-16 w-auto rounded border" />
          <span className="text-sm">{t('checkin.wizard.documents.reading')}</span>
        </div>
      )}

      {problem && (
        <p role="alert" className="text-sm text-destructive" data-testid={`document-photo-${index}-problem`}>
          {problem}
        </p>
      )}

      {nothingRead && (
        <Alert variant="info" data-testid={`document-photo-${index}-nothing`}>
          {t('checkin.wizard.documents.nothingRead')}
        </Alert>
      )}

      {review && !nothingRead && review.reading.requiresManualReview && (
        <Alert variant="warning" title={t('checkin.wizard.documents.checkTitle')} data-testid={`document-photo-${index}-check`}>
          {t('checkin.wizard.documents.checkText')}
        </Alert>
      )}

      {review && review.merge.filled.length > 0 && (
        <p className="text-sm" role="status" data-testid={`document-photo-${index}-filled`}>
          {t('checkin.wizard.documents.filled', {
            fields: review.merge.filled.map((name) => t(ISSUE_FIELD_LABEL_KEYS[name]).toLowerCase()).join(', '),
          })}
        </p>
      )}

      {review && review.merge.conflicts.length > 0 && (
        <Alert
          variant="info"
          title={t('checkin.wizard.documents.conflictTitle')}
          data-testid={`document-photo-${index}-conflicts`}
          action={
            <>
              <Button type="button" size="sm" onClick={applyPhotoValues} data-testid={`document-photo-${index}-use`}>
                {t('checkin.wizard.documents.usePhoto')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={keepTyped} data-testid={`document-photo-${index}-keep`}>
                {t('checkin.wizard.documents.keepTyped')}
              </Button>
            </>
          }
        >
          <ul className="list-disc space-y-0.5 pl-5">
            {review.merge.conflicts.map((conflict) => (
              <li key={conflict.field}>
                {t('checkin.wizard.documents.conflict', {
                  field: t(ISSUE_FIELD_LABEL_KEYS[conflict.field]),
                  typed: conflict.typed,
                  read: conflict.read,
                })}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </section>
  );
}
