import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCampaignCommand } from '@/queries/campaigns';
import { marketingErrorText } from '../marketing-error';
import { campaignPath } from './campaign-status';

// A content already in a campaign is not saved as a second draft of the same e-mail: the copy gets its own content and its own link.
export function LibraryCampaignActions({ campaignId }: { campaignId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const command = useCampaignCommand(campaignId);
  return (
    <>
      <Button asChild>
        <Link to={campaignPath(campaignId)} data-testid="library-open-campaign">
          <ExternalLink aria-hidden="true" className="size-4" />
          {t('marketingViewer.library.openCampaign')}
        </Link>
      </Button>
      <Button
        type="button"
        variant="outline"
        loading={command.isPending}
        data-testid="library-duplicate-campaign"
        onClick={async () => {
          try {
            const result = await command.mutateAsync({ kind: 'duplicate' });
            if (result.kind === 'duplicate') {
              toast.success(t('marketingViewer.toast.duplicated'));
              navigate(campaignPath(result.id));
            }
          } catch (error) {
            toast.error(marketingErrorText(error, t));
          }
        }}
      >
        <Copy aria-hidden="true" className="size-4" />
        {t('marketingViewer.library.duplicate')}
      </Button>
    </>
  );
}
