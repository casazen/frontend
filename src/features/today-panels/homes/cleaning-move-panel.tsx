import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { formatStayDate } from '@/lib/stay-dates';
import { useBookingCleaningActions, useBookingCleaningSchedule } from '@/queries/use-booking-cleaning';
import type { BookingCleaningSchedule } from '@/types/booking-cleaning.types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelFacts, PanelNote } from '../panel-parts';
import { dayAndTime, joinStart, startOf } from './cleaning-time';

export default function CleaningMovePanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const query = useBookingCleaningSchedule(item.bookingId ?? '');
  const title = t('panels.cleaning.move.title', { home: item.row.property?.name });
  return query.data
    ? <MoveForm item={item} schedule={query.data} title={title} />
    : <PanelFrame title={title} loading={query.isLoading} failed={query.isError && { onRetry: () => void query.refetch() }} />;
}

function MoveForm({ item, schedule, title }: { item: WorkItem; schedule: BookingCleaningSchedule; title: string }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const cleaning = useBookingCleaningActions(schedule.bookingId);
  const [when, setWhen] = useState(() => startOf(schedule.suggestedStart));
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const supplier = schedule.cleaning.supplierName ?? '';
  const start = joinStart(when.day, when.time);
  const suggested = start === schedule.suggestedStart.slice(0, 16);

  const move = () => void action.run(async () => {
    const moved = await cleaning.move(start!);
    return moved.outcome === 'moved'
      ? { title: t('panels.cleaning.move.done', { when: dayAndTime(moved.start, i18n.language) }), body: t('panels.cleaning.move.told', { name: supplier }) }
      : { title: t('panels.cleaning.move.unchanged'), body: dayAndTime(moved.start, i18n.language) };
  });
  const cancel = () => void action.run(async () => {
    const result = await cleaning.cancel(reason.trim());
    return { title: t('panels.cleaning.cancel.done'), body: result.outcome === 'cancelled' ? t('panels.cleaning.cancel.told', { name: supplier }) : undefined };
  });

  if (cancelling) {
    return (
      <PanelFrame action={action} title={t('panels.cleaning.cancel.title', { home: item.row.property?.name })} submitLabel={t('panels.cleaning.cancel.submit')} submitVariant="destructive" onSubmit={cancel}
        others={[{ label: t('panels.cleaning.cancel.back'), onClick: () => setCancelling(false) }]}>
        <PanelNote tone="warn">{t('panels.cleaning.cancel.warn', { name: supplier })}</PanelNote>
        <Field label={t('panels.cleaning.cancel.reason')}>
          <Textarea rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} data-panel-needed={reason.trim() ? undefined : ''} />
        </Field>
      </PanelFrame>
    );
  }

  return (
    <PanelFrame
      action={action}
      title={title}
      subtitle={t('panels.cleaning.move.stay', {
        name: item.stay?.guestName ?? t('compliance.checkout.guestFallback'),
        day: formatStayDate(schedule.checkOutDate, i18n.language, { day: 'numeric', month: 'long' }),
      })}
      submitLabel={t('panels.cleaning.move.submit')}
      onSubmit={schedule.canMove ? move : undefined}
      others={[{ label: t('panels.cleaning.cancel.open'), onClick: () => setCancelling(true) }]}
    >
      <PanelFacts facts={[
        { label: t('panels.cleaning.move.now'), value: schedule.currentStart ? dayAndTime(schedule.currentStart, i18n.language) : t('panels.cleaning.move.noTime') },
        { label: t('panels.cleaning.move.new'), value: start ? dayAndTime(start, i18n.language) : '' },
        { label: t('panels.cleaning.move.supplier'), value: supplier },
        suggested && { label: t('panels.cleaning.move.atThatTime'), value: t(schedule.supplierFree ? 'panels.cleaning.move.free' : 'panels.cleaning.move.busy') },
      ]} />
      {schedule.canMove ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('panels.cleaning.move.day')}>
            <Input type="date" value={when.day} onChange={(event) => setWhen({ ...when, day: event.target.value })} data-panel-needed={when.day ? undefined : ''} />
          </Field>
          <Field label={t('panels.cleaning.move.time')}>
            <Input type="time" step={900} value={when.time} onChange={(event) => setWhen({ ...when, time: event.target.value })} data-panel-needed={when.time ? undefined : ''} />
          </Field>
        </div>
      ) : <PanelNote tone="warn">{t('panels.cleaning.move.started')}</PanelNote>}
    </PanelFrame>
  );
}
