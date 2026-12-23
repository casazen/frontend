import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Brush, Download, FileText, House, MessageSquare, NotebookPen, StickyNote, Trash2, Users, type LucideIcon } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatDateTime } from '@/lib/utils';
import { useAddBookingNote, useBookingNotes, useDeleteBookingNote } from '@/queries/use-booking-workspace';
import type { StatusTone } from '@/lib/status-dictionary';
import type { Booking } from '@/types';
import { BOOKING_NOTE_AUDIENCES, type BookingNoteAudience } from '@/types/booking-workspace.types';
import { BookingChannelNotes } from './booking-channel-notes';
import { useBookingSummaryPdf } from './use-booking-summary-pdf';

/** Notes per audience: staff, owner, cleaning. The notes the channel sent stay read-only beside them. */
export function BookingNotesTab({ booking }: { booking: Booking }) {
  const bookingId = booking.id;
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const notes = useBookingNotes(bookingId);
  const add = useAddBookingNote(bookingId);
  const remove = useDeleteBookingNote(bookingId);
  const pdf = useBookingSummaryPdf(bookingId, booking.bookingCode);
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
            <InfoCard divided icon={NotebookPen} title={t('bookingWorkspace.notes.add')}>
              <form onSubmit={submit} className="space-y-3.5">
                <Segmented
                  label={t('bookingWorkspace.notes.audienceLabel')}
                  value={audience}
                  onValueChange={setAudience}
                  options={BOOKING_NOTE_AUDIENCES.map((value) => ({ value, label: t(`bookingWorkspace.notes.audience.${value}`) }))}
                />
                <p className="text-[0.8125rem] text-muted-foreground">{t(`bookingWorkspace.notes.audienceHelp.${audience}`)}</p>
                <Field label={t('bookingWorkspace.notes.text')} counter={`${text.length}/2000`}>
                  <Textarea value={text} maxLength={2000} rows={4} onChange={(event) => setText(event.target.value)} />
                </Field>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="flex justify-end">
                  <Button type="submit" disabled={add.isPending || !text.trim()}>{t('bookingWorkspace.notes.save')}</Button>
                </div>
              </form>
            </InfoCard>
          )}
          <InfoCard divided icon={StickyNote} title={t('bookingWorkspace.notes.title')}>
            {notes.isLoading && <Skeleton className="h-24 w-full" />}
            {notes.isError && <ErrorState title={t('bookingWorkspace.notes.loadError')} error={notes.error} onRetry={() => void notes.refetch()} />}
            {notes.data?.length === 0 && (
              <div className="text-sm">
                <p className="font-medium">{t('bookingWorkspace.notes.empty')}</p>
                <p className="text-muted-foreground">{t('bookingWorkspace.notes.emptyHint')}</p>
              </div>
            )}
            {notes.data && notes.data.length > 0 && (
              <ul className="divide-y divide-[var(--stone-100)]">
                {notes.data.map((note) => {
                  const look = AUDIENCE_LOOK[note.audience];
                  return (
                    <li key={note.id} className="flex min-w-0 items-start gap-3 py-3 text-sm first:pt-0 last:pb-0">
                      <StatusPill tone={look.tone} icon={look.icon} className="mt-0.5 shrink-0">{t(`bookingWorkspace.notes.audience.${note.audience}`)}</StatusPill>
                      <div className="min-w-0 flex-1">
                        <p className="whitespace-pre-line break-words font-medium">{note.text}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{t('bookingWorkspace.notes.by', { name: note.authorName, date: formatDateTime(note.createdAt) })}</p>
                      </div>
                      {note.canEdit && (
                        <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0" onClick={() => remove.mutate(note.id)} disabled={remove.isPending}
                          aria-label={t('bookingWorkspace.notes.delete')}>
                          <Trash2 aria-hidden="true" className="size-4" />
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
          <InfoCard divided icon={FileText} title={t('bookingWorkspace.documents.title')} data-testid="booking-documents">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">{t('bookingWorkspace.documents.summary')}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{t('bookingWorkspace.documents.summaryHint')}</p>
              </div>
              <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => pdf.mutate()} disabled={pdf.isPending}
                aria-label={t('bookingWorkspace.documents.downloadSummary')} data-testid="booking-documents-summary">
                <Download aria-hidden="true" className="size-4" />{t('bookingWorkspace.documents.download')}
              </Button>
            </div>
          </InfoCard>
          <BookingChannelNotes booking={booking} inNotesTab />
          {booking.specialRequests && (
            <InfoCard divided icon={MessageSquare} title={t('booking.detail.specialRequests')}>
              <p className="whitespace-pre-line break-words text-sm">{booking.specialRequests}</p>
            </InfoCard>
          )}
        </div>
      </div>
    </div>
  );
}

const AUDIENCE_LOOK: Record<BookingNoteAudience, { tone: StatusTone; icon: LucideIcon }> = {
  Staff: { tone: 'neutral', icon: Users },
  Cleaning: { tone: 'info', icon: Brush },
  Owner: { tone: 'warning', icon: House },
};
