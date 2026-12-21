import { useState } from 'react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { CalendarExport } from './components/calendar-export';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { HelpTip } from '@/components/ui/help-tip';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useCalendarSyncStatus, useDisconnectIcalFeed, useSetIcalFeed, useSyncSupplierCalendarNow } from '@/queries/supplier/use-calendar';
import { getProblemMessage } from '@/lib/api-errors';
import { CalendarDays, CalendarSync, Loader2, RefreshCw } from 'lucide-react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { IcalGuideInline } from './ical-help-page';

/** The calendars a supplier most often reads its iCal link from: their logos say «yours works too» faster than a list of names. */
const ICAL_APPS = ['Apple Calendar', 'Outlook', 'Google Calendar', 'Airbnb', 'Booking.com'] as const;

export function SupplierCalendarSyncPage() {
  const { t } = useTranslation();
  const { data: syncStatus, isLoading, isError, refetch } = useCalendarSyncStatus();
  const setIcalFeedMutation = useSetIcalFeed();
  const syncNowMutation = useSyncSupplierCalendarNow();
  const disconnectMutation = useDisconnectIcalFeed();

  const [showIcalDialog, setShowIcalDialog] = useState(false);
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const [icalUrl, setIcalUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const { flags } = useFeatureFlags();
  const inSettings = flags.supplierPortalLayout;
  const header = (
    <ServicePageHeader icon={CalendarSync} title={inSettings ? t('supplier.settingsFrame.sections.calendari.title') : t('supplier.calendarSyncTitle')} description={t('supplier.calendarSyncDescription')} crumbs="auto" />
  );

  if (isLoading) {
    return (
      <div className="min-w-0 space-y-6">
        {header}
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-w-0 space-y-6">
        {header}
        <Alert
          variant="danger"
          action={
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              {t('supplier.retry')}
            </Button>
          }
        >
          {t('supplier.calendarStatusLoadError')}
        </Alert>
      </div>
    );
  }

  const hasIcal = syncStatus?.calendarSyncType === 'ICalFeed' && syncStatus?.icalFeedUrl;
  const syncing = syncStatus?.lastSyncStatus === 'Syncing';
  const synced = syncStatus?.lastSyncStatus === 'Success';
  const hasError = !syncing && (syncStatus?.lastSyncStatus === 'Failure' || !!syncStatus?.calendarSyncError);

  const openIcalDialog = () => {
    setIcalUrl(syncStatus?.icalFeedUrl ?? '');
    setShowIcalDialog(true);
  };

  const handleSaveIcal = async () => {
    if (!icalUrl.trim()) return;
    setSaving(true);
    try {
      await setIcalFeedMutation.mutateAsync(icalUrl.trim());
      toast.success(t('supplier.syncSuccess'));
      setShowIcalDialog(false);
      setIcalUrl('');
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.icalSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectMutation.mutateAsync();
      toast.success(t('supplier.icalDisconnected'));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.icalDisconnectError'));
    }
  };

  const handleSyncNow = async () => {
    try {
      await syncNowMutation.mutateAsync();
      toast.success(t('supplier.syncSuccess'));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.syncError'));
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      {header}

      {hasIcal ? (
        <Alert
          variant={hasError ? 'warning' : synced ? 'success' : 'info'}
          action={
            <>
              <Button size="sm" variant="outline" disabled={syncing || syncNowMutation.isPending} onClick={() => void handleSyncNow()}>
                <RefreshCw className={`mr-1 h-3 w-3 ${syncing || syncNowMutation.isPending ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                {t('supplier.syncNow')}
              </Button>
              <Button size="sm" variant="outline" onClick={openIcalDialog}>
                {t('supplier.edit')}
              </Button>
              <Button size="sm" variant="outline" data-testid="ical-disconnect" onClick={() => setConfirmingDisconnect(true)}>
                {t('supplier.icalDisconnect')}
              </Button>
            </>
          }
        >
          <p className="font-medium">{t('supplier.icalConnected')}</p>
          <p className="break-all">{syncStatus?.icalFeedUrl}</p>
          {syncing && (
            <p className="mt-1 flex items-center gap-1 text-xs" role="status">
              <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              {t('supplier.syncInProgress')}
            </p>
          )}
          {synced && <p className="mt-1 text-xs">{t('supplier.syncCompleted')}</p>}
          {!syncing && syncStatus?.calendarLastSyncAt && (
            <p className="mt-1 text-xs">
              {t('supplier.lastSync')}: {new Date(syncStatus.calendarLastSyncAt).toLocaleString()}
            </p>
          )}
        </Alert>
      ) : (
        <PlainSection title={t('supplier.icalFeed')}>
          <p className="text-foreground/70">{t('supplier.icalFeedHint')}</p>
          <ul className="flex flex-wrap items-center gap-2" aria-label={t('supplier.icalFeedApps')} data-testid="ical-feed-apps">
            {ICAL_APPS.map((app) => (
              <li key={app}>
                <BrandLogo
                  brand={app}
                  variant="tile"
                  label={app}
                  fallback={
                    <span className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-white px-3 text-sm font-medium ring-1 ring-border">
                      <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                      {app}
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
          <Button className="mt-2" onClick={openIcalDialog}>
            {t('supplier.pasteIcalUrl')}
          </Button>
        </PlainSection>
      )}

      {(syncStatus?.pendingFreeEventsCount ?? 0) > 0 && (
        <Alert
          variant="warning"
          data-testid="calendar-free-events-note"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/app/supplier/availability">{t('supplier.freeEventsSyncNoteCta')}</Link>
            </Button>
          }
        >
          {t('supplier.freeEventsSyncNote', { count: syncStatus?.pendingFreeEventsCount })}
        </Alert>
      )}

      {hasError && (
        <Alert variant="danger">
          <p className="font-medium">{t('supplier.syncError')}</p>
          <p>{syncStatus?.calendarSyncError}</p>
        </Alert>
      )}

      {syncStatus && <CalendarExport status={syncStatus} refresh={() => void refetch()} />}
      {inSettings ? <IcalGuideInline /> : null}
      <Dialog open={showIcalDialog} onOpenChange={setShowIcalDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('supplier.icalFeedUrlTitle')}</DialogTitle>
            <DialogDescription>{t('supplier.icalFeedUrlDescription')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Label htmlFor="ical-url">{t('supplier.icalFeedUrlLabel')}</Label>
                <HelpTip
                  label={t('supplier.help.icalTooltipLabel')}
                  learnMoreHref="/app/supplier/help/ical"
                  learnMoreLabel={t('supplier.help.icalTooltipCta')}
                >
                  {t('supplier.help.icalTooltipText')}
                </HelpTip>
              </div>
              <Input
                id="ical-url"
                className="mt-2"
                value={icalUrl}
                onChange={(e) => setIcalUrl(e.target.value)}
                placeholder="https://calendar.google.com/calendar/ical/..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setShowIcalDialog(false)} disabled={saving}>
              {t('shared.cancel')}
            </Button>
            <Button onClick={() => void handleSaveIcal()} disabled={saving || !icalUrl.trim()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('supplier.saveAndSync')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={confirmingDisconnect}
        onOpenChange={setConfirmingDisconnect}
        title={t('supplier.icalDisconnectTitle')}
        description={t('supplier.icalDisconnectDescription')}
        confirmLabel={t('supplier.icalDisconnect')}
        consequences={[t('supplier.icalDisconnectReopens'), t('supplier.icalDisconnectEvents')]}
        isLoading={disconnectMutation.isPending}
        onConfirm={handleDisconnect}
      />
    </div>
  );
}
