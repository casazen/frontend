import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { StickyNote, X } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { NoticeBar } from '@/components/shared/notice-bar';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatDateTime } from '@/lib/utils';
import { useAddBookingNote, useBookingNotes, useDeleteBookingNote } from '@/queries/use-booking-workspace';
import type { StatusTone } from '@/lib/status-dictionary';
import type { Booking } from '@/types';
import { BOOKING_NOTE_AUDIENCES, type BookingNoteAudience } from '@/types/booking-workspace.types';
import { BookingReceivedNotes } from './booking-channel-notes';
import { BookingDocuments } from './booking-documents';

/** Notes per audience: staff, owner, cleaning. The notes the channel sent stay read-only beside them. */
export function BookingNotesTab({ booking }: { booking: Booking }) {
  const bookingId = booking.id;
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
    <div className="@container min-w-0" data-testid="booking-notes-tab">
      <div className="grid min-w-0 items-start gap-5 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <div className="min-w-0 space-y-5">
          {canWrite && (
            <InfoCard divided title={t('bookingWorkspace.notes.add')}>
              <form onSubmit={submit} className="space-y-3.5">
                <fieldset>
                  <legend className="mb-1.5 text-sm font-semibold">{t('bookingWorkspace.notes.audienceLabel')}</legend>
                  <div className="inline-flex max-w-full overflow-hidden max-md:flex rounded-md border border-[var(--stone-400)]">
                    {BOOKING_NOTE_AUDIENCES.map((value) => (
                      <label key={value} className="flex min-h-9 cursor-pointer items-center justify-center border-[var(--stone-400)] px-3 text-[0.8125rem] font-semibold not-first:border-s max-md:flex-1 has-checked:bg-(--ink-700) has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring pointer-coarse:min-h-11">
                        <input type="radio" name="booking-note-audience" value={value} checked={audience === value} onChange={() => setAudience(value)} className="sr-only" />
                        {t(`bookingWorkspace.notes.audience.${value}`)}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="-mt-1.5 text-xs text-muted-foreground" aria-live="polite">{t(`bookingWorkspace.notes.audienceHelp.${audience}`)}</p>
                <ul className="grid gap-x-4 gap-y-1.5 text-xs text-muted-foreground max-md:hidden @2xl:grid-cols-3">
                  {BOOKING_NOTE_AUDIENCES.map((value) => (
                    <li key={value}>
                      <b className="font-semibold text-foreground/80">{t(`bookingWorkspace.notes.audience.${value}`)}</b>: {t(`bookingWorkspace.notes.audienceWho.${value}`)}
                    </li>
                  ))}
                </ul>
                <div>
                  <Field label={t('bookingWorkspace.notes.text')}>
                    <Textarea value={text} maxLength={2000} rows={4} onChange={(event) => setText(event.target.value)} />
                  </Field>
                  <p className="mt-1.5 text-xs md:text-end font-medium tabular-nums text-muted-foreground">{text.length}/2000</p>
                </div>
                {error && (
                  <div>
                    <NoticeBar tone="danger">{error}</NoticeBar>
                    <p className="mt-1.5 text-xs text-muted-foreground">{t('bookingWorkspace.notes.textKept')}</p>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button type="submit" className="max-md:min-h-11 max-md:w-full" disabled={add.isPending || !text.trim()}>{t('bookingWorkspace.notes.save')}</Button>
                </div>
              </form>
            </InfoCard>
          )}
          <InfoCard divided title={t('bookingWorkspace.notes.title')}>
            {notes.isLoading && <Skeleton className="h-24 w-full" />}
            {notes.isError && <ErrorState bare title={t('bookingWorkspace.notes.loadError')} error={notes.error} onRetry={() => void notes.refetch()} />}
            {notes.data?.length === 0 && (
              <div className="flex flex-col items-center gap-1.5 px-6 py-6 text-center text-sm">
                <span aria-hidden="true" className="mb-1.5 flex size-10 items-center justify-center rounded-md bg-muted text-foreground/70"><StickyNote className="size-4" /></span>
                <p className="text-[0.9375rem] font-semibold">{t('bookingWorkspace.notes.empty')}</p>
                <p className="max-w-60 text-[0.8125rem] text-muted-foreground">{t('bookingWorkspace.notes.emptyHint')}</p>
              </div>
            )}
            {notes.data && notes.data.length > 0 && (
              <ul className="divide-y divide-[var(--stone-100)]">
                {notes.data.map((note) => {
                  return (
                    <li key={note.id} className="flex min-w-0 gap-3 py-4 text-sm first:pt-1 last:pb-1 md:items-center">
                      <StatusPill tone={AUDIENCE_TONE[note.audience]} className="shrink-0 max-md:hidden">{t(`bookingWorkspace.notes.audience.${note.audience}`)}</StatusPill>
                      <div className="min-w-0 flex-1">
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:hidden">{t(`bookingWorkspace.notes.audience.${note.audience}`)}</p>
                        <p className="whitespace-pre-line break-words max-md:text-[0.8125rem] md:font-semibold">{note.text}</p>
                        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{t('bookingWorkspace.notes.by', { name: note.authorName, date: formatDateTime(note.createdAt) })}</p>
                      </div>
                      {note.canEdit && (
                        <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0" onClick={() => remove.mutate(note.id)} disabled={remove.isPending}
                          aria-label={t('bookingWorkspace.notes.delete')} title={t('bookingWorkspace.notes.delete')}>
                          <X aria-hidden="true" className="size-4" />
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </InfoCard>
        </div>
        <div className="min-w-0 space-y-5">
          <BookingDocuments booking={booking} />
          <BookingReceivedNotes booking={booking} />
        </div>
      </div>
    </div>
  );
}

const AUDIENCE_TONE: Record<BookingNoteAudience, StatusTone> = { Staff: 'neutral', Cleaning: 'info', Owner: 'warning' };
