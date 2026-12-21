import { AlarmClock, BellRing, CalendarPlus, CheckCircle2, Clock, FileBadge, Landmark, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { saveBlobAs } from '@/lib/file-download';
import { cn } from '@/lib/utils';
import { closePath } from '../../owner-accounting-model';
import { deadlineIcs, deadlineUid, type Deadline, type DeadlineKind, type DeadlineTone } from '../../close-journey-model';
import { useOwnerFormat } from '../../use-owner-format';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

interface DeadlineStripProps {
  deadlines: readonly Deadline[];
  bell: boolean;
  onOpen: () => void;
}

const KIND_ICON: Record<DeadlineKind, LucideIcon> = { f24: Landmark, cu: FileBadge };

const TONE: Record<DeadlineTone, { tile: string; pill: string; Icon: LucideIcon }> = {
  neutral: { tile: 'bg-primary-soft text-primary-text', pill: 'bg-muted text-foreground/80', Icon: Clock },
  warning: { tile: 'bg-warning-soft text-warning-foreground', pill: 'bg-warning-soft text-warning-foreground', Icon: AlarmClock },
  danger: { tile: 'bg-danger-soft text-danger-foreground', pill: 'bg-danger-soft text-danger-foreground', Icon: AlarmClock },
  success: { tile: 'bg-success-soft text-success-foreground', pill: 'bg-success-soft text-success-foreground', Icon: CheckCircle2 },
};

export function DeadlineStrip({ deadlines, bell, onOpen }: DeadlineStripProps) {
  const { t } = useTranslation();
  if (deadlines.length === 0) return null;

  return (
    <section aria-labelledby="journey-deadlines-title" className="space-y-2" data-testid="journey-deadlines">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="journey-deadlines-title" className="text-base font-semibold">
          {t('ownerAccounting.journey.deadlines.title')}
        </h2>
        {bell ? (
          <p className="flex items-center gap-1.5 text-sm text-foreground/70" data-testid="journey-deadlines-bell">
            <BellRing className="size-4" aria-hidden="true" />
            {t('ownerAccounting.journey.deadlines.bell')}
          </p>
        ) : null}
      </div>
      <ul role="list" className="grid gap-3 sm:grid-cols-2">
        {deadlines.map((deadline) => (
          <DeadlineCard key={deadline.kind} deadline={deadline} onOpen={onOpen} />
        ))}
      </ul>
    </section>
  );
}

function DeadlineCard({ deadline, onOpen }: { deadline: Deadline; onOpen: () => void }) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { date, month } = useOwnerFormat();
  const KindIcon = KIND_ICON[deadline.kind];
  const tone = TONE[deadline.tone];
  const title =
    deadline.kind === 'f24' ? t('ownerAccounting.journey.deadlines.f24.title', { month: month(deadline.year, deadline.month ?? 1) }) : t('ownerAccounting.journey.deadlines.cu.title', { year: deadline.year });
  const when = deadline.done
    ? t('ownerAccounting.journey.deadlines.done')
    : deadline.daysLeft === 0
      ? t('ownerAccounting.journey.deadlines.today')
      : deadline.daysLeft > 0
        ? t('ownerAccounting.journey.deadlines.in', { count: deadline.daysLeft })
        : t('ownerAccounting.journey.deadlines.late', { count: -deadline.daysLeft });
  const urgent = !deadline.done && (deadline.tone === 'danger' || deadline.tone === 'warning');

  const remind = () => {
    const ics = deadlineIcs(
      {
        uid: deadlineUid(deadline),
        day: deadline.due,
        title: t(`ownerAccounting.journey.deadlines.${deadline.kind}.event`, { month: deadline.month ? month(deadline.year, deadline.month) : '', year: deadline.year }),
        description: t(`ownerAccounting.journey.deadlines.${deadline.kind}.eventBody`),
        url: `${window.location.origin}${pathOf(closePath(deadline.year, deadline.month ?? 12))}&step=tax`,
      },
      new Date(),
    );
    saveBlobAs(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), `${deadlineUid(deadline)}.ics`);
    toast.success(t('ownerAccounting.journey.deadlines.reminded'));
  };

  return (
    <li
      className={cn('cz-enter flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4', urgent && deadline.tone === 'danger' && 'border-danger-border')}
      data-testid={`deadline-${deadline.kind}`}
      data-tone={deadline.tone}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className={cn('relative grid size-11 shrink-0 place-items-center rounded-xl', tone.tile)}>
          <KindIcon className="size-5" strokeWidth={1.75} />
          {urgent ? <span className="cz-breathe absolute -right-0.5 -top-0.5 size-3 rounded-full bg-current ring-2 ring-card" /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold leading-snug">{title}</p>
          <p className="break-words text-sm text-foreground/70">{t('ownerAccounting.journey.deadlines.due', { date: date(deadline.due) })}</p>
        </div>
        <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums', tone.pill)} data-testid={`deadline-${deadline.kind}-when`}>
          <tone.Icon className="size-3.5" aria-hidden="true" />
          {when}
        </span>
      </div>
      {deadline.done ? null : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={urgent ? 'default' : 'outline'} onClick={onOpen} data-testid={`deadline-${deadline.kind}-open`}>
            {t(`ownerAccounting.journey.deadlines.${deadline.kind}.open`)}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={remind} data-testid={`deadline-${deadline.kind}-remind`}>
            <CalendarPlus className="size-4" aria-hidden="true" />
            {t('ownerAccounting.journey.deadlines.remind')}
          </Button>
        </div>
      )}
    </li>
  );
}
