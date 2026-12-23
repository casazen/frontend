import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, CalendarOff, CircleDollarSign, Clock, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { addDays } from '@/lib/stay-dates';
import type { CalendarChange } from '@/types/calendar-changes.types';
import type { CalendarDayInfo } from '@/types/calendar-days.types';
import { useApplyCalendarChange } from '@/queries/use-calendar-changes';
import type { DayLayerProperty } from '../lib/day-layer';
import { selectedDays, selectionDatesText, type DaySelection } from '../lib/day-selection';
import { CalendarChangeLines } from './calendar-change-lines';
import type { Property } from '@/types/property.types';
import { PlannerPropertySelect, type PlannerPropertyChoice } from '../planner/planner-period';
import { NightReview } from './night-review';
import { DayRulesForm } from './day-rules-form';
import { NightAvailability } from './night-availability';
import { ManualBlockForm } from './manual-block-form';

type PanelAction = 'block' | 'price' | 'restrictions';

interface DayPanelProps {
  selection: DaySelection;
  showAvailability?: boolean;
  propertyName: string;
  layer?: DayLayerProperty;
  rates?: Pick<Property, 'nightlyRate' | 'weekendSurchargePercent'>;
  readOnly?: boolean;
  initialPrice?: boolean;
  today: string;
  onClose: () => void;
  /** The focus goes into the panel when it opens. Not when the days are selected from the keyboard on the calendar: the focus stays on the day, so that Shift plus arrow goes on extending the selection. */
  moveFocus?: boolean;
  /** Present when the panel opens from «Blocca date», where no day of a unit has been pressed yet. */
  choice?: PlannerPropertyChoice;
}

/**
 * The panel of the days selected on the calendar (E08/F05/US03/T02, NF-78, NF-36): the property, the dates and the number of nights ("12-15 settembre · Appartamento X · 3
 * notti") and three actions in a segmented control. "Block" is the form of the manual block, with a note when a night of the selection is taken; "Price" is one price per night
 * with where the current one comes from and a way back to the usual one; "Restrictions" are the stay and advance rules and the closures, each with its current value and a
 * "Clear". Past days cannot be changed or blocked, and the panel says why. After a change it says in plain words what happened to each part (`CalendarChangeLines`).
 *
 * It sits beside the calendar and does not cover it, so the selection can still be extended with the next click, Shift plus click or Shift plus arrow; the buttons stay off while
 * a request of the panel is on its way.
 */
export function DayPanel({ showAvailability = false, selection, propertyName, layer, rates, readOnly = false, initialPrice = false, today, onClose, moveFocus = true, choice }: DayPanelProps) {
  const planner = useFeatureFlags().flags.plannerCompact;
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const [action, setAction] = useState<PanelAction>(initialPrice ? 'price' : 'block');
  const apply = useApplyCalendarChange();
  const [blocking, setBlocking] = useState(false);
  const busy = apply.isPending || blocking;
  const [applied, setApplied] = useState<{ key: string; change: CalendarChange } | null>(null);

  const key = `${selection.propertyId}|${selection.from}|${selection.to}`;
  const days = useMemo(() => selectedDays(selection), [selection]);
  const futureDays = useMemo(() => days.filter((day) => day >= today), [days, today]);
  const pastCount = days.length - futureDays.length;
  const allPast = futureDays.length === 0;
  const layerDays = useMemo(() => (layer ? futureDays.map((day) => layer.days.get(day)).filter((day): day is CalendarDayInfo => day !== undefined) : undefined), [layer, futureDays]);
  const takenCount = layerDays?.filter((day) => day.taken).length ?? 0;

  const night = days.length === 1 ? layer?.days.get(selection.from) : undefined;
  const result = applied?.key === key ? applied.change : null;
  const activeAction: PanelAction = allPast ? 'block' : action;

  const submit = (request: Parameters<typeof apply.mutate>[0]) => {
    apply.mutate(request, { onSuccess: (change) => setApplied({ key, change }) });
  };

  const title = t('booking.calendar.panel.title', { dates: selectionDatesText(selection, i18n.language), property: propertyName, count: days.length });

  return (
    <Sheet
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <SheetContent
        side={phone ? 'bottom' : 'right'}
        overlay={false}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          if (!moveFocus) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (moveFocus) return;
          const cell = Array.from(document.querySelectorAll<HTMLElement>('[data-cell], [data-day-cell]')).find(
            (el) => el.dataset.cell === `${selection.propertyId}|${selection.anchor}` || el.dataset.dayCell === selection.anchor,
          );
          if (cell) {
            event.preventDefault();
            cell.focus();
          }
        }}
        className={cn('w-full overflow-y-auto', planner ? 'planner-panel gap-0 md:max-w-md' : 'max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none sm:max-w-md')}
        data-testid="day-panel"
      >
        <SheetHeader className={planner ? 'planner-panel__head' : undefined}>
          <SheetTitle data-testid="day-panel-title">{title}</SheetTitle>
          <SheetDescription className={planner ? 'sr-only' : undefined}>{t(readOnly ? 'priceReview.readOnly' : 'booking.calendar.panel.description')}</SheetDescription>
        </SheetHeader>

        <div className={planner ? 'flex flex-col gap-4 px-5 pt-4' : 'space-y-4 px-6 pb-6'}>
          {result ? (
            <div className="space-y-4" data-testid="day-panel-result">
              <CalendarChangeLines change={result} propertyName={() => propertyName} />
              <Button type="button" onClick={onClose} data-testid="day-panel-done">
                {t('booking.calendar.panel.done')}
              </Button>
            </div>
          ) : (
            <>
              {night && layer ? (
                <NightReview key={key} day={night} selection={selection} currency={layer.currency} rates={rates} canEdit={!readOnly && !allPast} />
              ) : readOnly ? <p role="status">{t('priceReview.missing')}</p> : null}
              {planner && !readOnly ? (
                <div className="flex flex-col gap-2">
                  <p className="planner-label" aria-hidden="true">{t('booking.calendar.panel.actions')}</p>
                  <p className="text-[0.8125rem]">{t('booking.calendar.panel.description')}</p>
                </div>
              ) : null}
              {!readOnly && <Segmented<PanelAction>
                label={t('booking.calendar.panel.actions')}
                value={activeAction}
                onValueChange={setAction}
                options={[
                  { value: 'block', label: t('booking.calendar.panel.block'), icon: planner ? undefined : CalendarOff, disabled: allPast || busy, testId: 'day-panel-block' },
                  { value: 'price', label: t('booking.calendar.panel.price'), icon: planner ? undefined : CircleDollarSign, disabled: allPast || busy, testId: 'day-panel-price' },
                  { value: 'restrictions', label: t('booking.calendar.panel.restrictions'), icon: planner ? undefined : SlidersHorizontal, disabled: allPast || busy, testId: 'day-panel-restrictions' },
                ]}
              />}

              {showAvailability && !allPast && days.length === 1 && (
                <NightAvailability propertyId={selection.propertyId} date={selection.from} info={layerDays?.[0]} mirrored={layer?.mirrored} />
              )}
              {!readOnly && (allPast ? (
                <p role="status" className={planner ? 'planner-notice' : 'rounded-md border bg-muted px-3 py-2 text-sm'} data-testid="day-panel-past">
                  {planner ? <TriangleAlert aria-hidden="true" /> : null}
                  {t('booking.calendar.panel.allPast')}
                </p>
              ) : pastCount > 0 ? (
                <p role="status" className={planner ? 'planner-notice' : 'text-sm text-muted-foreground'} data-tone="warning" data-testid="day-panel-some-past">
                  {planner ? <Clock aria-hidden="true" /> : null}
                  {t('booking.calendar.panel.somePast', { count: pastCount })}
                </p>
              ) : null)}

              {readOnly ? null : activeAction === 'block' ? (
                <div className="space-y-3">
                  {takenCount > 0 ? (
                    <p role="status" className={planner ? 'planner-notice' : 'rounded-md border border-[color:var(--color-warning)] bg-[color:var(--color-warning-soft)] px-3 py-2 text-sm text-[color:var(--color-warning-foreground)]'} data-tone="danger" data-testid="day-panel-taken">
                      {planner ? <Ban aria-hidden="true" /> : null}
                      {t('booking.calendar.panel.taken', { count: takenCount })}
                    </p>
                  ) : null}
                  {choice && !allPast ? <PlannerPropertySelect choice={choice} required /> : null}
                  {allPast ? null : (
                    <ManualBlockForm
                      key={key}
                      propertyId={selection.propertyId}
                      initialStart={selection.from}
                      initialEnd={addDays(selection.to, 1)}
                      onCreated={onClose}
                      onCancel={onClose}
                      onPendingChange={setBlocking}
                    />
                  )}
                </div>
              ) : (
                <DayRulesForm
                  key={`${key}|${activeAction}`}
                  mode={activeAction}
                  showCurrentPrice={!night}
                  selection={selection}
                  days={layerDays}
                  currency={layer?.currency ?? 'EUR'}
                  pending={apply.isPending}
                  error={apply.isError ? apply.error : null}
                  onSubmit={submit}
                  onCancel={planner ? onClose : undefined}
                />
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

