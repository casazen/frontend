import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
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
import { Link } from 'react-router-dom';
import { workspaceSdiKey } from '@/queries/use-workspace-sdi';
import { PAGE_COLUMNS } from '@/components/layout/page-columns';
import { delegationKey, supplierProfileKey, useFiscalDelegation } from '@/queries/use-fiscal-delegation';
import { useSupplierPlan } from '@/queries/supplier/use-plan';
import { SupplierBillingPortal } from '@/features/billing/components/fiscal-addon';
import { FiscalDelegationPanel } from '@/features/fiscal/fiscal-delegation-panel';
import { compactIdentifier, PARTITA_IVA } from '@/features/fiscal/tax-profile-changes';
import { getProblemMessage } from '@/lib/api-errors';
import { isValidFiscalCode, normalizeFiscalCode } from '@/lib/fiscal-code';
import { SupplierXmlArchive } from './supplier-documents';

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

function InvoicingForm({ profile, active }: { active: boolean; profile: SupplierFiscalProfile }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({ defaultValues: formValues(profile) });
  const { register, formState: { errors, isSubmitting, isDirty } } = form;
  const ready = !isDirty && !isSubmitting && profile.countryCode === 'IT' && !!profile.vatNumber && ['RF01', 'RF19'].includes(profile.fatturaPaRegimeCode ?? '')
    && issuerStepSchema.safeParse(formValues(profile)).success;

  const save = form.handleSubmit(async (values) => {
    setProblem(null);
    const input = {
      ...values,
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
      client.setQueryData(supplierProfileKey, updated);
      form.reset(formValues(updated));
      void client.invalidateQueries({ queryKey: delegationKey(true) });
      void client.invalidateQueries({ queryKey: workspaceSdiKey(true) });
      void client.invalidateQueries({ queryKey: ['billing', 'sdi-module', true] });
      toast.success(t('eInvoice.saved'));
    } catch (error) {
      setProblem(getProblemMessage(error, t) ?? t('eInvoice.saveError'));
    }
  });

  return (
    <div className={PAGE_COLUMNS}>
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
              <ChoiceCard type="checkbox" {...register('virtualStampConfirmed')}
                title={t('billingWizard.italy.virtualStamp.title')} description={t('eInvoice.stamp')} />
              {problem && <Alert variant="danger">{problem}</Alert>}
              <Button type="submit" loading={isSubmitting}>{t('eInvoice.save')}</Button>
            </fieldset>
          </form>
        </FormProvider>
      </PlainSection>
      {/** A changed VAT number identifies a new issuer and requires fresh, unchecked consent. */}
      {active && <FiscalDelegationPanel key={profile.vatNumber} supplier profileReady={ready} />}
    </div>
  );
}

export function SupplierInvoicingPanel() {
  const { t } = useTranslation();
  const delegation = useFiscalDelegation(true);
  const plan = useSupplierPlan();
  const profile = useQuery({ queryKey: supplierProfileKey, queryFn: fiscalDelegationApi.profile, gcTime: 0, retry: false });
  const active = delegation.isSuccess && delegation.isFetchedAfterMount && delegation.data.addonActive;
  return (
    <div className="space-y-6">
      {active ? (
        <div className="flex flex-wrap gap-3">
          <Button asChild className="min-h-11"><Link to="/app/supplier/invoices">{t('supplierInvoices.open')}</Link></Button>
          {plan.data?.business ? (
            <Button asChild variant="outline"><Link to="/app/supplier/settings?tab=piano">{t('supplierPlan.current')} · {plan.data.plan}</Link></Button>
          ) : plan.isSuccess && <SupplierBillingPortal />}
        </div>
      ) : delegation.isFetchedAfterMount && <SupplierXmlArchive />}
      {profile.isPending ? <SkeletonLine lines={5} label={t('eInvoice.profile')} />
        : profile.isError || !profile.data ? <ErrorState title={t('eInvoice.loadError')} error={profile.error} onRetry={() => void profile.refetch()} />
        : <InvoicingForm active={active} profile={profile.data} />}
    </div>
  );
}
