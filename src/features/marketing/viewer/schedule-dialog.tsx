import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { romeInputToUtc, romeInputValue, saturdayMorningInRome, tomorrowMorningInRome } from './rome-schedule';

interface ScheduleDialogProps {
  open: boolean;
  initial: string | null;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSchedule: (utc: string) => void;
}

export function ScheduleDialog({ open, initial, pending, error, onOpenChange, onSchedule }: ScheduleDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('marketingViewer.schedule.title')}</DialogTitle>
          <DialogDescription>{t('marketingViewer.schedule.description')}</DialogDescription>
        </DialogHeader>
        {open ? <ScheduleForm initial={initial} pending={pending} error={error} onCancel={() => onOpenChange(false)} onSchedule={onSchedule} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ScheduleForm({ initial, pending, error, onCancel, onSchedule }: Omit<ScheduleDialogProps, 'open' | 'onOpenChange'> & { onCancel: () => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(() => romeInputValue(initial));
  const [invalid, setInvalid] = useState(false);
  const quick = [
    { id: 'tomorrow', at: tomorrowMorningInRome },
    { id: 'saturday', at: saturdayMorningInRome },
  ] as const;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const utc = romeInputToUtc(value);
        if (!utc || new Date(utc).getTime() <= Date.now()) {
          setInvalid(true);
          return;
        }
        onSchedule(utc);
      }}
    >
      <div className="flex flex-wrap gap-2">
        {quick.map((option) => (
          <Button
            key={option.id}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setValue(option.at());
              setInvalid(false);
            }}
            data-testid={`schedule-quick-${option.id}`}
          >
            {t(`marketingViewer.schedule.${option.id}`)}
          </Button>
        ))}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="campaign-schedule-at">{t('marketingViewer.schedule.when')}</Label>
        <Input
          id="campaign-schedule-at"
          type="datetime-local"
          required
          aria-invalid={invalid || undefined}
          aria-describedby="campaign-schedule-zone"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
          data-testid="campaign-schedule-input"
        />
        <p id="campaign-schedule-zone" className="text-xs text-foreground/70">
          {t('marketingViewer.schedule.zone')}
        </p>
      </div>
      {invalid ? (
        <p role="alert" className="text-sm text-danger-foreground">
          {t('marketingViewer.schedule.future')}
        </p>
      ) : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('marketingViewer.actions.cancel')}
        </Button>
        <Button type="submit" loading={pending} disabled={!value} data-testid="campaign-schedule-submit">
          <CalendarClock aria-hidden="true" className="size-4" />
          {t('marketingViewer.schedule.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
