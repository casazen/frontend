import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getProblemMessage } from '@/lib/api-errors';
import { useMunicipalityRateForm } from '../use-municipality-rate-form';
import { MunicipalityRateFields } from './municipality-rate-fields';

interface TaxRateSubstepProps {
  /** The stay whose check-in shows the tax: none when the rate is entered on the property. */
  bookingId?: string;
  propertyId: string;
  checkIn: string;
  onClose: () => void;
}

export function TaxRateSubstep({ bookingId, propertyId, checkIn, onClose }: TaxRateSubstepProps) {
  const { t } = useTranslation();
  const form = useMunicipalityRateForm(propertyId, checkIn, bookingId);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async () => {
    setProblem(null);
    try {
      if (await form.submit()) onClose();
    } catch (error) {
      setProblem(getProblemMessage(error, t) ?? t('checkin.wizard.tax.rateForm.saveFailed'));
    }
  };

  return (
    <section className="space-y-4 rounded-md border p-4" aria-labelledby="tax-rate-title" data-testid="checkin-wizard-tax-rate">
      <div className="space-y-1">
        <h3 id="tax-rate-title" className="text-base font-semibold">
          {t('checkin.wizard.tax.rateForm.title')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {form.rate.data?.city ? t('checkin.wizard.tax.rateForm.introCity', { city: form.rate.data.city }) : t('checkin.wizard.tax.rateForm.intro')}
        </p>
      </div>

      {form.rate.data?.officialRateInForce && (
        <p role="status" className="text-sm text-orange-700" data-testid="tax-rate-official">
          {t('checkin.wizard.tax.rateForm.officialExists')}
        </p>
      )}

      <MunicipalityRateFields form={form} />

      {problem && (
        <p role="alert" className="text-sm text-destructive" data-testid="tax-rate-problem">
          {problem}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={form.saving || form.rate.isLoading} onClick={() => void submit()} data-testid="tax-rate-save">
          {form.saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('checkin.wizard.tax.rateForm.save')}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose} disabled={form.saving} data-testid="tax-rate-cancel">
          {t('checkin.wizard.tax.rateForm.cancel')}
        </Button>
      </div>
    </section>
  );
}
