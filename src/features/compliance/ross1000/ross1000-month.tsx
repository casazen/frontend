import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Send, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ErrorState } from '@/components/shared/error-state';
import { ManualHint } from '@/components/shared/manual-hint';
import { OneByOneDialog } from '@/components/shared/one-by-one-dialog';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { ComplianceConfigureLink } from '@/features/compliance/components/compliance-configure-link';
import { formatPeriod } from '@/features/compliance/lib/archive-model';
import { useOneByOne } from '@/hooks/use-one-by-one';
import { formatStayDate } from '@/lib/stay-dates';
import { sendRoss1000Day, useRefreshRoss1000, useRoss1000File, useRoss1000Month } from '@/queries/use-ross1000-month';
import type { Ross1000MonthDay } from '@/types/ross1000.types';
import { Ross1000DayDialog } from './ross1000-day-dialog';
import { allClosedDaysSent, DAY_TONES, mayEditDay, readyDaysOf, rossErrorText, rossProblemText, stopsTheRun, wasRefused, type ReadyDay } from './ross1000-month-model';

interface Ross1000MonthProps {
  property: { id: string; name: string };
  month: string;
}

export function Ross1000MonthSection({ property, month }: Ross1000MonthProps) {
  const { t, i18n } = useTranslation();
  const query = useRoss1000Month(property.id, month);
  const file = useRoss1000File(property.id, month);
  const refresh = useRefreshRoss1000();
  const [editing, setEditing] = useState<string | null>(null);
  const [sending, setSending] = useState<ReadyDay[] | null>(null);
  const batch = useOneByOne<ReadyDay>((day) => sendRoss1000Day(property.id, day.day, day.capacity, day.hash), stopsTheRun);
  const data = query.data;
  const title = t('istatPage.ross.title', { property: property.name });
  const longDay = (day: string) => formatStayDate(day, i18n.language, { day: 'numeric', month: 'long' });

  if (query.isError && !data) {
    return <ErrorState title={t('istatPage.ross.loadError')} error={query.error} onRetry={() => void query.refetch()} testId="ross1000-month-error" />;
  }

  const days = [...(data?.days ?? [])].sort((a, b) => b.day.localeCompare(a.day));
  const ready = data ? readyDaysOf(data) : [];
  const refused = days.find(wasRefused);
  const edited = days.find((day) => day.day === editing);
  const unconfirmed = (sending ?? []).filter((day) => !day.capacityConfirmed).length;
  const startSending = async () => {
    await batch.start(sending ?? []);
    await refresh();
  };
  const closeSending = () => {
    setSending(null);
    batch.reset();
  };

  return (
    <section className="space-y-4" aria-label={title} data-testid="ross1000-month">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 flex-1 break-words text-lg font-semibold">
          {title}{' '}
          <ManualHint page="alloggiati-istat" anchor="comunicare-l-istat-della-tua-regione" title={title}>{t('ross1000.description')}</ManualHint>
        </h2>
        {data?.configured ? (
          <span className="flex flex-wrap gap-2 max-md:w-full max-md:[&>button]:flex-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-auto min-h-9 whitespace-normal pointer-coarse:min-h-11"
              loading={file.isPending}
              onClick={() => file.mutate(undefined, { onError: (error) => toast.error(rossErrorText(error, t)) })}
              data-testid="ross1000-file"
            >
              <Download aria-hidden="true" className="size-4" />
              {t('istatPage.ross.file')}
            </Button>
            {ready.length > 0 ? (
              <Button type="button" size="sm" className="h-auto min-h-9 whitespace-normal pointer-coarse:min-h-11" onClick={() => setSending(ready)} data-testid="ross1000-send-ready">
                <Send aria-hidden="true" className="size-4" />
                {t('istatPage.ross.sendReady', { count: ready.length })}
              </Button>
            ) : null}
          </span>
        ) : null}
      </div>

      {data && !data.configured ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warning-soft p-4 text-sm text-warning-foreground" data-testid="ross1000-not-configured">
          <Settings aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 basis-56"><strong className="block">{t('istatPage.ross.notConfigured.title')}</strong>{t('istatPage.ross.notConfigured.description')}</span>
          <ComplianceConfigureLink page="portals" subject={title} testId="ross1000-configure" />
        </div>
      ) : (
        <>
          {refused ? (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft p-4 text-sm text-danger-foreground" data-testid="ross1000-refused">
              <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 basis-56">
                <strong className="block">{t('istatPage.ross.rejectedOn', { date: longDay(refused.day) })}</strong>
                {t(`ross1000.states.${refused.state}`, { accepted: refused.accepted, rejected: refused.rejected })}
              </span>
              {refused.state === 'credentials_rejected' ? <ComplianceConfigureLink page="portals" subject={title} testId="ross1000-refused-configure" /> : null}
              <Button type="button" variant="outline" size="sm" className="h-auto min-h-9 whitespace-normal pointer-coarse:min-h-11" onClick={() => setEditing(refused.day)}>
                {t('istatPage.ross.fix')}
              </Button>
            </div>
          ) : null}
          {data && allClosedDaysSent(data) ? (
            <p role="status" className="flex items-start gap-3 rounded-xl bg-success-soft p-4 text-sm text-success-foreground">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t('istatPage.ross.sent')}
            </p>
          ) : null}
          <DaysTable
            days={days}
            label={t('istatPage.ross.tableLabel', { property: property.name, month: formatPeriod(month, i18n.language) })}
            loading={query.isLoading}
            onEdit={setEditing}
          />
          {days.some((day) => day.capacity !== null && !day.capacityConfirmed) ? <p className="text-sm text-muted-foreground">{t('istatPage.ross.proposedNote')}</p> : null}
          {data ? (
            <p className="text-sm text-muted-foreground">
              {t(data.canSend ? 'istatPage.ross.modeDirect' : 'istatPage.ross.modeFile')}
              {data.credentialsUpdatedAt ? ` · ${t('istatPage.ross.credentialsSet', { date: longDay(data.credentialsUpdatedAt.slice(0, 10)) })}` : ''}
            </p>
          ) : null}
        </>
      )}

      {data && edited ? <Ross1000DayDialog key={edited.day} propertyId={property.id} month={data} day={edited} onClose={() => setEditing(null)} /> : null}
      <OneByOneDialog
        open={sending !== null}
        onClose={closeSending}
        onStart={() => void startSending()}
        run={batch.state}
        title={t('istatPage.ross.send.title', { count: sending?.length ?? 0 })}
        description={t('istatPage.ross.send.description')}
        confirmLabel={t('istatPage.ross.send.confirm')}
        summary={(run) => (run.done > 0 ? t('istatPage.ross.send.done', { count: run.done }) : t('istatPage.ross.send.none'))}
        stoppedNote={t('istatPage.ross.send.stopped')}
        labelOf={(day) => longDay(day.day)}
        reasonOf={(error) => rossErrorText(error, t)}
      >
        <p className="text-sm">{(sending ?? []).map((day) => longDay(day.day)).join(', ')}</p>
        {unconfirmed > 0 ? <p className="text-sm font-medium text-warning-foreground">{t('istatPage.ross.send.unconfirmed', { count: unconfirmed })}</p> : null}
      </OneByOneDialog>
    </section>
  );
}

function DaysTable({ days, label, loading, onEdit }: { days: Ross1000MonthDay[]; label: string; loading: boolean; onEdit: (day: string) => void }) {
  const { t, i18n } = useTranslation();
  const dayName = (day: Ross1000MonthDay) => formatStayDate(day.day, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  const status = (day: Ross1000MonthDay) => (
    <span className="inline-block">
      <StatusPill tone={DAY_TONES[day.state] ?? 'neutral'} data-testid="ross1000-day-state" data-state={day.state}>{t(`istatPage.ross.state.${day.state}`)}</StatusPill>
      {day.problem ? <span className="mt-1 block text-sm text-destructive">{rossProblemText(day.problem, t)}</span> : null}
    </span>
  );
  const proposed = (day: Ross1000MonthDay) =>
    day.capacity && !day.capacityConfirmed ? <span className="block text-xs text-warning-foreground">{t('istatPage.ross.proposed')}</span> : null;
  const rooms = (day: Ross1000MonthDay) => {
    if (!day.capacity) return '—';
    if (!day.capacity.open) return t('istatPage.ross.closed');
    return <>{day.capacity.occupiedRooms} / {day.capacity.availableRooms}{proposed(day)}</>;
  };
  const beds = (day: Ross1000MonthDay) => (day.capacity?.open ? `${day.present} / ${day.capacity.availableBeds}` : '—');
  const actions = (day: Ross1000MonthDay) =>
    mayEditDay(day) ? (
      <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={() => onEdit(day.day)} aria-label={t('istatPage.ross.editOf', { date: dayName(day) })}>
        {t('istatPage.ross.edit')}
      </Button>
    ) : null;
  const columns: DataColumn<Ross1000MonthDay>[] = [
    { key: 'day', header: t('istatPage.ross.columns.day'), rowHeader: true, className: 'whitespace-nowrap', cell: dayName },
    { key: 'arrivals', header: t('istatPage.ross.columns.arrivals'), align: 'end' },
    { key: 'present', header: t('istatPage.ross.columns.present'), align: 'end' },
    { key: 'rooms', header: t('istatPage.ross.columns.rooms'), align: 'end', cell: rooms },
    { key: 'beds', header: t('istatPage.ross.columns.beds'), align: 'end', cell: beds },
    { key: 'state', header: t('istatPage.ross.columns.status'), cell: status },
  ];
  return (
    <DataView
      label={label}
      rows={days}
      columns={columns}
      isLoading={loading}
      rowKey={(day) => day.day}
      rowTestId={(day) => `ross1000-day-${day.day}`}
      rowActions={actions}
      empty={{ icon: CheckCircle2, title: t('istatPage.ross.empty'), description: t('istatPage.ross.emptyHint') }}
      renderCard={(day) => (
        <div className="grid gap-2">
          <p className="font-semibold">{dayName(day)}</p>
          <p className="text-sm text-muted-foreground">
            {[
              t('istatPage.ross.card', { count: day.arrivals }),
              t('istatPage.ross.cardPresent', { count: day.present }),
              day.capacity ? (day.capacity.open ? t('istatPage.ross.cardRooms', { occupied: day.capacity.occupiedRooms, available: day.capacity.availableRooms }) : t('istatPage.ross.closed')) : null,
            ].filter(Boolean).join(' · ')}
            {proposed(day)}
          </p>
          <span className="flex flex-wrap items-center justify-between gap-2">{status(day)}{actions(day)}</span>
        </div>
      )}
    />
  );
}
