import type { TFunction } from 'i18next';
import type { ReportChannel, ReportChannelShare } from '@/api/report-suite-views.api';
import { REPORT_COLORS } from './report-colors';
import type { SharePart } from './report-parts';

export const CHANNEL_COLORS: Record<ReportChannel, string> = {
  Airbnb: REPORT_COLORS.airbnb,
  BookingCom: REPORT_COLORS.booking,
  Direct: REPORT_COLORS.direct,
  Other: REPORT_COLORS.other,
};

export function channelName(channel: ReportChannel, t: TFunction): string {
  return t(`reportsSuite.channelNames.${channel}`);
}

export function shareParts(shares: readonly ReportChannelShare[], pick: (share: ReportChannelShare) => number | null, t: TFunction): SharePart[] {
  return shares
    .map((share) => ({ key: share.channel, label: channelName(share.channel, t), share: pick(share) ?? 0, color: CHANNEL_COLORS[share.channel] }))
    .filter((part) => part.share > 0);
}
