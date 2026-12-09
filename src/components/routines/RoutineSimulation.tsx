import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSimulateRoutine } from '@/queries/routines';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useWorkspace } from '@/hooks/use-workspace';
import { actionLabelKey, simulationCodeKey } from '@/lib/routine-model';
import { describeRoutineError } from '@/lib/routine-errors';
import { formatMoney } from '@/lib/money-format';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { useBookingList } from '@/queries/use-bookings';
import type { RoutineSimulatedCleaning, RoutineSimulationResult } from '@/types';

const CLEANING_TIME: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };

function formatPropertyTime(instant: string, timeZone: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { ...CLEANING_TIME, timeZone }).format(new Date(instant));
  } catch {
    return formatRomeDateTime(instant, locale, CLEANING_TIME);
  }
}

const MUST_ACCEPT_WHY: Record<string, string> = {
  auto_accept_not_trusted: 'routines.flow.cleaning.mustAcceptWhy.notTrusted',
  auto_accept_off: 'routines.flow.cleaning.mustAcceptWhy.off',
  auto_accept_tos_pending: 'routines.flow.cleaning.mustAcceptWhy.tosPending',
  auto_accept_start_passed: 'routines.flow.cleaning.mustAcceptWhy.startPassed',
  auto_accept_slot_busy: 'routines.flow.cleaning.mustAcceptWhy.slotBusy',
};

function CleaningTarget({ cleaning }: { cleaning: RoutineSimulatedCleaning }) {
  const { t, i18n } = useTranslation();
  const supplier = cleaning.kind === 'Supplier';
  const mustAcceptWhy = cleaning.mustAcceptCode ? MUST_ACCEPT_WHY[cleaning.mustAcceptCode] : undefined;
  const who = supplier
    ? cleaning.name ? t('routines.flow.cleaning.supplier', { name: cleaning.name }) : t('routines.flow.cleaning.supplierUnnamed')
    : cleaning.name ? t('routines.flow.cleaning.staff', { name: cleaning.name }) : t('routines.flow.cleaning.staffUnnamed');
  return (
    <div className="mt-1 space-y-1 text-muted-foreground" data-testid="simulation-cleaning">
      <p className="font-medium text-foreground">{who}</p>
      {supplier && <p>{t(cleaning.trustedSupplier ? 'routines.flow.cleaning.trusted' : 'routines.flow.cleaning.marketplace')}</p>}
      <p>{t('routines.flow.cleaning.when', { date: formatPropertyTime(cleaning.scheduledStartUtc, cleaning.timeZone, i18n.language), minutes: cleaning.durationMinutes })}</p>
      {cleaning.priceCents != null && <p>{t('routines.flow.cleaning.price', { price: formatMoney(cleaning.priceCents / 100, cleaning.currency, i18n.language, t) })}</p>}
      {supplier
        ? <>
            {cleaning.supplierMustAccept
              ? <p>{t('routines.flow.cleaning.mustAccept')}{mustAcceptWhy && <> {t(mustAcceptWhy)}</>}</p>
              : <p data-testid="simulation-cleaning-auto-accept">{t('routines.flow.cleaning.autoAccept')}</p>}
            {cleaning.backupSuppliers && <p>{t('routines.flow.cleaning.backups')}</p>}
          </>
        : <p>{t('routines.flow.cleaning.staffDirect')}</p>}
    </div>
  );
}

function verdictKey(result: RoutineSimulationResult): string {
  if (result.code) return simulationCodeKey(result.code) ?? 'routines.flow.invalid';
  if (!result.conditionsMatched) return 'routines.flow.unmatched';
  if (!result.wouldExecute) return 'routines.flow.skipped';
  return result.actions.some(action => action.wouldBlock) ? 'routines.flow.matchedWithIssues' : 'routines.flow.matched';
}

function actionStatusKey(result: RoutineSimulationResult, wouldBlock: boolean): string {
  if (wouldBlock) return 'routines.flow.blocked';
  if (!result.wouldExecute) return 'routines.flow.skippedAction';
  return result.testMode ? 'routines.flow.simulatedOnly' : 'routines.flow.possible';
}

export function RoutineSimulation({ routineId }: { routineId: string }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'booking.read');
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [bookingId, setBookingId] = useState('');
  const bookings = useBookingList({ q: query || undefined, page: 1, pageSize: 25 }, { enabled: canRead });
  const simulation = useSimulateRoutine();
  const items = bookings.data?.items ?? [];
  const selected = items.find(booking => booking.id === bookingId);
  const result = simulation.data;
  function search(event: FormEvent) {
    event.preventDefault();
    setBookingId('');
    simulation.reset();
    setQuery(text.trim());
  }
  if (!canRead) return <p role="status">{t('routines.flow.noBookingAccess')}</p>;
  return (
    <div className="min-w-0 space-y-4">
      <form onSubmit={search} className="space-y-2">
        <Label htmlFor="simulation-search">{t('routines.flow.search')}</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="simulation-search" className="min-w-32 flex-1" value={text} onChange={event => setText(event.target.value)} disabled={simulation.isPending} />
          <Button type="submit" variant="outline" disabled={simulation.isPending}>{t('routines.flow.searchButton')}</Button>
        </div>
      </form>
      {bookings.isFetching ? <p role="status">{t('routines.loading')}</p> : bookings.isError ? (
        <div role="alert" className="space-y-2">
          <p>{t('routines.flow.bookingsError')}</p>
          <Button variant="outline" onClick={() => void bookings.refetch()}>{t('routines.flow.retry')}</Button>
        </div>
      ) : items.length === 0 ? <p role="status">{t('routines.flow.noBookings')}</p> : (
        <div className="space-y-2">
          <Label htmlFor="simulation-booking">{t('routines.flow.chooseBooking')}</Label>
          <Select id="simulation-booking" value={bookingId} disabled={simulation.isPending} onChange={event => { setBookingId(event.target.value); simulation.reset(); }}>
            <option value="">{t('routines.flow.chooseBooking')}</option>
            {items.map(booking => <option key={booking.id} value={booking.id}>{[booking.bookingCode, booking.propertyName, formatStayDate(booking.checkInDate, i18n.language)].filter(Boolean).join(' · ')}</option>)}
          </Select>
          {bookings.data && bookings.data.totalCount > items.length && <p className="text-xs text-muted-foreground">{t('routines.flow.refine', { count: items.length })}</p>}
        </div>
      )}
      <Button disabled={!selected || bookings.isFetching || bookings.isError || simulation.isPending} onClick={() => selected && simulation.mutate({ id: routineId, payload: { bookingId: selected.id } })}>{t('routines.flow.try')}</Button>
      {simulation.isError && <p role="alert" className="text-sm text-destructive">{describeRoutineError(simulation.error, t) ?? t('routines.simulateError')}</p>}
      {result && <section aria-live="polite" className="space-y-3 rounded-lg border bg-muted/50 p-4">
        <h3 className="font-semibold">{t('routines.flow.result')}</h3>
        {result.active === false && <p className="text-sm font-medium" data-testid="simulation-inactive">{t('routines.flow.inactiveNotice')}</p>}
        {result.testMode && <p className="text-sm font-medium" data-testid="simulation-test-mode">{t('routines.flow.testModeNotice')}</p>}
        <p>{t(verdictKey(result))}</p>
        {result.conditionsMatched && result.actions.length > 0 && <ul className="space-y-3 text-sm">{result.actions.map(action => {
          const why = simulationCodeKey(action.code);
          return (
            <li key={action.index} data-testid={`simulation-action-${action.index}`}>
              <strong>{t(actionLabelKey(action.type) ?? 'routines.log.unknownAction')}</strong>
              <span className="ml-2">{t(actionStatusKey(result, action.wouldBlock))}</span>
              {why && <p>{t(why)}</p>}
              {action.cleaning && !action.wouldBlock && <CleaningTarget cleaning={action.cleaning} />}
            </li>
          );
        })}</ul>}
      </section>}
    </div>
  );
}
