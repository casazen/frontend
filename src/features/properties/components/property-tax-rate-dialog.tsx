import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TaxRateSubstep } from '@/features/checkin/wizard/steps/tax-rate-substep';
import { todayInRome } from '@/lib/stay-dates';
import { TAX_RATE_PARAM } from '../lib/tax-rate-address';

/** The tourist tax of the municipality of a property (`?taxRate=1`), entered here as in the guided check-in of a stay: the rate is the property's. */
export function PropertyTaxRateDialog({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  if (params.get(TAX_RATE_PARAM) !== '1') return null;
  const close = () => setParams((current) => {
    const next = new URLSearchParams(current);
    next.delete(TAX_RATE_PARAM);
    return next;
  }, { replace: true });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl" data-testid="property-tax-rate-dialog" data-guide="tax-rate">
        <DialogHeader>
          <DialogTitle>{t('guidedPath.step.taxRate.title')}</DialogTitle>
          <DialogDescription>{t('guidedPath.step.taxRate.body')}</DialogDescription>
        </DialogHeader>
        <TaxRateSubstep propertyId={propertyId} checkIn={todayInRome()} onClose={close} />
      </DialogContent>
    </Dialog>
  );
}
