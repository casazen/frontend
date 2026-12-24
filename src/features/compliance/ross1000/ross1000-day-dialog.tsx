import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ross1000Api } from '@/api/ross1000.api';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatStayDate } from '@/lib/stay-dates';
import { sendRoss1000Day, useRefreshRoss1000, useRoss1000Records } from '@/queries/use-ross1000-month';
import type { Ross1000Capacity, Ross1000Month, Ross1000MonthDay } from '@/types/ross1000.types';
import { maySendDay, Ross1000NotAccepted, rossErrorText, rossProblemText } from './ross1000-month-model';

interface Ross1000DayDialogProps {
  propertyId: string;
  month: Ross1000Month;
  day: Ross1000MonthDay;
  onClose: () => void;
}

const SETTLED = new Set(['accepted', 'rejected', 'partial', 'correction']);

export function Ross1000DayDialog({ propertyId, month, day, onClose }: Ross1000DayDialogProps) {
  const { t, i18n } = useTranslation();
  const refresh = useRefreshRoss1000();
  const [open, setOpen] = useState(day.capacity?.open ?? true);
  const [rooms, setRooms] = useState(String(day.capacity?.availableRooms || ''));
  const [beds, setBeds] = useState(String(day.capacity?.availableBeds || ''));
  const [occupied, setOccupied] = useState(day.capacity ? String(day.capacity.occupiedRooms) : '');
  const records = useRoss1000Records(propertyId, day.day, day.capacity, SETTLED.has(day.state));
  const capacity: Ross1000Capacity = open
    ? { open, occupiedRooms: Number(occupied), availableRooms: Number(rooms), availableBeds: Number(beds) }
    : { open, occupiedRooms: 0, availableRooms: 0, availableBeds: 0 };

  const submit = useMutation({
    retry: false,
    mutationFn: async (action: 'save' | 'send') => {
      if (action === 'save') return ross1000Api.saveCapacity(propertyId, day.day, capacity);
      const preview = await ross1000Api.preview(propertyId, day.day, capacity);
      // The figures on screen are what the person agreed to: if they moved, the day is shown again before it leaves.
      if (preview.arrivals !== day.arrivals || preview.departures !== day.departures) throw new Error('preview_changed');
      if (preview.state === 'accepted') return undefined;
      await sendRoss1000Day(propertyId, day.day, capacity, preview.hash);
    },
    onSuccess: (_data, action) => {
      toast.success(t(action === 'send' ? 'istatPage.ross.dialog.sent' : 'istatPage.ross.dialog.saved'));
      onClose();
    },
    onSettled: () => void refresh(),
  });

  const act = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const pressed = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    if (!submit.isPending) submit.mutate(pressed === 'send' ? 'send' : 'save');
  };
  const problem = submit.error
    ? submit.error instanceof Error && submit.error.message === 'preview_changed' && !(submit.error instanceof Ross1000NotAccepted)
      ? rossProblemText('preview_changed', t)
      : rossErrorText(submit.error, t)
    : null;

  return (
    <Dialog open onOpenChange={(next) => !next && !submit.isPending && onClose()}>
      <DialogContent data-testid="ross1000-day-dialog">
        <DialogHeader>
          <DialogTitle>{t('istatPage.ross.dialog.title', { date: formatStayDate(day.day, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })}</DialogTitle>
          <DialogDescription>{t('istatPage.ross.dialog.description')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={act} className="space-y-4">
          <p className="text-sm font-medium">{t('ross1000.totals', { arrivals: day.arrivals, departures: day.departures })}</p>
          {day.problem ? (
            <p className="text-sm text-destructive">{rossProblemText(day.problem, t)}</p>
          ) : day.state !== 'open' && day.state !== 'problem' ? (
            <p className="text-sm text-foreground/80">{t(`ross1000.states.${day.state}`, { accepted: day.accepted, rejected: day.rejected })}</p>
          ) : null}
          <fieldset disabled={submit.isPending} className="space-y-4">
            <div className="flex min-h-11 items-center gap-2">
              <Checkbox id="ross1000-open" checked={open} onCheckedChange={(value) => setOpen(value === true)} />
              <Label htmlFor="ross1000-open">{t('ross1000.open')}</Label>
            </div>
            {open ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={t('ross1000.occupied')}>
                  <Input type="number" inputMode="numeric" min={0} max={rooms || undefined} required value={occupied} onChange={(event) => setOccupied(event.target.value)} />
                </Field>
                <Field label={t('ross1000.rooms')}>
                  <Input type="number" inputMode="numeric" min={1} required value={rooms} onChange={(event) => setRooms(event.target.value)} />
                </Field>
                <Field label={t('ross1000.beds')}>
                  <Input type="number" inputMode="numeric" min={rooms || 1} required value={beds} onChange={(event) => setBeds(event.target.value)} />
                </Field>
              </div>
            ) : null}
          </fieldset>
          {records.data?.length ? (
            <details>
              <summary className="cursor-pointer text-sm font-medium">{t('ross1000.recordOutcomes')}</summary>
              <ul className="mt-2 space-y-1 text-sm">
                {records.data.map((record) => (
                  <li key={record.key} className="flex flex-wrap gap-2">
                    <code>{record.key}</code>
                    <span>{t(record.state === 'accepted' ? 'ross1000.recordAccepted' : 'ross1000.recordRejected')}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {problem ? <p role="alert" className="text-sm font-medium text-destructive">{problem}</p> : null}
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={submit.isPending} onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="submit" value="save" variant={maySendDay(month, day) ? 'outline' : 'default'} disabled={submit.isPending}>{t('istatPage.ross.dialog.save')}</Button>
            {maySendDay(month, day) ? <Button type="submit" value="send" loading={submit.isPending}>{t('istatPage.ross.dialog.saveAndSend')}</Button> : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
