import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChannelName } from '@/features/bookings/components/booking-facts';
import { CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import type { PerformanceGroupBy, PerformanceRow } from '@/types/report.types';
import { OVERVIEW_METRICS, formatMetric, labelOf, metricDelta, metricValue, overviewFormat, type OverviewMetric } from './overview-model';

interface ReportTableFrameProps {
  caption: string;
  testId: string;
  children: ReactNode;
}

/**
 * A table of figures that scrolls sideways on a phone instead of squeezing its columns: the scrolling box is a region of its own, so
 * the keyboard can reach it.
 */
export function ReportTableFrame({ caption, testId, children }: ReportTableFrameProps) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-testid={`${testId}-scroll`}
    >
      <table className="w-full min-w-[34rem] border-collapse text-sm" data-testid={testId}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

interface FigureCellProps {
  value: string | null;
  previous?: string | null;
  delta?: string | null;
}

export function FigureCell({ value, previous, delta }: FigureCellProps) {
  const { t } = useTranslation();
  const na = t('reports.overview.na');
  const comparison = previous !== undefined && (value !== null || previous !== null || delta);

  return (
    <td className="px-3 py-2 text-right align-top tabular-nums">
      <div className="font-medium">{value ?? na}</div>
      {comparison ? (
        <div className="text-xs text-foreground/70">
          {t('reports.overview.table.previous', { value: previous ?? na })}
          {delta ? ` (${delta})` : ''}
        </div>
      ) : null}
    </td>
  );
}

interface PerformanceTableProps {
  rows: readonly PerformanceRow[];
  total: PerformanceRow;
  groupBy: Exclude<PerformanceGroupBy, 'none'>;
  compared: boolean;
  currency: string;
  /** The photos of each property by its id, for the cover next to its name when the rows are the properties. */
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
  testId?: string;
}

function RowName({ row, groupBy, propertyPhotos }: { row: PerformanceRow; groupBy: Exclude<PerformanceGroupBy, 'none'>; propertyPhotos?: ReadonlyMap<string, readonly string[]> }) {
  const { t } = useTranslation();
  const name = labelOf(row, groupBy, t);
  if (groupBy === 'channel') return <ChannelName name={name} brand={row.key} icon={CHANNEL_ICONS[channelOf(row.key)]} />;
  if (row.propertyId) return <PropertyNameWithThumb name={name} photoUrls={propertyPhotos?.get(row.propertyId)} />;
  return <span className="break-words">{name}</span>;
}

export function PerformanceTable({ rows, total, groupBy, compared, currency, propertyPhotos, testId = 'reports-performance-table' }: PerformanceTableProps) {
  const { t, i18n } = useTranslation();
  const format = useMemo(() => overviewFormat(i18n.language, currency), [i18n.language, currency]);
  const names: Record<OverviewMetric, string> = {
    occupancy: t('reports.overview.tiles.occupancy'),
    revenue: t('reports.overview.tiles.revenue'),
    adr: t('reports.overview.tiles.adr'),
    revPar: t('reports.overview.tiles.revPar'),
  };

  const deltaText = (metric: OverviewMetric, value: number | null) => {
    if (value === null) return null;
    return metric === 'occupancy' ? t('reports.overview.table.deltaPoints', { value: format.signedNumber(value) }) : format.signedPercent(value);
  };
  const cells = (row: PerformanceRow) =>
    OVERVIEW_METRICS.map((metric) => {
      const value = metricValue(row.figures, metric);
      const before = metricValue(row.previousYear, metric);
      return (
        <FigureCell
          key={metric}
          value={value === null ? null : formatMetric(format, metric, value)}
          previous={compared ? (before === null ? null : formatMetric(format, metric, before)) : undefined}
          delta={compared ? deltaText(metric, metricDelta(row, metric)) : undefined}
        />
      );
    });

  return (
    <ReportTableFrame caption={t(groupBy === 'channel' ? 'reports.overview.table.caption.channel' : 'reports.overview.table.caption.property')} testId={testId}>
      <thead>
        <tr className="border-b border-border">
          <th scope="col" className="px-3 py-2 text-left font-medium">
            {t(groupBy === 'channel' ? 'reports.overview.table.name.channel' : 'reports.overview.table.name.property')}
          </th>
          {OVERVIEW_METRICS.map((metric) => (
            <th key={metric} scope="col" className="px-3 py-2 text-right font-medium">
              {names[metric]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-b border-border" data-testid={`${testId}-row`}>
            <th scope="row" className="px-3 py-2 text-left align-top font-medium">
              <RowName row={row} groupBy={groupBy} propertyPhotos={propertyPhotos} />
            </th>
            {cells(row)}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-border" data-testid={`${testId}-total`}>
          <th scope="row" className="px-3 py-2 text-left align-top font-semibold">
            {t('reports.overview.table.total')}
          </th>
          {cells(total)}
        </tr>
      </tfoot>
    </ReportTableFrame>
  );
}
