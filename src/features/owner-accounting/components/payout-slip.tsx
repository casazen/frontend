import { FileDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useDownloadPayoutSlip } from '@/queries/use-owner-settlement';
import type { OwnerPayout } from '@/types';
import { messageOf } from '../owner-accounting-model';

export function PayoutSlip({ payout, showNumber = true }: { payout: OwnerPayout; showNumber?: boolean }) {
  const { flags } = useFeatureFlags();
  if (!isFeatureEnabled(flags, 'ownerSettlementRules')) return null;
  return <SlipDownload payout={payout} showNumber={showNumber} />;
}

function SlipDownload({ payout, showNumber }: { payout: OwnerPayout; showNumber: boolean }) {
  const { t, i18n } = useTranslation();
  const download = useDownloadPayoutSlip();
  const number = typeof payout.slipNumber === 'number' ? payout.slipNumber : null;
  const label = number === null ? t('ownerSettlement.slip.download') : t('ownerSettlement.slip.downloadNumber', { number });

  const onDownload = async () => {
    try {
      await download.mutateAsync({ payoutId: payout.id, language: i18n.language, fileName: t('ownerSettlement.slip.fileName', { number: number ?? payout.paidOn }) });
    } catch (error) {
      toast.error(messageOf(error, t));
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="payout-slip">
      {showNumber && number !== null ? (
        <span className="text-sm font-medium" data-testid="payout-slip-number">
          {t('ownerSettlement.slip.number', { number })}
        </span>
      ) : null}
      <Button type="button" size="sm" variant="outline" loading={download.isPending} onClick={() => void onDownload()} aria-label={label} data-testid="payout-slip-download">
        <FileDown aria-hidden="true" className="size-4" />
        {t('ownerSettlement.slip.download')}
      </Button>
    </span>
  );
}
