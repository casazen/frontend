import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ChoiceCard } from '@/components/ui/choice-card';
import { cleaningAssignPath, nextArrivalOf, type WorkItem } from '@/features/dashboard/lib/work-model';
import { priceCentsOf } from '@/features/properties/lib/property-cleaning-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { exactMoney } from '@/lib/exact-money';
import { useBookingCleaning, useBookingCleaningActions } from '@/queries/use-booking-cleaning';
import { usePropertyCleaningSetup, useSavePropertyCleaningSetup } from '@/queries/property-cleaning';
import type { BookingCleaningCandidate, BookingCleaningOptions } from '@/types/booking-cleaning.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelCheck, PanelChoices, PanelNote } from '../panel-parts';
import { clockTime, dayAndTime, hoursBetween, joinStart, startOf } from './cleaning-time';

const OURSELVES = 'ourselves';

function firstChoice({ cleaning, candidates }: BookingCleaningOptions): string {
  const current = cleaning && candidates.find((candidate) => candidate.supplierOrgId === cleaning.supplierOrgId);
  return (current ?? candidates.find((candidate) => candidate.isDefault) ?? (candidates.length === 1 ? candidates[0] : undefined))?.supplierOrgId ?? '';
}

export default function CleaningAssignPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const bookingId = item.bookingId ?? '';
  const [picked, setPicked] = useState<{ day: string; time: string } | null>(null);
  const start = picked ? joinStart(picked.day, picked.time) : undefined;
  const query = useBookingCleaning(bookingId, bookingId !== '');
  // A time the server refuses must not take the form away: the first answer stays, only who is free is read again.
  const asked = useBookingCleaning(bookingId, start !== undefined, start);
  const options = query.data;
  if (!options) {
    return <PanelFrame loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} title={t('panels.cleaning.assign.title', { home: item.row.property?.name })} />;
  }
  return (
    <AssignForm item={item} options={start && asked.data ? { ...options, candidates: asked.data.candidates } : options} when={picked ?? startOf(options.suggestedStart)}
      onWhen={setPicked} checking={start !== undefined && asked.isFetching} timeRefused={start !== undefined && asked.isError} />
  );
}

interface AssignFormProps {
  item: WorkItem;
  options: BookingCleaningOptions;
  when: { day: string; time: string };
  onWhen: (when: { day: string; time: string }) => void;
  checking: boolean;
  timeRefused: boolean;
}

function AssignForm({ item, options, when, onWhen, checking, timeRefused }: AssignFormProps) {
  const { t, i18n } = useTranslation();
  const { calendar } = usePanel();
  const { hasPermission } = useWorkspace();
  const action = usePanelAction();
  const cleaning = useBookingCleaningActions(options.bookingId);
  const [chosen, setChosen] = useState(() => firstChoice(options));
  const [notes, setNotes] = useState('');
  const [always, setAlways] = useState(false);
  const [price, setPrice] = useState('');
  const setup = usePropertyCleaningSetup(always ? options.propertyId : '');
  const saveSetup = useSavePropertyCleaningSetup(options.propertyId);

  const { stay } = item;
  const home = item.row.property?.name ?? '';
  const next = stay ? nextArrivalOf(options.propertyId, stay.checkOut, options.bookingId, calendar) : undefined;
  const supplier = options.candidates.find((candidate) => candidate.supplierOrgId === chosen);
  const start = joinStart(when.day, when.time);
  const offerAlways = supplier !== undefined && !supplier.isDefault && hasPermission('short-rent', 'property.write');
  const remembers = offerAlways && always;
  const agreed = supplier?.agreedPriceCents ?? null;
  const typedPrice = priceCentsOf({ price });
  const priceMissing = remembers && agreed === null && typedPrice === null;

  const describe = (candidate: BookingCleaningCandidate) => [
    candidate.free === true ? t('panels.cleaning.assign.free', { time: when.time })
      : candidate.free === false ? (candidate.freeFrom ? t('panels.cleaning.assign.freeFrom', { time: clockTime(candidate.freeFrom) }) : t('panels.cleaning.assign.busy')) : null,
    typeof candidate.agreedPriceCents === 'number' ? exactMoney(candidate.agreedPriceCents, i18n.language, options.currency) : null,
    candidate.isDefault ? t('panels.cleaning.assign.usual') : candidate.own ? t('panels.cleaning.assign.own') : null,
  ].filter(Boolean).join(' · ');

  const submit = () => void action.run(async () => {
    const details = { ...(start ? { start } : {}), ...(notes.trim() ? { notes: notes.trim() } : {}) };
    if (chosen === OURSELVES) {
      const plan = await cleaning.planOwn(details);
      return { title: t('panels.cleaning.assign.ownDone'), body: t('panels.cleaning.assign.ownDoneBody', { when: dayAndTime(plan.start, i18n.language) }) };
    }
    const result = await cleaning.assign(chosen, details);
    const name = result.cleaning.supplierName ?? supplier?.name ?? '';
    const title = t(`panels.cleaning.assign.${result.outcome}`, { name });
    if (!remembers) return { title, body: t('panels.cleaning.assign.told', { name }) };
    try {
      const current = setup.data ?? (await setup.refetch({ throwOnError: true })).data;
      await saveSetup.mutateAsync({
        cleanerKind: 'Supplier', supplierOrgId: chosen, priceCents: agreed ?? typedPrice, currency: options.currency ?? current?.currency,
        startTime: current?.startTime ?? null, durationMinutes: current?.durationMinutes ?? null, active: true,
      });
      return { title, body: t('panels.cleaning.assign.alwaysDone', { name, home }) };
    } catch {
      return { title, body: t('panels.cleaning.assign.alwaysFailed', { home }) };
    }
  });

  const gap = next?.checkIn === when.day && next.arrivalTime ? hoursBetween(start, joinStart(next.checkIn, next.arrivalTime)) : null;
  return (
    <PanelFrame
      action={action}
      title={t('panels.cleaning.assign.title', { home })}
      subtitle={[
        [
          stay?.guestName ? t('panels.cleaning.after', { name: stay.guestName }) : '',
          next?.guestName ? t('panels.cleaning.before', { name: next.guestName }) : '',
        ].filter(Boolean).join(', '),
        next?.numberOfGuests ? t('dashboard.today.guests', { count: next.numberOfGuests }) : '',
      ].filter(Boolean).join(' · ') || undefined}
      submitLabel={t(chosen === OURSELVES ? 'panels.cleaning.assign.plan' : supplier?.isDefault ? 'panels.cleaning.assign.submit' : 'panels.cleaning.assign.request')}
      submitDisabled={checking}
      onSubmit={submit}
    >
      {gap !== null && gap > 0 ? <PanelNote>{t('panels.cleaning.assign.gap', { count: gap })}</PanelNote> : null}
      {options.cleaning ? <PanelNote>{t('dashboard.cleaningAssign.current', { name: options.cleaning.supplierName ?? '' })}</PanelNote> : null}
      {options.candidates.length === 0 ? (
        <PanelNote>
          {t('panels.cleaning.assign.nobody')} <Link className="font-semibold underline underline-offset-3" to={cleaningAssignPath(options.bookingId)}>{t('panels.cleaning.assign.find')}</Link>
        </PanelNote>
      ) : null}
      <PanelChoices legend={t('panels.cleaning.assign.who')} needed={chosen === ''}>
        {options.candidates.map((candidate) => (
          <ChoiceCard key={candidate.supplierOrgId} name="cleaner" value={candidate.supplierOrgId} title={candidate.name} description={describe(candidate) || undefined}
            checked={chosen === candidate.supplierOrgId} onChange={() => setChosen(candidate.supplierOrgId)} />
        ))}
        {options.cleaning ? null : (
          <ChoiceCard name="cleaner" value={OURSELVES} title={t('panels.cleaning.assign.ourselves')} description={t('panels.cleaning.assign.ourselvesHint')}
            checked={chosen === OURSELVES} onChange={() => setChosen(OURSELVES)} />
        )}
      </PanelChoices>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('panels.cleaning.day')}>
          <Input type="date" value={when.day} onChange={(event) => onWhen({ ...when, day: event.target.value })} data-panel-needed={when.day ? undefined : ''} />
        </Field>
        <Field label={t('panels.cleaning.time')}>
          <Input type="time" step={900} value={when.time} onChange={(event) => onWhen({ ...when, time: event.target.value })} data-panel-needed={when.time ? undefined : ''} />
        </Field>
      </div>
      {timeRefused ? <p role="alert" className="text-sm text-danger-foreground">{t('panels.cleaning.assign.timeRefused')}</p> : null}
      <Field label={t('panels.cleaning.assign.notes')} optional>
        <Textarea rows={2} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      {offerAlways ? (
        <PanelCheck title={t('panels.cleaning.assign.always', { name: supplier.name, home })} description={t('panels.cleaning.assign.alwaysHint')}
          checked={always} onChange={(event) => setAlways(event.target.checked)} />
      ) : null}
      {remembers && agreed === null ? (
        <Field label={t('panels.cleaning.assign.price', { currency: options.currency ?? '' })} hint={t('panels.cleaning.assign.priceHint')}>
          <Input inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} data-panel-needed={priceMissing ? '' : undefined} />
        </Field>
      ) : null}
    </PanelFrame>
  );
}
