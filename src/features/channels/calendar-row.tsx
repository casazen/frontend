import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { ChannelChip as SharedChannelChip } from '@/components/shared/channel-chip';
import { Button } from '@/components/ui/button';
import { ComplianceRow, ROW_BUTTON } from '@/features/compliance/components/compliance-row';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { propertyTabPath } from '@/features/properties/properties-paths';
import { translateErrorCode } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import type { PropertyIcalFeedChannel } from '@/types/property-ical';
import { feedHealth, needsCheck, updatedWhen, type CalendarRow, type FeedRow } from './lib/calendar-rows';

const THUMB = 'size-9 rounded-xl [&_svg]:size-[18px]';

function ChannelChip({ channel }: { channel: PropertyIcalFeedChannel }) {
  const { t } = useTranslation();
  return <SharedChannelChip testId="channels-channel" name={t(`ical.channels.${channel}`)} brand={channel} channel={channel} icon={CHANNEL_ICONS[channelOf(channel)]} />;
}

interface CalendarRowItemProps {
  row: CalendarRow;
  photoUrls?: readonly string[];
  staleAfterMinutes: number;
  now: Date;
  canWrite: boolean;
  requested: boolean;
  onSync: (row: FeedRow) => void;
  grouped?: boolean;
}

export function CalendarRowItem({ row, photoUrls, staleAfterMinutes, now, canWrite, requested, onSync, grouped }: CalendarRowItemProps) {
  const { t, i18n } = useTranslation();

  if (row.kind === 'none') {
    const connect = t('channels.connect');
    return (
      <ComplianceRow
        media={<PropertyThumb photoUrls={photoUrls} className={THUMB} />}
        title={row.propertyName}
        sub={t('channels.none')}
        testId="channels-row"
        action={
          canWrite ? (
            <Button asChild variant="outline" size="sm" className={ROW_BUTTON}>
              <Link
                to={propertyTabPath(row.propertyId, 'ical')}
                aria-label={t('dashboard.row.actionFor', { action: connect, name: row.propertyName })}
                data-testid="channels-connect"
              >
                {connect}
              </Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  const { feed } = row;
  const health = feedHealth(feed, staleAfterMinutes, now, requested);
  const syncing = health === 'syncing';
  const name = [row.propertyName, feed.label?.trim() || t(`ical.channels.${feed.channel}`)].join(', ');
  const paused = feed.deprecated === true;
  const error = health === 'failed' ? translateErrorCode(feed.lastErrorCode, t) ?? t('channels.failed') : null;
  const updated = feed.lastImportAt
    ? t('channels.lastRead', { when: updatedWhen(feed.lastImportAt, now, i18n.language) })
    : t('channels.neverUpdated');
  const syncLabel = syncing ? t('channels.syncing') : t('ical.syncNow');
  const check = !paused && needsCheck(health);

  return (
    <li className={cn('flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-s-2 border-transparent px-4 py-3',
      check && 'border-s-warning bg-warning-soft/40')} data-testid="channels-row">
      <div className="flex min-w-0 items-center gap-3">
        {!grouped && <PropertyThumb photoUrls={photoUrls} className={THUMB} />}
        <div className="min-w-0 space-y-1">
          {!grouped && <p className="font-semibold">{row.propertyName}</p>}
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <ChannelChip channel={feed.channel} />
            <span className="break-words">{feed.label}</span>
            <span>{t('channels.inbound')}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
            {paused ? <span>{t('channels.paused')}</span> : check ? (
              <span className="font-medium text-warning-foreground" data-testid="channels-check">{t('channels.checkAgain')}</span>
            ) : !syncing && feed.lastImportStatus === 'Success' ? <span className="text-success-foreground">{t('channels.success')}</span> : null}
            <span>{updated}</span>
          </div>
          {error && !paused && <p className="text-sm text-destructive" data-testid="channels-error">{error}</p>}
        </div>
      </div>
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          {check && (
            <Button asChild size="sm" className="min-h-11">
              <Link to={propertyTabPath(row.propertyId, 'ical')} data-testid="channels-repair"
                aria-label={t('dashboard.row.actionFor', { action: t('channels.checkLink'), name })}>
                {t('channels.checkLink')}
              </Link>
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className="min-h-11" disabled={syncing} onClick={() => onSync(row)}
            aria-label={t('dashboard.row.actionFor', { action: syncLabel, name })} data-testid="channels-sync">
            <RefreshCw aria-hidden="true" className={cn('mr-2 size-4 shrink-0', syncing && 'animate-spin motion-reduce:animate-none')} />
            {syncLabel}
          </Button>
        </div>
      )}
    </li>
  );
}
