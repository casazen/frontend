import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, CloudOff } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand-logo';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { Button } from '@/components/ui/button';
import { useListingStatus } from '@/queries/use-listing-status';
import { cn } from '@/lib/utils';
import type { ChannelPublishStatus, ListingPropertySummary } from '@/types';
import { firstStepToFix } from '../wizard/channels-model';
import { propertyWizardPath } from '../properties-paths';
import { useChannelName } from './channel-name';
import { ChannelTag } from './channel-tag';
import { OutsideChangeDialog } from './outside-change-dialog';

export function SyncDelayedBadge({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <span
      className={cn('inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', STATUS_TONE_CLASSES.warning, className)}
      data-testid="sync-delayed-badge"
    >
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 break-words">{t('listingStatus.syncDelayed')}</span>
    </span>
  );
}

interface SummaryProps {
  propertyId: string;
  worstStatus: ChannelPublishStatus;
  syncAlert: boolean;
  canWrite: boolean;
}

export function ChannelSummary({ propertyId, worstStatus, syncAlert, canWrite }: SummaryProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-w-0 flex-col items-start gap-1" data-testid="channel-summary" data-status={worstStatus}>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <StatusBadge kind="channel" status={worstStatus} look="pill" />
        {syncAlert ? <SyncDelayedBadge /> : null}
      </div>
      {canWrite && worstStatus === 'ToFix' ? (
        <Button asChild variant="link" size="sm" className="h-auto min-h-11 p-0 md:min-h-0">
          <Link to={propertyWizardPath(propertyId, 'channels')} data-testid="channel-fix">
            {t('listingStatus.fix')}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

interface ChannelsCellProps extends Pick<SummaryProps, 'propertyId' | 'canWrite'> {
  /** The site of the agency shows the property: it is a channel as the others. */
  onSite?: boolean;
  summary: ListingPropertySummary | undefined;
  known: boolean;
}

export function ChannelsCell({ propertyId, summary, known, canWrite, onSite = false }: ChannelsCellProps) {
  const { t } = useTranslation();
  const channelName = useChannelName();

  if (!known) {
    return (
      <span className="text-foreground/70" data-testid="channels-unknown">
        <span aria-hidden="true">–</span>
        <span className="sr-only">{t('property.list.channelsUnknown')}</span>
      </span>
    );
  }

  const names = [...(summary?.channels ?? []).map(channelName), ...(onSite ? [t('listingStatus.site')] : [])];
  // Published everywhere: the names say it all.
  const status = summary && (names.length === 0 || summary.worstStatus !== 'Published' || summary.syncAlert) ? summary : null;

  return names.length > 0 || status ? (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {names.length > 0 ? (
        <ul data-testid="channel-names">
          {names.map((name) => <li key={name} className="text-foreground"><ChannelTag name={name} /></li>)}
        </ul>
      ) : null}
      {status ? <ChannelSummary propertyId={propertyId} worstStatus={status.worstStatus} syncAlert={status.syncAlert} canWrite={canWrite} /> : null}
    </div>
  ) : (
    <span className="text-foreground/70">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t('property.list.noChannels')}</span>
    </span>
  );
}

interface DetailProps {
  propertyId: string;
  canWrite: boolean;
  /** The CIN of the property is valid: a CIN that is missing is fixed in the last step of the wizard, where «Correggi» leads. Unknown by default. */
  cinValid?: boolean;
}

/**
 * The listing of a property on each channel, for its sheet (NF-09, NF-27, NF-38): one badge for each channel in words and with an icon (green
 * published, yellow sending or accepted, red to fix, grey managed on the channel or draft), «Sincronizzazione in ritardo» when the status
 * says so, the reason in simple words for a channel to fix and «Correggi», which opens the wizard at the first step that lacks data.
 * Nothing while the property was never published: there is nothing to tell.
 */
export function MultiChannelStatus({ propertyId, canWrite, cinValid }: DetailProps) {
  const { t } = useTranslation();
  const channelName = useChannelName();
  const status = useListingStatus(propertyId);
  const [outsideOpen, setOutsideOpen] = useState(false);
  const rows = status.data?.channels ?? [];
  const outsideRows = rows.filter((row) => row.changedOutside.length > 0);

  if (status.isLoading) return null;
  if (status.isError) {
    return (
      <p className="text-sm text-foreground/70" data-testid="multi-channel-status-error">
        {t('listingStatus.loadFailed')}
      </p>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-foreground/70" data-testid="multi-channel-status-empty">
        <CloudOff aria-hidden="true" className="size-4 shrink-0" />
        {t('listingStatus.none')}
      </p>
    );
  }

  const toFix = rows.some((row) => row.status === 'ToFix' || row.missing.length > 0);

  return (
    <div className="space-y-3" data-testid="multi-channel-status">
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.channel} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0" data-testid={`multi-channel-${row.channel}`} data-status={row.status}>
            <BrandLogo
              brand={row.channel}
              variant="chip"
              label={channelName(row.channel)}
              fallback={<span className="min-w-0 break-words text-sm font-medium">{channelName(row.channel)}</span>}
            />
            <span className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
              {row.syncAlert ? <SyncDelayedBadge /> : null}
              <StatusBadge kind="channel" status={row.status} />
            </span>
            {row.status === 'ToFix' && row.reason ? <span className="basis-full text-sm text-foreground/70">{row.reason}</span> : null}
          </li>
        ))}
      </ul>
      {outsideRows.length > 0 ? (
        <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg bg-muted p-3" role="status" data-testid="multi-channel-outside">
          <p className="min-w-0 flex-1 text-sm">{t('listingStatus.outside.notice')}</p>
          {canWrite ? (
            <Button type="button" size="sm" variant="outline" className="min-h-11 md:min-h-0" onClick={() => setOutsideOpen(true)} data-testid="multi-channel-outside-choose">
              {t('listingStatus.outside.choose')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {canWrite && toFix ? (
        <Button asChild size="sm" variant="outline" className="min-h-11 md:min-h-0">
          <Link to={propertyWizardPath(propertyId, firstStepToFix(status.data, cinValid))} data-testid="multi-channel-fix">
            {t('listingStatus.fix')}
          </Link>
        </Button>
      ) : null}
      {canWrite && outsideRows.length > 0 ? <OutsideChangeDialog open={outsideOpen} onOpenChange={setOutsideOpen} propertyId={propertyId} rows={outsideRows} /> : null}
    </div>
  );
}
