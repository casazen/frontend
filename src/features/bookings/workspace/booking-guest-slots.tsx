import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CircleCheck, FileSearch, Plus, ShieldCheck, UsersRound } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { getDocumentTypeLabel } from '@/lib/i18n-labels';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn, formatDate } from '@/lib/utils';
import { GUEST_SLOTS_KEY, useBookingGuestSlots } from '@/queries/use-booking-workspace';
import { countryName } from '@/lib/country-name';
import { NoteBox } from '../components/note-box';
import { GuestFormPanel } from './guests/guest-form-panel';
import { useCheckInInvite } from './guests/use-checkin-invite';
import type { BookingGuestSlot, GuestSlotStatus } from '@/types/booking-workspace.types';

const STATUS_VIEW: Record<GuestSlotStatus, { tone: StatusTone; icon: typeof CircleCheck }> = {
  Empty: { tone: 'warning', icon: AlertTriangle },
  ToComplete: { tone: 'warning', icon: AlertTriangle },
  DocumentToVerify: { tone: 'info', icon: FileSearch },
  Complete: { tone: 'success', icon: Check },
};

const DOCUMENT_FIELDS = new Set(['documentType', 'documentNumber', 'documentIssuePlace']);

// Alloggiati asks the document of the guest who answers for the room only: the members of a family or a group travel on it.
const WITHOUT_DOCUMENT = new Set(['FamilyMember', 'GroupMember']);

function nameOf(slot: BookingGuestSlot): string {
  return [slot.firstName, slot.lastName].filter(Boolean).join(' ').trim();
}

interface BookingGuestSlotsSectionProps {
  bookingId: string;
  canEdit: boolean;
}

/** One row per expected guest, filled or not: who is missing is seen at once and completed from here. Hidden when the server has no slots (404). */
export function BookingGuestSlotsSection({ bookingId, canEdit }: BookingGuestSlotsSectionProps) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const slots = useBookingGuestSlots(bookingId);
  const invite = useCheckInInvite(bookingId, canEdit);
  const [editing, setEditing] = useState<number | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const openedFrom = useRef<HTMLElement | null>(null);

  if (slots.isLoading) return <Skeleton className="h-40 w-full" />;
  if (slots.isError) {
    if (getHttpStatus(slots.error) === 404) return null;
    return <ErrorState title={t('bookingWorkspace.guestSlots.loadError')} error={slots.error} onRetry={() => void slots.refetch()} />;
  }
  if (!slots.data) return null;

  const { complete, slots: rows } = slots.data;
  const allComplete = rows.length > 0 && complete === rows.length;
  const open = (position: number) => {
    openedFrom.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditing(position);
    requestAnimationFrame(() => {
      formRef.current?.focus({ preventScroll: true });
      formRef.current?.scrollIntoView?.({ block: 'nearest' });
    });
  };
  const close = () => {
    setEditing(null);
    openedFrom.current?.focus();
    void client.invalidateQueries({ queryKey: [GUEST_SLOTS_KEY, bookingId] });
  };
  const edited = rows.find((slot) => slot.position === editing);
  const formName = edited && nameOf(edited);

  return (
    <div className="min-w-0 space-y-5">
      <InfoCard divided icon={UsersRound} title={t('bookingWorkspace.guestSlots.title')} data-testid="booking-guest-slots" bodyClassName="@container gap-0 p-0 sm:p-0"
        aside={canEdit ? (
          <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => open(rows.length + 1)} data-testid="booking-guest-slots-add">
            <Plus aria-hidden="true" className="size-4" />{t('bookingWorkspace.guestSlots.add')}
          </Button>
        ) : undefined}>
        <p className={allComplete ? 'flex items-center gap-2 border-b px-4 py-3 text-sm text-success-foreground sm:px-5' : 'sr-only'} data-testid={allComplete ? 'booking-guest-slots-complete' : 'booking-guest-slots-summary'}>
          {allComplete && <CircleCheck aria-hidden="true" className="size-4 shrink-0" />}
          {allComplete ? t('bookingWorkspace.guestSlots.allComplete') : t('bookingWorkspace.guestSlots.summary', { complete, count: rows.length })}
        </p>
        <div aria-hidden="true" className={cn('hidden border-b bg-[var(--stone-50)] px-3 py-2.5 text-xs font-semibold text-foreground/75 @3xl:grid', SLOT_COLUMNS)}>
          <span>{t('bookingWorkspace.guestSlots.columns.guest')}</span>
          {FACT_COLUMNS.map((column) => <span key={column}>{t(`bookingWorkspace.guestSlots.columns.${column}`)}</span>)}
          <span>{t('bookingWorkspace.guestSlots.columns.status')}</span>
        </div>
        <ul className="divide-y divide-[var(--stone-100)]">
          {rows.map((slot) => <SlotRow key={slot.position} slot={slot} canEdit={canEdit} openBelow={slot.position === editing} onEdit={() => open(slot.position)} />)}
        </ul>
      </InfoCard>
      {editing !== null && (
        <div ref={formRef} tabIndex={-1} className="scroll-mt-24 outline-none">
          <GuestFormPanel bookingId={bookingId} position={editing} invite={invite} onClose={close}
            heading={formName ? t('bookingWorkspace.guestSlots.formOf', { name: formName }) : t('bookingWorkspace.guestSlots.formOfSlot', { position: editing })} />
        </div>
      )}
      <NoteBox icon={ShieldCheck} tone="info"><p className="text-[0.8125rem]">{t('bookingWorkspace.guestSlots.privacy')}</p></NoteBox>
    </div>
  );
}

const FACT_COLUMNS = ['type', 'born', 'citizenship', 'document'] as const;
const SLOT_COLUMNS = 'grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1.35fr)_8rem] @3xl:items-center @3xl:gap-x-4';

function SlotRow({ slot, canEdit, openBelow, onEdit }: { slot: BookingGuestSlot; canEdit: boolean; openBelow: boolean; onEdit: () => void }) {
  const { t, i18n } = useTranslation();
  const name = nameOf(slot);
  const shown = name || t('bookingWorkspace.guestSlots.slot', { position: slot.position });
  const empty = slot.status === 'Empty';
  const view = STATUS_VIEW[slot.status];
  const subtitle = empty
    ? [t('bookingWorkspace.guestSlots.expectedSlot'), slot.age === 'Minor' ? t('bookingWorkspace.guestSlots.minorSlot') : ''].filter(Boolean).join(' · ')
    : [slot.type ? t(`alloggiati.guestKind.${slot.type}`) : '', slot.dataSource && slot.dataSource !== 'NotRecorded' ? t(`bookingWorkspace.guestSlots.source.${slot.dataSource}`) : '']
      .filter(Boolean).join(' · ');
  const documentMissing = empty || slot.missingFields.some((field) => DOCUMENT_FIELDS.has(field));
  const document = slot.documentType && slot.documentNumberMasked && !documentMissing ? (
    <>
      {getDocumentTypeLabel(slot.documentType, t)}{' '}
      <span className="font-mono text-[0.8125rem] text-foreground/75 @3xl:block">{slot.documentNumberMasked.replace(/^[^\p{L}\p{N}]+/u, '•••• ')}</span>
    </>
  ) : (
    <span className={documentMissing ? 'text-foreground/75' : undefined}>
      {slot.age === 'Minor' && empty ? t('bookingWorkspace.guestSlots.documentUnder14')
        : slot.type && WITHOUT_DOCUMENT.has(slot.type) ? t('bookingWorkspace.guestSlots.documentNotRequired')
          : documentMissing ? t('bookingWorkspace.guestSlots.documentMissing') : '—'}
    </span>
  );
  const missing = slot.status === 'ToComplete' && slot.missingFields.length > 0
    ? slot.missingFields.map((field) => t(`alloggiati.recordField.${field}`)).join(', ')
    : '';
  const facts: Record<(typeof FACT_COLUMNS)[number], ReactNode> = {
    type: slot.age === 'Unknown' ? '—' : t(`bookingWorkspace.guestSlots.age.${slot.age}`),
    born: slot.dateOfBirth ? formatDate(slot.dateOfBirth) : '—',
    citizenship: slot.citizenship ? countryName(slot.citizenship, i18n.language) : '—',
    document,
  };
  const complete = slot.status === 'Complete';

  return (
    <li className={cn('px-4 py-3 sm:px-3', openBelow && 'bg-warning-soft/50')} data-testid={`booking-guest-slot-${slot.position}`} data-status={slot.status}>
      <div className={cn('flex min-w-0 flex-col gap-3 @3xl:grid', SLOT_COLUMNS)}>
        <div className="flex min-w-0 items-center gap-2.5">
          {name ? <Monogram name={name} className="size-8 rounded-full text-xs" />
            : <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[0.8125rem] font-semibold text-primary-text @3xl:bg-[var(--stone-100)] @3xl:text-foreground/75">{slot.position}</span>}
          <div className="min-w-0 grow">
            <p className="break-words text-sm font-semibold">{shown}</p>
            {subtitle && <p className="text-xs text-foreground/70">{subtitle}</p>}
          </div>
          <StatusPill tone={view.tone} icon={view.icon} className="whitespace-nowrap @3xl:hidden">{t(`bookingWorkspace.guestSlots.status.${slot.status}`)}</StatusPill>
        </div>
        <dl className="grid min-w-0 gap-1.5 text-sm @3xl:contents">
          {FACT_COLUMNS.map((column) => (
            <div key={column} className="flex min-w-0 justify-between gap-4 @3xl:block">
              <dt className="text-foreground/70 @3xl:sr-only">{t(`bookingWorkspace.guestSlots.columns.${column}`)}</dt>
              <dd className="break-words text-right @3xl:text-left">{facts[column]}</dd>
            </div>
          ))}
        </dl>
        <div className="hidden @3xl:block">
          <StatusPill tone={view.tone} icon={view.icon} className="whitespace-nowrap" data-testid={`booking-guest-slot-${slot.position}-status`}>
            {t(`bookingWorkspace.guestSlots.status.${slot.status}`)}
          </StatusPill>
        </div>
        {canEdit && (
          <Button type="button" size="sm" variant={complete && !openBelow ? 'ghost' : 'outline'} className={cn('pointer-coarse:min-h-11 @3xl:justify-self-end', complete && !openBelow && '@max-3xl:border @max-3xl:border-[color:var(--stone-400)]')} aria-expanded={openBelow}
            aria-label={t(complete ? 'bookingWorkspace.guestSlots.openFor' : 'bookingWorkspace.guestSlots.completeFor', { name: shown })}
            onClick={onEdit} data-testid={`booking-guest-slot-${slot.position}-edit`}>
            {t(openBelow ? 'bookingWorkspace.guestSlots.openBelow' : complete ? 'bookingWorkspace.guestSlots.open' : 'bookingWorkspace.guestSlots.complete')}
          </Button>
        )}
      </div>
      {missing && <p className="mt-2 text-xs text-warning-foreground" data-testid={`booking-guest-slot-${slot.position}-missing`}>{t('bookingWorkspace.guestSlots.missing', { fields: missing })}</p>}
    </li>
  );
}
