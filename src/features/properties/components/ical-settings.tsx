import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarOff, CalendarSync, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { BrandLogo } from '@/components/shared/brand-logo';
import { ChannelPill } from '@/components/shared/channel-chip';
import { ManualHint } from '@/components/shared/manual-hint';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import { formatDateTime } from '@/lib/utils';
import {
  useAddPropertyIcalFeed,
  usePropertyIcalFeeds,
  useRemovePropertyIcalFeed,
  useSyncPropertyIcalFeed,
} from '@/queries/use-property-ical';
import type { PropertyIcalFeed, PropertyIcalFeedChannel, PropertyIcalImportStatus } from '@/types/property-ical';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { IcalExportSection } from './ical-export-section';

interface IcalSettingsProps {
  propertyId: string;
}

type TranslateFn = (key: string) => string;

const LABEL_MAX_LENGTH = 60;
const CHANNELS: PropertyIcalFeedChannel[] = ['Airbnb', 'BookingCom', 'Other'];
const LOGO_CHANNELS = CHANNELS.filter((channel) => channel !== 'Other');

const STATUS_BADGE: Record<PropertyIcalImportStatus, BadgeProps['variant']> = {
  Success: 'success',
  PartialFailure: 'warning',
  Failure: 'destructive',
  Syncing: 'secondary',
};

export function IcalSettings({ propertyId }: IcalSettingsProps) {
  const { t } = useTranslation();
  const feeds = usePropertyIcalFeeds(propertyId);
  const removeFeed = useRemovePropertyIcalFeed(propertyId);
  const [feedToRemove, setFeedToRemove] = useState<PropertyIcalFeed | null>(null);

  const openRemove = (feed: PropertyIcalFeed) => {
    removeFeed.reset();
    setFeedToRemove(feed);
  };

  const closeRemove = () => {
    setFeedToRemove(null);
    removeFeed.reset();
  };

  const confirmRemove = () => {
    if (!feedToRemove) return;
    removeFeed.mutate(feedToRemove.id, { onSuccess: () => setFeedToRemove(null) });
  };

  return (
    <div className="@container min-w-0" data-testid="property-ical-settings">
      <div className="grid min-w-0 gap-4 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] @3xl:items-start">
        <InfoCard
          icon={CalendarSync}
          title={t('ical.title')}
          hint={
            <ManualHint page="canali-channel-manager" anchor="collegare-un-calendario-ical" title={t('ical.title')}>
              {t('ical.description')}
            </ManualHint>
          }
        >
          <section className="space-y-3" aria-labelledby="ical-feeds-title" data-guide="ical">
            <h3 id="ical-feeds-title" className="sr-only">
              {t('ical.feedsTitle')}
            </h3>
            {feeds.isLoading ? (
              <div className="flex justify-center py-4" data-testid="ical-feeds-loading">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : feeds.isError ? (
              <div className="space-y-2 rounded-md border border-destructive/40 p-3" role="alert">
                <p className="text-sm text-destructive">{t('ical.feedsLoadError')}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void feeds.refetch()}>
                  {t('ical.retry')}
                </Button>
              </div>
            ) : !feeds.data?.length ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border bg-background px-4 py-4">
                <span aria-hidden="true" className="flex shrink-0 items-center gap-2">
                  {LOGO_CHANNELS.map((value) => (
                    <BrandLogo key={value} brand={value} variant="tile" className="h-10 w-[4.5rem] rounded-xl" />
                  ))}
                  <span className="cz-icon-tile rounded-xl bg-muted text-foreground/70 ring-1 ring-border [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]">
                    <CalendarOff strokeWidth={1.75} />
                  </span>
                </span>
                <p className="min-w-0 flex-1 basis-40 text-sm text-foreground/75">{t('ical.noFeeds')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {feeds.data.map((feed) => (
                  <FeedRow
                    key={feed.id}
                    propertyId={propertyId}
                    feed={feed}
                    onRemove={() => openRemove(feed)}
                    removing={removeFeed.isPending && removeFeed.variables === feed.id}
                  />
                ))}
              </ul>
            )}
          </section>

          <AddFeedForm propertyId={propertyId} />
        </InfoCard>

        <IcalExportSection propertyId={propertyId} />
      </div>

      <Dialog open={feedToRemove !== null} onOpenChange={(open) => !open && closeRemove()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('ical.removeTitle')}</DialogTitle>
            <DialogDescription>
              {feedToRemove && t('ical.removeDescription', { name: feedName(feedToRemove, t) })}{' '}
              {feedToRemove && t('channels.blockCount', { count: feedToRemove.blockCount })}
            </DialogDescription>
          </DialogHeader>
          {removeFeed.isError && (
            <p className="text-sm text-destructive" role="alert">
              {getProblemMessage(removeFeed.error, t) ?? t('ical.feedRemoveFailed')}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeRemove}>
              {t('ical.cancel')}
            </Button>
            <Button type="button" variant="destructive" onClick={confirmRemove} disabled={removeFeed.isPending}>
              {removeFeed.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('ical.removeConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function feedName(feed: PropertyIcalFeed, t: TranslateFn): string {
  return feed.label?.trim() || t(`ical.channels.${feed.channel}`);
}

interface FeedRowProps {
  propertyId: string;
  feed: PropertyIcalFeed;
  onRemove: () => void;
  removing: boolean;
}

function FeedRow({ propertyId, feed, onRemove, removing }: FeedRowProps) {
  const { t } = useTranslation();
  const syncFeed = useSyncPropertyIcalFeed(propertyId);
  const status = feed.lastImportStatus ?? null;
  const syncing = status === 'Syncing' || syncFeed.isPending;
  const lastError =
    status === 'Failure' || status === 'PartialFailure'
      ? translateErrorCode(feed.lastErrorCode, t) ?? feed.lastError ?? undefined
      : undefined;

  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0" data-testid="ical-feed-row">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo
            brand={feed.channel === 'Other' ? null : feed.channel}
            variant="tile"
            className="h-10 w-[4.5rem] rounded-xl"
            fallback={
              <span aria-hidden="true" className="cz-icon-tile rounded-xl bg-info-soft text-info-foreground [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]">
                <CalendarSync strokeWidth={1.75} />
              </span>
            }
          />
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {feedName(feed, t)}
              {feed.deprecated && <span className="text-xs text-muted-foreground">{t('channels.paused')}</span>}
              {feed.label?.trim() && <ChannelPill name={t(`ical.channels.${feed.channel}`)} icon={CHANNEL_ICONS[channelOf(feed.channel)]} channel={feed.channel} />}
            </p>
            {feed.maskedImportUrl && (
              <p className="truncate font-mono text-xs text-muted-foreground">{feed.maskedImportUrl}</p>
            )}
          </div>
        </div>
        <div aria-live="polite">
          <Badge variant={status ? STATUS_BADGE[status] : 'outline'} data-testid="ical-feed-status">
            {status === 'Syncing' && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            {t(status ? `ical.status.${status}` : 'ical.status.never')}
          </Badge>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {feed.lastImportAt ? t('ical.lastSync', { date: formatDateTime(feed.lastImportAt) }) : t('ical.neverSynced')}
        {' · '}
        {t('ical.blockCount', { count: feed.blockCount })}
      </p>
      {lastError && <p className="text-sm text-destructive">{lastError}</p>}
      {syncFeed.isError && (
        <p className="text-sm text-destructive" role="alert">
          {getProblemMessage(syncFeed.error, t) ?? t('ical.feedSyncFailed')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => syncFeed.mutate(feed.id)} disabled={syncing} data-guide-step={lastError ? true : undefined}>
          <RefreshCw className={syncing ? 'mr-2 h-4 w-4 animate-spin' : 'mr-2 h-4 w-4'} />
          {syncing ? t('ical.syncing') : t('ical.syncNow')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} disabled={removing}>
          <Trash2 className="mr-2 h-4 w-4" />
          {t('ical.remove')}
        </Button>
      </div>
    </li>
  );
}

function AddFeedForm({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const addFeed = useAddPropertyIcalFeed(propertyId);
  const [channel, setChannel] = useState<PropertyIcalFeedChannel>('Airbnb');
  const [label, setLabel] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const errorId = 'property-ical-add-error';

  const edit = (update: () => void) => {
    if (addFeed.isError) addFeed.reset();
    update();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const url = importUrl.trim();
    if (!url) return;
    addFeed.mutate(
      { channel, label: label.trim() || undefined, importUrl: url },
      {
        onSuccess: () => {
          setImportUrl('');
          setLabel('');
        },
      },
    );
  };

  return (
    <form className="space-y-3 border-t border-border pt-4" onSubmit={handleSubmit} aria-labelledby="ical-add-title">
      <h3 id="ical-add-title" className="text-sm font-medium">
        {t('ical.addTitle')}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="property-ical-channel">{t('ical.channelLabel')}</Label>
          <select
            id="property-ical-channel"
            value={channel}
            onChange={(e) => edit(() => setChannel(e.target.value as PropertyIcalFeedChannel))}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {CHANNELS.map((value) => (
              <option key={value} value={value}>
                {t(`ical.channels.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="property-ical-label">{t('ical.feedLabelLabel')}</Label>
          <Input
            id="property-ical-label"
            value={label}
            maxLength={LABEL_MAX_LENGTH}
            onChange={(e) => edit(() => setLabel(e.target.value))}
            placeholder={t('ical.feedLabelPlaceholder')}
          />
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-1">
          <Label htmlFor="property-ical-import">{t('ical.importUrlLabel')}</Label>
          <ManualHint page="canali-channel-manager" anchor="collegare-un-calendario-ical" title={t('ical.importUrlLabel')}>
            {t('ical.importHint')}
          </ManualHint>
        </div>
        <Input
          id="property-ical-import"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={importUrl}
          onChange={(e) => edit(() => setImportUrl(e.target.value))}
          placeholder={t('ical.importUrlPlaceholder')}
          aria-invalid={addFeed.isError || undefined}
          aria-describedby={addFeed.isError ? errorId : undefined}
        />
        {addFeed.isError && (
          <p id={errorId} className="text-sm text-destructive" role="alert">
            {getProblemMessage(addFeed.error, t) ?? t('ical.feedAddFailed')}
          </p>
        )}
      </div>
      <Button type="submit" disabled={addFeed.isPending || !importUrl.trim()}>
        {addFeed.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t('ical.addFeed')}
      </Button>
    </form>
  );
}
