import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatDateTime } from '@/lib/utils';
import { useAddBookingNote, useBookingNotes, useDeleteBookingNote } from '@/queries/use-booking-workspace';
import { BOOKING_NOTE_AUDIENCES, type BookingNoteAudience } from '@/types/booking-workspace.types';

/** Notes per audience: staff, owner, cleaning. The notes the channel sent stay read-only in Dettagli. */
export function BookingNotesTab({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const notes = useBookingNotes(bookingId);
  const add = useAddBookingNote(bookingId);
  const remove = useDeleteBookingNote(bookingId);
  const [audience, setAudience] = useState<BookingNoteAudience>('Staff');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    setError(null);
    try {
      await add.mutateAsync({ audience, text: text.trim() });
      setText('');
    } catch {
      setError(t('bookingWorkspace.notes.saveError'));
    }
  };

  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-testid="booking-notes-tab">
      {canWrite && (
        <form onSubmit={submit} className="space-y-3 rounded-xl border bg-card p-4">
          <h2 className="text-base font-semibold">{t('bookingWorkspace.notes.add')}</h2>
          <Segmented
            label={t('bookingWorkspace.notes.audienceLabel')}
            value={audience}
            onValueChange={setAudience}
            options={BOOKING_NOTE_AUDIENCES.map((value) => ({ value, label: t(`bookingWorkspace.notes.audience.${value}`) }))}
          />
          <p className="text-xs text-muted-foreground">{t(`bookingWorkspace.notes.audienceHelp.${audience}`)}</p>
          <Field label={t('bookingWorkspace.notes.text')} counter={`${text.length}/2000`}>
            <Textarea value={text} maxLength={2000} rows={4} onChange={(event) => setText(event.target.value)} />
          </Field>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={add.isPending || !text.trim()}>{t('bookingWorkspace.notes.save')}</Button>
        </form>
      )}
      <section className="min-w-0 space-y-3">
        <h2 className="text-base font-semibold">{t('bookingWorkspace.notes.title')}</h2>
        {notes.isLoading && <Skeleton className="h-24 w-full" />}
        {notes.isError && <ErrorState title={t('bookingWorkspace.notes.loadError')} error={notes.error} onRetry={() => void notes.refetch()} />}
        {notes.data?.length === 0 && <p className="text-sm text-muted-foreground">{t('bookingWorkspace.notes.empty')}</p>}
        <ul className="space-y-2">
          {notes.data?.map((note) => (
            <li key={note.id} className="rounded-lg border bg-card p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(`bookingWorkspace.notes.audience.${note.audience}`)}</span>
                {note.canEdit && (
                  <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => remove.mutate(note.id)} disabled={remove.isPending}
                    aria-label={t('bookingWorkspace.notes.delete')}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </div>
              <p className="mt-1 whitespace-pre-line break-words">{note.text}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t('bookingWorkspace.notes.by', { name: note.authorName, date: formatDateTime(note.createdAt) })}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
