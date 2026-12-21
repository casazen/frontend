import { CalendarExportStatus } from './calendar-export';
import { CalendarDays, CircleAlert, CircleCheck, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getProblemMessage } from '@/lib/api-errors';
import { type useCalendarSyncStatus, useSyncSupplierCalendarNow } from '@/queries/supplier/use-calendar';

export function AgendaCalendarSync({ query }: { query: ReturnType<typeof useCalendarSyncStatus> }) {
  const { t, i18n } = useTranslation();
  const sync = useSyncSupplierCalendarNow();
  const status = query.data;

  if (query.isError || !status) {
    return (
      <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
        {query.isError ? t('supplier.calendarStatusLoadError') : t('supplier.checkingCalendar')}
        {query.isError && (
          <Button size="sm" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
            {t('supplier.retry')}
          </Button>
        )}
      </div>
    );
  }

  const connected = status.calendarSyncType === 'ICalFeed';
  const syncing = connected && (sync.isPending || status.lastSyncStatus === 'Syncing');
  const failed = connected && !syncing && (status.lastSyncStatus === 'Failure' || !!status.calendarSyncError);
  const completed = connected && !syncing && !failed && status.lastSyncStatus === 'Success';
  const Icon = failed ? CircleAlert : completed ? CircleCheck : CalendarDays;
  const label = !connected ? t('supplier.calendarDisconnected')
    : syncing ? t('supplier.syncInProgress')
    : failed ? t('supplier.syncError')
    : completed ? t('supplier.calendarImported')
    : t('supplier.calendarAwaitingImport');

  // The server timestamps failed attempts too. Only show the time alongside its actual outcome.
  const at = status.calendarLastSyncAt;
  const timestamp = (completed || failed) && at && Number.isFinite(Date.parse(at))
    ? new Intl.DateTimeFormat(i18n.language, {
        timeZone: 'Europe/Rome', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
      }).format(new Date(at))
    : null;

  const startSync = async () => {
    try {
      await sync.mutateAsync();
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.syncError'));
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm">
      <div role="status" className="flex min-w-0 items-start gap-2">
        <Icon aria-hidden="true" className={failed ? 'size-5 shrink-0 text-destructive' : 'size-5 shrink-0 text-primary'} />
        <div>
          <p className="font-medium">
            {label}
            {timestamp && <time dateTime={at ?? undefined} className="ml-2 font-normal text-foreground/70">{timestamp}</time>}
          </p>
          {failed && status.calendarSyncError && <p className="text-destructive">{status.calendarSyncError}</p>}
          <p className="text-foreground/80"><CalendarExportStatus status={status} /></p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {connected && (
          <Button size="sm" variant="outline" disabled={syncing} onClick={() => void startSync()}>
            <RefreshCw aria-hidden="true" className={syncing ? 'size-4 motion-safe:animate-spin' : 'size-4'} />
            {t('supplier.syncNow')}
          </Button>
        )}
        <Button size="sm" variant={connected ? 'ghost' : 'outline'} asChild>
          <Link to="/app/supplier/calendar">{connected || status.exportEnabled ? t('supplier.manageCalendar') : t('supplier.connectCalendar')}</Link>
        </Button>
      </div>
    </div>
  );
}
