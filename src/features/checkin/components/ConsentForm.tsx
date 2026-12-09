import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { PublicCheckInFormValues } from '../schemas/checkin.schema';

export function ConsentForm() {
  const { t } = useTranslation();
  const { control, setValue } = useFormContext<PublicCheckInFormValues>();
  const marketingConsentWhatsApp = useWatch({ control, name: 'marketingConsentWhatsApp' });

  const optedIn = marketingConsentWhatsApp === true;

  return (
    <div className="space-y-4" data-testid="consent-form">
      <p className="text-sm text-muted-foreground">{t('checkin.consent.intro')}</p>

      <div className="flex items-center gap-3">
        <Checkbox id="marketing-opt-in" checked={optedIn} onCheckedChange={value => {
          setValue('marketingConsentWhatsApp', value === true, { shouldValidate: true });
        }} />
        <Label htmlFor="marketing-opt-in">{t('checkin.marketingOptIn')}</Label>
      </div>
      <p className="text-xs text-muted-foreground">{t('checkin.consent.skipAllowed')}</p>
    </div>
  );
}
