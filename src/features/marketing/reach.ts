import { useMarketingSettings } from '@/queries/marketing-settings';
import type { SegmentPreviewResult } from '@/types/campaign.types';

// `count` leaves out the guests who already got this month's e-mails and `eligible` does not: only a group nobody could receive in any
// month stops a campaign, because one scheduled for next month still reaches the guests capped now. While e-mails are paused the server
// counts nobody for that reason alone, so it is not a monthly cap.
export function reachOf(result: SegmentPreviewResult | null | undefined, paused: boolean): { unreachable: boolean; capped: boolean } {
  if (!result) return { unreachable: false, capped: false };
  const eligible = result.eligible ?? result.count;
  return { unreachable: eligible === 0, capped: !paused && result.count === 0 && eligible > 0 };
}

// A monthly limit of 0 pauses marketing e-mails: a campaign that left anyway would be marked sent without a single e-mail.
export function useEmailsPaused(): boolean {
  return useMarketingSettings().data?.monthlyEmailLimit === 0;
}

const utcMonth = (date: Date) => date.getUTCFullYear() * 12 + date.getUTCMonth();

// The server counts the monthly e-mails per UTC month, at the moment the campaign leaves.
export const inThisMonth = (date: Date) => utcMonth(date) <= utcMonth(new Date());
