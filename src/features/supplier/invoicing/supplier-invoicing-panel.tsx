import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { fiscalDelegationApi, type SupplierFiscalProfile } from '@/api/fiscal-delegation.api';
import { PlainSection } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SkeletonLine } from '@/components/ui/skeleton';
import { issuerStepSchema } from '@/features/fiscal/billing-wizard/billing-wizard-schema';
import { IssuerIdentityFields } from '@/features/fiscal/billing-wizard/steps/issuer-step';
import { delegationKey } from '@/queries/use-fiscal-delegation';
import { FiscalDelegationPanel } from '@/features/fiscal/fiscal-delegation-panel';
import { compactIdentifier, PARTITA_IVA } from '@/features/fiscal/tax-profile-changes';
import { getProblemMessage } from '@/lib/api-errors';
import { isValidFiscalCode, normalizeFiscalCode } from '@/lib/fiscal-code';
import { SupplierDeadlines } from './supplier-deadlines';
import { SupplierDocuments } from './supplier-documents';

const profileKey = ['supplier', 'invoicing', 'profile'] as const;
type Values = Record<Exclude<keyof SupplierFiscalProfile, 'virtualStampConfirmed'>, string> & { virtualStampConfirmed: boolean };

function formValues(profile: SupplierFiscalProfile): Values {
  return {
    legalName: profile.legalName ?? '', vatNumber: profile.vatNumber ?? '', fiscalCode: profile.fiscalCode ?? '',
    countryCode: 'IT', addressStreet: profile.addressStreet ?? '', addressCivic: profile.addressCivic ?? '',
    postalCode: profile.postalCode ?? '', city: profile.city ?? '', province: profile.province ?? '',
    fatturaPaRegimeCode: profile.fatturaPaRegimeCode ?? '', issuerSdiRecipientCode: profile.issuerSdiRecipientCode ?? '',
    issuerPec: profile.issuerPec ?? '', virtualStampConfirmed: !!profile.virtualStampConfirmed,
  };
}

function InvoicingForm({ profile }: { profile: SupplierFiscalProfile }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({ defaultValues: formValues(profile) });
  const { register, formState: { errors, isSubmitting, isDirty } } = form;
  const regime = useWatch({ control: form.control, name: 'fatturaPaRegimeCode' });
  const ready = !isDirty && !isSubmitting && profile.countryCode === 'IT' && !!profile.vatNumber && ['RF01', 'RF19'].includes(profile.fatturaPaRegimeCode ?? '')
    && issuerStepSchema.safeParse(formValues(profile)).success;

  const save = form.handleSubmit(async (values) => {
    setProblem(null);
    const input = {
      ...values, virtualStampConfirmed: values.fatturaPaRegimeCode.toUpperCase() === 'RF19' && values.virtualStampConfirmed,
      legalName: values.legalName.trim(), vatNumber: compactIdentifier(values.vatNumber).replace(/^IT/i, ''),
      fiscalCode: normalizeFiscalCode(values.fiscalCode), addressStreet: values.addressStreet.trim(), addressCivic: values.addressCivic.trim(),
      city: values.city.trim(), province: values.province.trim().toUpperCase(), postalCode: values.postalCode.trim(),
      fatturaPaRegimeCode: values.fatturaPaRegimeCode.trim().toUpperCase(), issuerPec: values.issuerPec.trim(),
      issuerSdiRecipientCode: values.issuerSdiRecipientCode.trim().toUpperCase(),
    };
    const issuer = issuerStepSchema.safeParse(input);
    let valid = true;
    const fail = (field: keyof Values, message: string) => {
      form.setError(field, { message }, { shouldFocus: valid });
      valid = false;
    };
    if (!issuer.success) for (const issue of issuer.error.issues) fail(issue.path[0] as keyof Values, issue.message);
    if (!PARTITA_IVA.test(input.vatNumber) || !isValidFiscalCode(input.vatNumber)) fail('vatNumber', 'eInvoice.vatError');
    if (input.fiscalCode && !isValidFiscalCode(input.fiscalCode)) fail('fiscalCode', 'billingWizard.errors.fiscalCode');
    if (!['RF01', 'RF19'].includes(input.fatturaPaRegimeCode)) fail('fatturaPaRegimeCode', 'eInvoice.regimeError');
    if (input.issuerSdiRecipientCode && !/^[A-Z0-9]{7}$/.test(input.issuerSdiRecipientCode)) fail('issuerSdiRecipientCode', 'eInvoice.codeError');
    if (!valid) return;
    try {
      const updated = await fiscalDelegationApi.saveProfile(input);
      client.setQueryData(profileKey, updated);
      form.reset(formValues(updated));
      void client.invalidateQueries({ queryKey: delegationKey(true) });
      toast.success(t('eInvoice.saved'));
    } catch (error) {
      setProblem(getProblemMessage(error, t) ?? t('eInvoice.saveError'));
    }
  });

  return (
    <div className="space-y-8">
      <PlainSection title={t('eInvoice.profile')}>
        <FormProvider {...form}>
          <form onSubmit={save} autoComplete="off">
            <fieldset disabled={isSubmitting} className="min-w-0 space-y-4">
              <p className="text-sm text-foreground/70">{t('eInvoice.profileHint')}</p>
              <IssuerIdentityFields swiss={false} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('billingWizard.vat.italy.vatNumber.label')} error={errors.vatNumber}>
                  <Input {...register('vatNumber')} inputMode="numeric" maxLength={13} />
                </Field>
                <Field label={t('billingWizard.vat.italy.fiscalCode.label')} error={errors.fiscalCode} optional>
                  <Input {...register('fiscalCode')} maxLength={16} />
                </Field>
                <Field label={t('billingWizard.vat.italy.regimeCode.label')} error={errors.fatturaPaRegimeCode} hint={t('eInvoice.regimeHint')}>
                  <Input {...register('fatturaPaRegimeCode')} maxLength={4} />
                </Field>
                <Field label={t('eInvoice.code')} error={errors.issuerSdiRecipientCode} optional>
                  <Input {...register('issuerSdiRecipientCode')} maxLength={7} />
                </Field>
                <Field label={t('eInvoice.pec')} error={errors.issuerPec} optional>
                  <Input {...register('issuerPec')} type="email" />
                </Field>
              </div>
              {regime.toUpperCase() === 'RF19' && (
                <ChoiceCard type="checkbox" {...register('virtualStampConfirmed')}
                  title={t('billingWizard.italy.virtualStamp.title')} description={t('eInvoice.stamp')} />
              )}
              {problem && <Alert variant="danger">{problem}</Alert>}
              <Button type="submit" loading={isSubmitting}>{t('eInvoice.save')}</Button>
            </fieldset>
          </form>
        </FormProvider>
      </PlainSection>
      {/** A changed VAT number identifies a new issuer and requires fresh, unchecked consent. */}
      <FiscalDelegationPanel key={profile.vatNumber} supplier profileReady={ready} />
      <SupplierDocuments profileReady={ready} />
      <SupplierDeadlines />
    </div>
  );
}

export function SupplierInvoicingPanel() {
  const { t } = useTranslation();
  const profile = useQuery({ queryKey: profileKey, queryFn: fiscalDelegationApi.profile, gcTime: 0, retry: false });
  if (profile.isPending) return <SkeletonLine lines={5} label={t('eInvoice.profile')} />;
  if (profile.isError || !profile.data) return <ErrorState title={t('eInvoice.loadError')} error={profile.error} onRetry={() => void profile.refetch()} />;
  return <InvoicingForm profile={profile.data} />;
}
