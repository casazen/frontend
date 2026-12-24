import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StayGuestFormFields, StayPlateField } from '@/features/alloggiati/components/stay-guest-form-fields';
import { useStayGuestsData, useStayGuestsForm, type StayGuestsFormOptions } from '@/features/alloggiati/use-stay-guests-form';
import { MAX_STAY_GUESTS } from '@/features/checkin/schemas/checkin.schema';
import { getProblemMessage } from '@/lib/api-errors';
import { useAlloggiatiGuestSummary } from '@/queries/use-alloggiati';
import type { AlloggiatiGuestSummaryDto } from '@/types/alloggiati.types';
import { GuestRow } from './guest-row';
import { isGuestComplete } from './guest-rows';
import { KnownPanelError, knownPanelMessage } from './known-panel-error';
import { usePanelAction, type PanelAction, type PanelOutcome } from './panel-context';
import { PanelFrame, type PanelButton } from './panel-frame';

export interface StayGuestsPanelProps {
  bookingId: string;
  submitLabel: string;
  /** What follows once the guests are saved. */
  afterSave: () => Promise<PanelOutcome | void>;
  intro: (summary: AlloggiatiGuestSummaryDto) => ReactNode;
  others?: (action: PanelAction, summary: AlloggiatiGuestSummaryDto) => PanelButton[];
  /** Guests to correct although their data looks complete, by position. */
  open?: readonly number[];
}

/** The guests of the stay: only the ones with something missing are open, the first missing field has the cursor. */
export function StayGuestsPanel(props: StayGuestsPanelProps) {
  const { t } = useTranslation();
  const summary = useAlloggiatiGuestSummary(props.bookingId, { gcTime: 0 });
  // The first data read is kept: reading again after the save would take the form away together with the error of the step that follows.
  const [options, setOptions] = useState<StayGuestsFormOptions | null>(null);
  const { loading, failure, ...data } = useStayGuestsData(props.bookingId, summary.data);
  const failed = summary.isError && !summary.data ? { error: getProblemMessage(summary.error, t), onRetry: () => void summary.refetch() }
    : failure ? { error: failure.error, onRetry: failure.retry } : null;
  if (options) return <GuestsForm {...props} options={options} />;
  if (summary.data && !loading && !failed) setOptions({ bookingId: props.bookingId, summary: summary.data, ...data });
  return <PanelFrame loading={!failed} failed={failed} />;
}

function GuestsForm({ options, submitLabel, afterSave, intro, others, open = [] }: StayGuestsPanelProps & { options: StayGuestsFormOptions }) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const guests = useStayGuestsForm(options);
  const [{ guests: rows, declaredGuests }] = useState(options.summary);
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set(open));
  const list = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const { addGuest, form } = guests;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    for (let index = rows.length; index < Math.min(declaredGuests, MAX_STAY_GUESTS); index += 1) addGuest();
    const first = rows.findIndex((row) => !isGuestComplete(row));
    if (first >= 0) void form.trigger(`guests.${first}`, { shouldFocus: true });
    else list.current?.querySelector<HTMLElement>('[data-panel-guest] input, [data-panel-guest] select')?.focus();
  }, [addGuest, declaredGuests, form, rows]);

  const save = () => void action.run(async () => {
    const result = await guests.save();
    if (!result.saved) throw new KnownPanelError(result.error || t('panels.frame.completeFirst'));
    return afterSave();
  }, { message: knownPanelMessage });

  const isOpen = (index: number) => !rows[index] || !isGuestComplete(rows[index]) || opened.has(index) || form.getFieldState(`guests.${index}`, form.formState).invalid;

  return (
    <FormProvider {...form}>
      <PanelFrame action={action} submitLabel={submitLabel} onSubmit={save} others={others?.(action, options.summary)}>
        {intro(options.summary)}
        <div ref={list} className="space-y-4">
          {guests.fields.map((field, index) => isOpen(index) ? (
            <section key={field.id} data-panel-guest={index} aria-label={t('panels.guests.guestNumber', { number: index + 1 })} className="rounded-lg border p-3.5"><StayGuestFormFields guests={guests} index={index} /></section>
          ) : <GuestRow key={field.id} row={rows[index]} onOpen={() => setOpened(new Set([...opened, index]))} />)}
        </div>
        {guests.fields.length < MAX_STAY_GUESTS ? (
          <Button type="button" variant="outline" className="min-h-11 self-start" onClick={guests.addGuest}><UserPlus aria-hidden="true" />{t('checkin.addGuest')}</Button>
        ) : null}
        <StayPlateField guests={guests} />
      </PanelFrame>
    </FormProvider>
  );
}
