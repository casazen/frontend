import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormFieldError } from '@/components/shared/form-field-error';
import type { PublicCheckInFormValues } from '../schemas/checkin.schema';

/**
 * The soft opt-in of the guest who booked (art. 130 c. 4 Codice privacy): a notice, not a consent, so there is nothing to tick to receive the
 * offers. The only box is the objection, and it starts unticked. The address field is for a booking whose address is an OTA relay.
 */
export function SoftOptInForm({ noticeVersion }: { noticeVersion: string }) {
  const { t } = useTranslation();
  const { control, setValue, formState: { errors } } = useFormContext<PublicCheckInFormValues>();
  const objected = useWatch({ control, name: 'marketingObjection' }) === true;
  const softOptInEmail = useWatch({ control, name: 'softOptInEmail' });

  return (
    <div className="space-y-4" data-testid="soft-opt-in-form">
      <p className="text-sm">{t('checkin.softOptIn.notice')}</p>
      <p className="text-xs text-muted-foreground">{t('checkin.softOptIn.version', { version: noticeVersion })}</p>

      {!objected && (
        <div className="space-y-2">
          <Label htmlFor="softOptInEmail" className="text-sm font-medium">{t('checkin.softOptIn.emailLabel')}</Label>
          <Input
            id="softOptInEmail"
            type="email"
            autoComplete="email"
            placeholder={t('checkin.consent.marketingEmailPlaceholder')}
            value={softOptInEmail ?? ''}
            onChange={(event) => setValue('softOptInEmail', event.target.value, { shouldValidate: true })}
            aria-invalid={errors.softOptInEmail ? 'true' : 'false'}
            aria-describedby={errors.softOptInEmail ? 'softOptInEmail-error' : 'softOptInEmail-hint'}
          />
          <p id="softOptInEmail-hint" className="text-xs text-muted-foreground">{t('checkin.softOptIn.emailHint')}</p>
          <FormFieldError id="softOptInEmail-error" error={errors.softOptInEmail} />
        </div>
      )}

      <div className="flex items-start gap-3 rounded-md border p-4">
        <Checkbox
          id="marketingObjection"
          checked={objected}
          aria-invalid={errors.marketingObjection ? 'true' : 'false'}
          aria-describedby={errors.marketingObjection ? 'marketingObjection-error' : undefined}
          onCheckedChange={(value) => {
            setValue('marketingObjection', value === true, { shouldValidate: true });
            if (value === true) setValue('softOptInEmail', '', { shouldValidate: true });
          }}
        />
        <Label htmlFor="marketingObjection" className="cursor-pointer text-sm leading-relaxed">{t('checkin.softOptIn.objection')}</Label>
      </div>
      <FormFieldError id="marketingObjection-error" error={errors.marketingObjection} />
    </div>
  );
}

/**
 * The single consent box of the check-in without the soft opt-in of the stay (`checkInSoftOptIn` off). It starts unticked: a consent is never
 * pre-ticked.
 */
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

/**
 * The explicit e-mail consent (art. 6.1.a GDPR) with the soft opt-in of the stay, for a guest who is not on the soft opt-in: another guest of
 * the stay, or anyone when no notice is shown. Unticked until the person ticks it, and only for the address they type.
 */
export function EmailConsentForm({ forOtherGuests }: { forOtherGuests: boolean }) {
  const { t } = useTranslation();
  const { control, setValue, formState: { errors } } = useFormContext<PublicCheckInFormValues>();
  const consented = useWatch({ control, name: 'marketingConsentEmail' }) === true;
  const marketingEmail = useWatch({ control, name: 'marketingEmail' });

  return (
    <div className="space-y-4" data-testid="consent-form">
      <p className="text-sm text-muted-foreground">{t(forOtherGuests ? 'checkin.consent.otherGuestsIntro' : 'checkin.consent.emailIntro')}</p>

      <div className="flex items-start gap-3 rounded-md border p-4" data-testid="consent-email-channel">
        <Checkbox
          id="marketingConsentEmail"
          checked={consented}
          onCheckedChange={(value) => {
            setValue('marketingConsentEmail', value === true, { shouldValidate: true });
            if (value !== true) setValue('marketingEmail', '', { shouldValidate: true });
          }}
        />
        <div className="space-y-1">
          <Label htmlFor="marketingConsentEmail" className="cursor-pointer text-sm leading-relaxed">{t('checkin.consent.emailChannel')}</Label>
          <p className="text-xs text-muted-foreground">{t('checkin.consent.emailChannelDescription')}</p>
        </div>
      </div>

      {consented && (
        <div className="space-y-2" data-testid="consent-marketing-email">
          <Label htmlFor="marketingEmail" className="text-sm font-medium">{t('checkin.consent.marketingEmail')}</Label>
          <Input
            id="marketingEmail"
            type="email"
            placeholder={t('checkin.consent.marketingEmailPlaceholder')}
            value={marketingEmail ?? ''}
            onChange={(event) => setValue('marketingEmail', event.target.value, { shouldValidate: true })}
            aria-invalid={errors.marketingEmail ? 'true' : 'false'}
            aria-describedby={errors.marketingEmail ? 'marketingEmail-error' : undefined}
          />
          <p className="text-xs text-muted-foreground">{t('checkin.consent.marketingEmailHint')}</p>
          <FormFieldError id="marketingEmail-error" error={errors.marketingEmail} />
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t('checkin.consent.skipAllowed')}</p>
    </div>
  );
}
