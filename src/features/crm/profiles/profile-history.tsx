import { CalendarX2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { DataView, type DataColumn } from '@/components/ui/data-view';
import { formatDay, formatMoney } from '@/features/crm/lib/crm-format';
import { ChannelBadge } from '@/features/crm/lib/channel-badge';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import type { CrmProfileStay } from '@/types/crm.types';

interface ProfileHistoryProps {
  stays: CrmProfileStay[];
  truncated: boolean;
  photosOf?: (propertyId: string) => readonly string[] | undefined;
}

export function ProfileHistory({ stays, truncated, photosOf }: ProfileHistoryProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;

  const dates = (stay: CrmProfileStay) =>
    t('crm.detail.history.range', { from: formatDay(stay.checkInDate, language) ?? '', to: formatDay(stay.checkOutDate, language) ?? '' });
  const nights = (stay: CrmProfileStay) => t('crm.detail.history.nights', { count: stay.nights });
  const channel = (stay: CrmProfileStay) => <ChannelBadge channel={stay.channel} portal={stay.channelLabel} />;

  const columns: DataColumn<CrmProfileStay>[] = [
    {
      key: 'property',
      header: t('crm.detail.history.columns.property'),
      rowHeader: true,
      cell: (stay) => (
        <span className="flex min-w-0 items-center gap-3">
          <PropertyThumb photoUrls={photosOf?.(stay.propertyId)} className="h-10 w-14" />
          <span className="block min-w-0 break-words">
            {stay.propertyName}
            <span className="block text-sm font-normal text-foreground/70">{nights(stay)}</span>
          </span>
        </span>
      ),
    },
    { key: 'dates', header: t('crm.detail.history.columns.dates'), cell: dates },
    { key: 'channel', header: t('crm.detail.history.columns.channel'), cell: channel },
    { key: 'status', header: t('crm.detail.history.columns.status'), cell: (stay) => <StatusBadge kind="booking" status={stay.status} /> },
    { key: 'total', header: t('crm.detail.history.columns.total'), align: 'end', cell: (stay) => formatMoney(stay.total, language) },
  ];

  return (
    <PlainSection title={t('crm.detail.history.title')} count={stays.length} data-testid="crm-history">
      <DataView
        label={t('crm.detail.history.title')}
        rows={stays}
        columns={columns}
        rowKey={(stay) => stay.bookingId}
        cardsUntil="lg"
        testId="crm-history-list"
        empty={{
          icon: CalendarX2,
          title: t('crm.detail.history.empty.title'),
          description: t('crm.detail.history.empty.description'),
        }}
        renderCard={(stay) => (
          <div className="flex min-w-0 gap-3">
            <PropertyThumb photoUrls={photosOf?.(stay.propertyId)} className="h-14 w-20" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-0 break-words font-medium">{stay.propertyName}</p>
                <StatusBadge kind="booking" status={stay.status} />
              </div>
              <p className="text-sm text-foreground/70">
                {dates(stay)} · {nights(stay)}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-sm text-foreground/70">
                {channel(stay)}
                <span>{formatMoney(stay.total, language)}</span>
              </p>
            </div>
          </div>
        )}
        footer={
          truncated ? (
            <p className="text-sm text-foreground/70" data-testid="crm-history-truncated">
              {t('crm.detail.history.truncated', { count: stays.length })}
            </p>
          ) : undefined
        }
      />
    </PlainSection>
  );
}
