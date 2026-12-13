import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { platformFiscalApi, type CommissionAddress } from '@/api/platform-fiscal.api';
import { Button } from '@/components/ui/button';
import { getCountryOptions } from '@/lib/countries';

const fields = [
  ['street', 'invoiceData.fields.address.street', 200, true],
  ['civic', 'invoiceData.fields.address.civic', 20, false],
  ['postalCode', 'invoiceData.fields.address.postalCode', 10, true],
  ['city', 'invoiceData.fields.address.city', 100, true],
  ['province', 'invoiceData.fields.address.province', 2, false],
  ['recipientCode', 'accountBilling.data.sdi', 7, false],
  ['pec', 'accountBilling.data.pec', 255, false],
  ['fiscalCode', 'accountBilling.data.fiscalCode', 16, false],
] as const;
const fieldClass = 'mt-1 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm';

export function CommissionAddressForm({ orgId }: { orgId: string }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const queryKey = ['supplier', 'commission-address', orgId];
  const address = useQuery({ queryKey, queryFn: platformFiscalApi.address, gcTime: 0 });
  const save = useMutation({
    mutationFn: platformFiscalApi.saveAddress,
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });

  return (
    <details className="mt-4 border-t pt-4">
      <summary className="cursor-pointer text-sm font-medium">{t('platformFiscal.address')}</summary>
      {address.isLoading && <p role="status">{t('platformFiscal.loading')}</p>}
      {address.isError && <p role="alert">{t('platformFiscal.error')}</p>}
      {address.data && (
        <form
          className="mt-4 space-y-4"
          onChange={() => { if (!save.isPending) save.reset(); }}
          onSubmit={(event) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.currentTarget)) as CommissionAddress;
            save.mutate(values);
          }}
        >
          <label className="block text-sm">
            {t('invoiceData.fields.country.label')}
            <select className={fieldClass} name="country" required defaultValue={address.data.country ?? ''}>
              <option value="" />
              {getCountryOptions(i18n.language).map((country) => (
                <option key={country.code} value={country.code}>{country.name}</option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([name, label, maxLength, required]) => (
              <label key={name} className="min-w-0 text-sm">
                {t(label)}
                <input
                  className={fieldClass}
                  name={name}
                  type={name === 'pec' ? 'email' : 'text'}
                  maxLength={maxLength}
                  pattern={name === 'recipientCode' ? '[a-zA-Z0-9]{7}' : undefined}
                  required={required}
                  defaultValue={address.data[name] ?? ''}
                />
              </label>
            ))}
          </div>
          <Button type="submit" disabled={save.isPending}>{t('billing.profile.save')}</Button>
          {save.isError && <p role="alert">{t('platformFiscal.addressError')}</p>}
          {save.isSuccess && <p role="status">{t('platformFiscal.saved')}</p>}
        </form>
      )}
    </details>
  );
}
