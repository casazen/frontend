import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getHttpStatus, getProblemCode, getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import { formatStayDate, nightsBetween } from '@/lib/stay-dates';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { useMoveBooking, useBookingMoveTargets } from '@/queries/use-booking-workspace';
import { useProperties } from '@/queries/use-properties';
import type { BookingMoveOptions } from '@/types/booking-workspace.types';
import { PlannerPhoneSheet } from '../planner/planner-phone-sheet';
import '../planner/planner.css';
import { BOOKINGS_PATH } from '../lib/booking-list-query';

export interface MovingStay {
  bookingId: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  fromPropertyId: string;
}

type Target = BookingMoveOptions['targets'][number];

// A stay a channel holds, or one already in the police record, lives where the channel or the record says: the user is told to change it at the source.
const SOURCE_REFUSALS = new Set(['booking_move_on_channel', 'booking_move_already_reported']);

function refusalText(code: string | null, t: (key: string, options?: Record<string, unknown>) => string): string {
  if (code && SOURCE_REFUSALS.has(code)) return t('bookingWorkspace.moveUnit.atSource');
  return translateErrorCode(code, t) ?? t('bookingWorkspace.moveUnit.notMovable');
}

interface Props {
  stay: MovingStay;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The unit a bar was dropped on: the dialog opens on its confirmation. */
  targetId?: string | null;
}

/** Only the unit changes: same dates, same price, same guests. The server checks it again, so a refusal it sends is shown as it is. */
export function MoveToUnitDialog({ stay, open, onOpenChange, targetId = null }: Props) {
  const { t, i18n } = useTranslation();
  const options = useBookingMoveTargets(stay.bookingId, open);
  const units = useProperties({ mode: 'short' }, { enabled: open });
  const move = useMoveBooking(stay.bookingId);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chosenId = picked ?? targetId;

  const unitLabel = (propertyId: string, fallback?: string) => {
    const unit = units.data?.find((property) => property.id === propertyId);
    return [unit?.shortCode, unit?.name ?? fallback].filter(Boolean).join(' ');
  };
  const codeOf = (target: Target) => units.data?.find((property) => property.id === target.propertyId)?.shortCode || target.name;
  const targets = options.data?.targets ?? [];
  const chosen = targets.find((target) => target.propertyId === chosenId) ?? null;
  const ready = chosen !== null && chosen.available;
  const planner = useFeatureFlags().flags.plannerCompact;
  const phone = useMediaQuery(PHONE_QUERY);
  const formId = useId();
  const dropped = planner && ready && picked === null && chosenId === targetId;

  const changeOpen = (next: boolean) => {
    if (!next) {
      setPicked(null);
      setError(null);
      move.reset();
    }
    onOpenChange(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!chosen || !ready || move.isPending) return;
    setError(null);
    try {
      const moved = await move.mutateAsync(chosen.propertyId);
      const to = unitLabel(chosen.propertyId, chosen.name);
      toast.success(t('bookingWorkspace.moveUnit.done', { unit: to }), moved.openServiceRequests > 0
        ? { description: t('bookingWorkspace.moveUnit.openRequests', { count: moved.openServiceRequests, unit: unitLabel(stay.fromPropertyId) }) }
        : undefined);
      changeOpen(false);
    } catch (failure) {
      const code = isAxiosError(failure) ? getProblemCode(failure.response?.data) : undefined;
      setError(code && SOURCE_REFUSALS.has(code) ? t('bookingWorkspace.moveUnit.atSource')
        : getProblemMessage(failure, t) ?? t('bookingWorkspace.moveUnit.failed'));
    }
  };

  const day = (value: string) => formatStayDate(value, i18n.language, { day: 'numeric', month: 'short' });
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  const stayLine = t('bookingWorkspace.moveUnit.stay', { guest: stay.guestName, from: day(stay.checkIn), to: day(stay.checkOut), count: nights });

  const summary = chosen
    ? `${stayLine} ${t('bookingWorkspace.moveUnit.fromTo', { from: unitLabel(stay.fromPropertyId), to: unitLabel(chosen.propertyId, chosen.name) })}`
    : stayLine;
  const reasonOf = (target: Target) => (target.refusal ? translateErrorCode(target.refusal, t) ?? t('bookingWorkspace.moveUnit.cannot') : t('bookingWorkspace.moveUnit.taken'));

  const status = (
    <>
      {options.isLoading && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />{t('bookingWorkspace.moveUnit.loading')}
        </p>
      )}
      {options.isError && (
        <p role="alert" className="text-sm text-destructive" data-testid="move-unit-load-error">
          {getHttpStatus(options.error) === 404 ? t('bookingWorkspace.moveUnit.unavailable') : getProblemMessage(options.error, t) ?? t('bookingWorkspace.moveUnit.loadError')}
        </p>
      )}

      {options.data && !options.data.movable && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-warning-foreground/40 bg-warning-soft/50 p-3 text-sm" data-testid="move-unit-refusal">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning-foreground" />
          <span>{refusalText(options.data.refusal, t)}</span>
        </p>
      )}
    </>
  );
  const outcome = (
    <>
      {options.data?.movable && chosen && !chosen.available && (
        <p role="alert" className="text-sm text-destructive" data-testid="move-unit-target-refused">
          {reasonOf(chosen)}
        </p>
      )}
      {ready && <p className={planner ? 'planner-notice' : 'text-sm text-muted-foreground'} data-tone="warning">{planner ? <AlertTriangle aria-hidden="true" /> : null}{t('bookingWorkspace.moveUnit.notice')}</p>}
      {error && <p role="alert" className="text-sm text-destructive" data-testid="move-unit-error">{error}</p>}
    </>
  );
  const confirmButton = (
    <Button type="submit" form={formId} className="min-h-11" disabled={!ready || move.isPending} data-testid="move-unit-confirm">
      {move.isPending && <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
      {chosen ? t('bookingWorkspace.moveUnit.confirm', { unit: codeOf(chosen) }) : t('bookingWorkspace.moveUnit.confirmNone')}
    </Button>
  );
  const changeDates = (
    <Button asChild variant="link" className="min-h-11 px-0">
      <Link to={`${BOOKINGS_PATH}/${stay.bookingId}/edit`} data-testid="move-unit-change-dates">{t('bookingWorkspace.moveUnit.changeDates')}</Link>
    </Button>
  );
  const noUnits = <p className="text-sm text-muted-foreground" data-testid="move-unit-none">{t('bookingWorkspace.moveUnit.noUnits')}</p>;

  if (planner && phone) {
    const dateField = (value: string) => formatStayDate(value, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' });
    return (
      <PlannerPhoneSheet
        open={open}
        onClose={() => changeOpen(false)}
        title={t('bookingWorkspace.moveUnit.phone.title')}
        testId="move-unit-dialog"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => changeOpen(false)}>{t('common.cancel')}</Button>
            {options.data?.movable ? confirmButton : null}
          </>
        }
      >
        <form id={formId} onSubmit={submit} className="flex flex-col gap-3">
          <p className="text-[0.8125rem]" data-testid="move-unit-stay">{stayLine}</p>
          {status}
          {options.data?.movable ? (
            targets.length === 0 ? noUnits : (
              <>
                <Field label={t('bookingWorkspace.moveUnit.phone.from')}>
                  <Select value={stay.fromPropertyId} onChange={() => undefined}>
                    <option value={stay.fromPropertyId}>{unitLabel(stay.fromPropertyId)}</option>
                  </Select>
                </Field>
                <Field label={t('bookingWorkspace.moveUnit.phone.to')}>
                  <Select value={chosenId ?? ''} onChange={(event) => setPicked(event.target.value)} data-testid="move-unit-select">
                    <option value="" disabled>{t('bookingWorkspace.moveUnit.phone.choose')}</option>
                    {targets.map((target) => {
                      const unit = unitLabel(target.propertyId, target.name);
                      return (
                        <option key={target.propertyId} value={target.propertyId} disabled={!target.available}>
                          {target.available ? t('bookingWorkspace.moveUnit.phone.free', { unit }) : t('bookingWorkspace.moveUnit.phone.notFree', { unit, reason: reasonOf(target) })}
                        </option>
                      );
                    })}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('bookingWorkspace.moveUnit.phone.checkIn')}><Input readOnly value={dateField(stay.checkIn)} /></Field>
                  <Field label={t('bookingWorkspace.moveUnit.phone.checkOut')}><Input readOnly value={dateField(stay.checkOut)} /></Field>
                </div>
              </>
            )
          ) : null}
          {chosen || error ? (
            <section className="flex flex-col gap-2.5 rounded-lg border bg-card px-3.5 py-3">
              <h3 className="text-base font-semibold">{t('bookingWorkspace.move.title')}</h3>
              {chosen ? <p className="text-[0.8125rem]" data-testid="move-unit-summary">{summary}</p> : null}
              {outcome}
            </section>
          ) : null}
          {changeDates}
        </form>
      </PlannerPhoneSheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className={planner ? 'sm:max-w-[26.25rem]' : undefined} data-testid="move-unit-dialog">
        <form id={formId} onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('bookingWorkspace.move.title')}</DialogTitle>
            <DialogDescription data-testid="move-unit-summary">
              {summary}
            </DialogDescription>
          </DialogHeader>

          {status}

          {options.data?.movable && !dropped && (
            targets.length === 0 ? (
              noUnits
            ) : (
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-medium">{t('bookingWorkspace.moveUnit.chooseUnit')}</legend>
                <ul className="max-h-64 space-y-1 overflow-y-auto" data-testid="move-unit-targets">
                  {targets.map((target) => {
                    const reason = target.available ? null : reasonOf(target);
                    return (
                      <li key={target.propertyId}>
                        <label className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm',
                          target.propertyId === chosenId && 'border-primary bg-primary/5', !target.available && 'cursor-not-allowed opacity-70')}>
                          <input type="radio" name="move-target" value={target.propertyId} checked={target.propertyId === chosenId}
                            disabled={!target.available} onChange={() => setPicked(target.propertyId)} className="size-4"
                            data-testid={`move-unit-target-${target.propertyId}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{unitLabel(target.propertyId, target.name)}</span>
                            {reason && <span className="block text-xs text-muted-foreground">{reason}</span>}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            )
          )}

          {outcome}

          <DialogFooter className="gap-2 sm:justify-between">
            {changeDates}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={() => changeOpen(false)}>{t('common.cancel')}</Button>
              {options.data?.movable && confirmButton}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
