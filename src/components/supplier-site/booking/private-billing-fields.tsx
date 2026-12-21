import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getCountryOptions } from '@/lib/countries';
import { billingErrors, EMPTY_BILLING, type PrivateBilling } from '@/lib/supplier-site/private-billing';
import { BookingField } from './booking-field';

interface Props {
  language?: string;
  value?: PrivateBilling;
  onChange: (value: PrivateBilling) => void;
  showErrors: boolean;
}

export function PrivateBillingFields({ language, value = EMPTY_BILLING, onChange, showErrors }: Props) {
  const title = useId();
  const { t, i18n } = useTranslation(undefined, { lng: language });
  const countries = useMemo(() => getCountryOptions(language ?? i18n.language), [language, i18n.language]);
  const errors = billingErrors(value);
  const italy = value.countryCode === 'IT';
  const field = (name: keyof PrivateBilling, maxLength: number, autoComplete = 'off') => (
    <BookingField
      label={t(`supplierSite.billing.${name === 'fiscalCode' && !italy ? 'foreignId' : name}`)}
      optional={name === 'province' && !italy}
      error={showErrors && errors[name] ? t(`supplierSite.billing.errors.${name === 'fiscalCode' && !italy ? 'foreignId' : name}`) : undefined}
    >
      {(control) => (
        <input {...control} className="vb-input" name={`billing.${name}`} type="text" autoComplete={autoComplete} maxLength={maxLength}
          value={value[name] ?? ''} onChange={(event) => onChange({ ...value, [name]: event.target.value })} />
      )}
    </BookingField>
  );
  return (
    <section className="vb-group" aria-labelledby={title}>
      <h3 id={title}>{t('supplierSite.billing.title')}</h3>
      <p>{t('supplierSite.billing.hint')}</p>
      <div className="vb-row">
        <BookingField label={t('supplierSite.billing.countryCode')}>
          {(control) => (
            <select {...control} className="vb-input" name="billing.countryCode" autoComplete="billing country" value={value.countryCode}
              onChange={(event) => onChange({ ...value, countryCode: event.target.value, province: '', postalCode: '', fiscalCode: '' })}>
              {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </select>
          )}
        </BookingField>
        {field('fiscalCode', 40)}
      </div>
      {field('address', 60, 'billing address-line1')}
      {field('city', 60, 'billing address-level2')}
      <div className="vb-row">
        {field('postalCode', italy ? 5 : 10, 'billing postal-code')}
        {field('province', italy ? 2 : 35, 'billing address-level1')}
      </div>
    </section>
  );
}
