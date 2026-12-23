import { useTranslation } from 'react-i18next';
import { formatRomeDateTime, romeDateOf, romeWallTimeToUtc } from '@/lib/stay-dates';
import { formatWorkDuration } from '@/lib/work-duration';

export function serviceEnd(day: string, start: string, minutes: number, language: string) {
  if (!day || !start || !minutes) return '';
  const instant = romeWallTimeToUtc(day, start);
  if (!instant) return '';
  const end = new Date(Date.parse(instant) + minutes * 60_000).toISOString();
  return formatRomeDateTime(end, language, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    ...(romeDateOf(end) !== day && { day: 'numeric', month: 'short' }),
  });
}

export function ServiceSchedule({ day, start, minutes }: { day: string; start: string; minutes: number | null }) {
  const { t, i18n } = useTranslation();
  const end = minutes && serviceEnd(day, start, minutes, i18n.language);
  if (!minutes || !end) return null;
  return (
    <dl aria-live="polite" data-testid="service-schedule" className="grid grid-cols-3 gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm tabular-nums">
      {[
        [t('requestWizard.who.start'), start],
        [t('requestWizard.who.end'), end],
        [t('requestWizard.who.duration'), formatWorkDuration(minutes, t)],
      ].map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-1 font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
