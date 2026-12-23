import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CircleCheck, Clock, FileSearch, Lock, Plus, UsersRound } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StayGuestsEditor } from '@/features/alloggiati/components/stay-guests-editor';
import { getHttpStatus } from '@/lib/api-errors';
import { getDocumentTypeLabel } from '@/lib/i18n-labels';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn, formatDate } from '@/lib/utils';
import { GUEST_SLOTS_KEY, useBookingGuestSlots } from '@/queries/use-booking-workspace';
import { NoteBox } from '../components/note-box';
import type { BookingGuestSlot, GuestSlotStatus } from '@/types/booking-workspace.types';

const STATUS_VIEW: Record<GuestSlotStatus, { tone: StatusTone; icon: typeof CircleCheck }> = {
  Empty: { tone: 'warning', icon: Clock },
  ToComplete: { tone: 'warning', icon: AlertTriangle },
  DocumentToVerify: { tone: 'info', icon: FileSearch },
  Complete: { tone: 'success', icon: CircleCheck },
};

const DOCUMENT_FIELDS = new Set(['documentType', 'documentNumber', 'documentIssuePlace']);

// Alloggiati asks the document of the guest who answers for the room only: the members of a family or a group travel on it.
const WITHOUT_DOCUMENT = new Set(['FamilyMember', 'GroupMember']);

function nameOf(slot: BookingGuestSlot): string {
  return [slot.firstName, slot.lastName].filter(Boolean).join(' ').trim();
}

/** One row per expected guest, filled or not: who is missing is seen at once and completed from here. Hidden when the server has no slots (404). */
export function BookingGuestSlotsSection({ bookingId, canEdit }: { bookingId: string; canEdit: boolean }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const slots = useBookingGuestSlots(bookingId);
  const [editing, setEditing] = useState(false);

  if (slots.isLoading) return <Skeleton className="h-40 w-full" />;
  if (slots.isError) {
    if (getHttpStatus(slots.error) === 404) return null;
    return <ErrorState title={t('bookingWorkspace.guestSlots.loadError')} error={slots.error} onRetry={() => void slots.refetch()} />;
  }
  if (!slots.data) return null;

  const { complete, slots: rows } = slots.data;
  const allComplete = rows.length > 0 && complete === rows.length;
  const closeEditor = () => {
    setEditing(false);
    void client.invalidateQueries({ queryKey: [GUEST_SLOTS_KEY, bookingId] });
  };

  return (
    <InfoCard divided icon={UsersRound} title={t('bookingWorkspace.guestSlots.title')} data-testid="booking-guest-slots" bodyClassName="@container gap-0 p-0 sm:p-0"
      aside={canEdit ? (
        <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => setEditing(true)} data-testid="booking-guest-slots-add">
          <Plus aria-hidden="true" className="size-4" />{t('bookingWorkspace.guestSlots.add')}
        </Button>
      ) : undefined}>
      <div className="px-4 py-3 text-sm sm:px-5">
        <p className="text-muted-foreground" data-testid="booking-guest-slots-summary">
          {t('bookingWorkspace.guestSlots.summary', { complete, count: rows.length })}
        </p>
        {allComplete && (
          <p className="mt-1 flex items-center gap-2 text-success-foreground" data-testid="booking-guest-slots-complete">
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />{t('bookingWorkspace.guestSlots.allComplete')}
          </p>
        )}
      </div>
      <div aria-hidden="true" className={cn('hidden border-y bg-[var(--stone-50)] px-5 py-2.5 text-xs font-semibold text-foreground/70 @3xl:grid', SLOT_COLUMNS)}>
        <span>{t('bookingWorkspace.guestSlots.columns.guest')}</span>
        {FACT_COLUMNS.map((column) => <span key={column}>{t(`bookingWorkspace.guestSlots.columns.${column}`)}</span>)}
        <span>{t('bookingWorkspace.guestSlots.columns.status')}</span>
      </div>
      <ul className="divide-y divide-[var(--stone-100)] @max-3xl:border-t">
        {rows.map((slot) => <SlotRow key={slot.position} slot={slot} canEdit={canEdit} onEdit={() => setEditing(true)} />)}
      </ul>
      <div className="border-t border-[var(--stone-100)] px-4 py-4 sm:px-5">
        <NoteBox icon={Lock} tone="info"><p className="text-[0.8125rem]">{t('bookingWorkspace.guestSlots.privacy')}</p></NoteBox>
      </div>
      {editing && <StayGuestsEditor bookingId={bookingId} onClose={closeEditor} />}
    </InfoCard>
  );
}

const FACT_COLUMNS = ['type', 'born', 'citizenship', 'document'] as const;
const SLOT_COLUMNS = 'grid-cols-[minmax(0,1.5fr)_minmax(0,0.6fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.5fr)] @3xl:items-center @3xl:gap-x-4';

function SlotRow({ slot, canEdit, onEdit }: { slot: BookingGuestSlot; canEdit: boolean; onEdit: () => void }) {
  const { t } = useTranslation();
  const name = nameOf(slot);
  const shown = name || t('bookingWorkspace.guestSlots.slot', { position: slot.position });
  const empty = slot.status === 'Empty';
  const view = STATUS_VIEW[slot.status];
  const subtitle = empty
    ? t('bookingWorkspace.guestSlots.expectedSlot')
    : [slot.type ? t(`alloggiati.guestKind.${slot.type}`) : '', slot.dataSource && slot.dataSource !== 'NotRecorded' ? t(`bookingWorkspace.guestSlots.source.${slot.dataSource}`) : '']
      .filter(Boolean).join(' · ');
  const documentMissing = empty || slot.missingFields.some((field) => DOCUMENT_FIELDS.has(field));
  const document = slot.documentType && slot.documentNumberMasked && !documentMissing
    ? `${getDocumentTypeLabel(slot.documentType, t)} ${slot.documentNumberMasked}`
    : slot.type && WITHOUT_DOCUMENT.has(slot.type) ? t('bookingWorkspace.guestSlots.documentNotRequired')
      : documentMissing ? t('bookingWorkspace.guestSlots.documentMissing') : '—';
  const missing = slot.status === 'ToComplete' && slot.missingFields.length > 0
    ? slot.missingFields.map((field) => t(`alloggiati.recordField.${field}`)).join(', ')
    : '';
  const facts: Record<(typeof FACT_COLUMNS)[number], string> = {
    type: slot.age === 'Unknown' ? '—' : t(`bookingWorkspace.guestSlots.age.${slot.age}`),
    born: slot.dateOfBirth ? formatDate(slot.dateOfBirth) : '—',
    citizenship: slot.citizenship || '—',
    document,
  };

  return (
    <li className={cn('px-4 py-3 sm:px-5', slot.status !== 'Complete' && 'bg-warning-soft/30')} data-testid={`booking-guest-slot-${slot.position}`} data-status={slot.status}>
      <div className={cn('flex min-w-0 flex-col gap-3 @3xl:grid', SLOT_COLUMNS)}>
        <div className="flex min-w-0 items-center gap-3">
          {name ? <Monogram name={name} className="size-9 rounded-full text-xs" />
            : <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed text-sm text-muted-foreground">{slot.position}</span>}
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{shown}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-sm @xl:grid-cols-4 @3xl:contents">
          {FACT_COLUMNS.map((column) => (
            <div key={column} className="min-w-0">
              <dt className="text-xs text-muted-foreground @3xl:sr-only">{t(`bookingWorkspace.guestSlots.columns.${column}`)}</dt>
              <dd className="break-words">{facts[column]}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={view.tone} icon={view.icon} data-testid={`booking-guest-slot-${slot.position}-status`}>
            {t(`bookingWorkspace.guestSlots.status.${slot.status}`)}
          </StatusPill>
          {canEdit && (
            <Button type="button" size="sm" variant={slot.status === 'Complete' ? 'ghost' : 'outline'} className="pointer-coarse:min-h-11"
              aria-label={t(slot.status === 'Complete' ? 'bookingWorkspace.guestSlots.openFor' : 'bookingWorkspace.guestSlots.completeFor', { name: shown })}
              onClick={onEdit} data-testid={`booking-guest-slot-${slot.position}-edit`}>
              {t(slot.status === 'Complete' ? 'bookingWorkspace.guestSlots.open' : 'bookingWorkspace.guestSlots.complete')}
            </Button>
          )}
        </div>
      </div>
      {missing && <p className="mt-2 text-xs text-warning-foreground" data-testid={`booking-guest-slot-${slot.position}-missing`}>{t('bookingWorkspace.guestSlots.missing', { fields: missing })}</p>}
    </li>
  );
}
