import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { campaignsApi } from '@/api/campaigns.api';
import type { Campaign } from '@/types/campaign.types';

export type LibraryStudioNotice = 'pending' | 'follows' | 'sent';

// The server keeps the words of a send due within a minute, as of a send under way: the notice says the same.
const SENDING_MARGIN_MS = 60_000;

const NOTICE_KEYS: Record<LibraryStudioNotice, string> = {
  pending: 'marketingHub.studio.pendingNotice',
  follows: 'marketingViewer.library.followsNotice',
  sent: 'marketingViewer.library.sentNotice',
};

export function libraryStudioNoticeOf(campaign: Pick<Campaign, 'status' | 'scheduledAt'>, now = Date.now()): LibraryStudioNotice | null {
  switch (campaign.status) {
    case 'Draft':
      return null;
    case 'PendingApproval':
      return 'pending';
    case 'Approved':
      return 'follows';
    case 'Scheduled':
      return campaign.scheduledAt !== null && Date.parse(campaign.scheduledAt) > now + SENDING_MARGIN_MS ? 'follows' : 'sent';
    default:
      return 'sent';
  }
}

export function useLibraryStudioNotice(campaignId: string | null | undefined): string | undefined {
  const { t } = useTranslation();
  const notice = useQuery({
    queryKey: ['campaigns', campaignId, 'status'],
    queryFn: () => campaignsApi.getCampaignById(campaignId as string),
    enabled: Boolean(campaignId),
    refetchOnMount: 'always',
    select: (campaign) => libraryStudioNoticeOf(campaign),
  });
  return campaignId && notice.data ? t(NOTICE_KEYS[notice.data]) : undefined;
}
