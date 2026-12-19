import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CircleCheck, Clock, FileSearch, Plus } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { StayGuestsEditor } from '@/features/alloggiati/components/stay-guests-editor';
import { getHttpStatus } from '@/lib/api-errors';
import { getDocumentTypeLabel } from '@/lib/i18n-labels';
import type { StatusTone } from '@/lib/status-dictionary';
import { formatDate } from '@/lib/utils';
import { GUEST_SLOTS_KEY, useBookingGuestSlots } from '@/queries/use-booking-workspace';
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
    <section className="min-w-0 rounded-xl border bg-card p-4" aria-labelledby="booking-guest-slots-title" data-testid="booking-guest-slots">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 id="booking-guest-slots-title" className="font-semibold">{t('bookingWorkspace.guestSlots.title')}</h2>
          <p className="text-sm text-muted-foreground" data-testid="booking-guest-slots-summary">
            {t('bookingWorkspace.guestSlots.summary', { complete, count: rows.length })}
          </p>
        </div>
        {canEdit && (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setEditing(true)} data-testid="booking-guest-slots-add">
            <Plus aria-hidden="true" />{t('bookingWorkspace.guestSlots.add')}
          </Button>
        )}
      </div>
      {allComplete && (
        <p className="mt-3 flex items-center gap-2 text-sm text-success-foreground" data-testid="booking-guest-slots-complete">
          <CircleCheck aria-hidden="true" className="size-4 shrink-0" />{t('bookingWorkspace.guestSlots.allComplete')}
        </p>
      )}
      <ul className="mt-3 divide-y">
        {rows.map((slot) => <SlotRow key={slot.position} slot={slot} canEdit={canEdit} onEdit={() => setEditing(true)} />)}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">{t('bookingWorkspace.guestSlots.privacy')}</p>
      {editing && <StayGuestsEditor bookingId={bookingId} onClose={closeEditor} />}
    </section>
  );
}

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
  const facts = [
    { label: t('bookingWorkspace.guestSlots.columns.type'), value: slot.age === 'Unknown' ? '—' : t(`bookingWorkspace.guestSlots.age.${slot.age}`) },
    { label: t('bookingWorkspace.guestSlots.columns.born'), value: slot.dateOfBirth ? formatDate(slot.dateOfBirth) : '—' },
    { label: t('bookingWorkspace.guestSlots.columns.citizenship'), value: slot.citizenship || '—' },
    { label: t('bookingWorkspace.guestSlots.columns.document'), value: document },
  ];

  return (
    <li className="@container py-3" data-testid={`booking-guest-slot-${slot.position}`} data-status={slot.status}>
      <div className="grid min-w-0 gap-3 @3xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] @3xl:items-center">
        <div className="flex min-w-0 items-center gap-3">
          {name ? <Monogram name={name} className="size-10 rounded-full" />
            : <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full border border-dashed text-sm text-muted-foreground">{slot.position}</span>}
          <div className="min-w-0">
            <p className="break-words font-medium">{shown}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-sm @xl:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="break-words">{fact.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-2 @3xl:justify-end">
          <StatusPill tone={view.tone} icon={view.icon} data-testid={`booking-guest-slot-${slot.position}-status`}>
            {t(`bookingWorkspace.guestSlots.status.${slot.status}`)}
          </StatusPill>
          {canEdit && (
            <Button type="button" size="sm" variant={slot.status === 'Complete' ? 'ghost' : 'outline'} className="min-h-11"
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
