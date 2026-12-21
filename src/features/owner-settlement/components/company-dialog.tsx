import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useSaveSettlementCompany } from '@/queries/use-owner-settlement';
import { DOCUMENT_REGIMES, INVOICE_SERIES_PLACEMENTS, type DocumentRegime, type InvoiceSeriesPlacement, type SettlementCompany, type SettlementCompanyCommand } from '@/types';
import { FormDialog } from '@/features/owner-accounting/components/form-dialog';
import { failureText } from '@/features/owner-accounting/owner-accounting-model';
import { CheckboxField } from './settlement-controls';
import { NumberingExample } from './numbering-example';

const FISCAL_PROFILE_PATH = '/app/short-rent/fiscal/wizard';

const TEXT_FIELDS = [
  ['legalName', 200],
  ['vatNumber', 28],
  ['fiscalCode', 16],
  ['swissVatNumber', 15],
  ['addressStreet', 200],
  ['addressCivic', 20],
  ['postalCode', 10],
  ['city', 100],
  ['province', 2],
  ['fatturaPaRegimeCode', 4],
  ['issuerSdiRecipientCode', 7],
  ['issuerPec', 254],
  ['iban', 34],
  ['ownerInvoiceSeries', 10],
] as const;

type TextField = (typeof TEXT_FIELDS)[number][0];

interface CompanyForm extends Record<TextField, string> {
  countryCode: string;
  documentRegime: DocumentRegime | '';
  vatRegistered: boolean;
  bic: string;
  ownerInvoiceNumberDigits: string;
  ownerInvoiceSeriesPlacement: InvoiceSeriesPlacement;
}

const BIC = /^[A-Za-z0-9]{8}([A-Za-z0-9]{3})?$/;
const COUNTRY = /^[A-Za-z]{2}$/;
const DIGITS = /^\d$/;

function formOf(company: SettlementCompany | null): CompanyForm {
  const text = (value: string | null | undefined) => value ?? '';
  return {
    legalName: text(company?.legalName),
    vatNumber: text(company?.vatNumber),
    fiscalCode: text(company?.fiscalCode),
    swissVatNumber: text(company?.swissVatNumber),
    addressStreet: text(company?.addressStreet),
    addressCivic: text(company?.addressCivic),
    postalCode: text(company?.postalCode),
    city: text(company?.city),
    province: text(company?.province),
    fatturaPaRegimeCode: text(company?.fatturaPaRegimeCode),
    issuerSdiRecipientCode: text(company?.issuerSdiRecipientCode),
    issuerPec: text(company?.issuerPec),
    iban: text(company?.iban),
    ownerInvoiceSeries: text(company?.ownerInvoiceSeries),
    countryCode: company?.countryCode ?? 'IT',
    documentRegime: company?.documentRegime ?? '',
    vatRegistered: company?.vatRegistered ?? false,
    bic: text(company?.bic),
    ownerInvoiceNumberDigits: String(company?.ownerInvoiceNumberDigits ?? 0),
    ownerInvoiceSeriesPlacement: company?.ownerInvoiceSeriesPlacement ?? 'Prefix',
  };
}

const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

function commandOf(form: CompanyForm): SettlementCompanyCommand {
  return {
    legalName: orNull(form.legalName),
    countryCode: form.countryCode.trim().toUpperCase(),
    documentRegime: form.documentRegime === '' ? null : form.documentRegime,
    vatNumber: orNull(form.vatNumber),
    fiscalCode: orNull(form.fiscalCode),
    swissVatNumber: orNull(form.swissVatNumber),
    vatRegistered: form.vatRegistered,
    addressStreet: orNull(form.addressStreet),
    addressCivic: orNull(form.addressCivic),
    postalCode: orNull(form.postalCode),
    city: orNull(form.city),
    province: orNull(form.province),
    fatturaPaRegimeCode: orNull(form.fatturaPaRegimeCode),
    issuerSdiRecipientCode: orNull(form.issuerSdiRecipientCode),
    issuerPec: orNull(form.issuerPec),
    iban: orNull(form.iban),
    bic: orNull(form.bic),
    ownerInvoiceSeries: orNull(form.ownerInvoiceSeries),
    ownerInvoiceNumberDigits: Number(form.ownerInvoiceNumberDigits),
    ownerInvoiceSeriesPlacement: form.ownerInvoiceSeriesPlacement,
  };
}

interface CompanyDialogProps {
  company: SettlementCompany | null;
  onClose: () => void;
}

export function CompanyDialog({ company, onClose }: CompanyDialogProps) {
  const { t, i18n } = useTranslation();
  const save = useSaveSettlementCompany();
  const [form, setForm] = useState<CompanyForm>(() => formOf(company));
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<CompanyForm>) => setForm((current) => ({ ...current, ...patch }));
  const organization = company?.isOrganization === true;

  const bicOk = form.bic.trim() === '' || BIC.test(form.bic.trim());
  const digitsOk = DIGITS.test(form.ownerInvoiceNumberDigits.trim());
  const countryOk = COUNTRY.test(form.countryCode.trim());
  const nameOk = organization || form.legalName.trim() !== '';
  const valid = bicOk && digitsOk && countryOk && nameOk;

  const onSubmit = async () => {
    if (!valid) return;
    setError(null);
    try {
      await save.mutateAsync({ companyId: company?.id ?? null, command: commandOf(form) });
      toast.success(t('ownerSettlement.companies.saved'));
      onClose();
    } catch (failure) {
      setError(failureText(failure, t, i18n.exists));
    }
  };

  const textField = (field: TextField, maxLength: number) => (
    <Field key={field} label={t(`ownerSettlement.companies.fields.${field}`)} optional={field !== 'legalName' && !organization}>
      <Input value={form[field]} maxLength={maxLength} autoComplete="off" readOnly={organization} disabled={organization} onChange={(event) => set({ [field]: event.target.value } as Partial<CompanyForm>)} data-testid={`company-${field}`} />
    </Field>
  );

  const legalNameField = textField('legalName', 200);
  const seriesField = textField('ownerInvoiceSeries', 10);

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={company ? t('ownerSettlement.companies.editTitle', { name: company.legalName ?? '' }) : t('ownerSettlement.companies.newTitle')}
      description={t('ownerSettlement.companies.dialogDescription')}
      submitLabel={t('ownerSettlement.companies.submit')}
      pending={save.isPending}
      submitDisabled={!valid}
      error={error}
      onSubmit={onSubmit}
      testId="company-dialog"
    >
      {organization ? (
        <Alert variant="info" data-testid="company-organization-note">
          {t('ownerSettlement.companies.organizationNote')}{' '}
          <Link to={FISCAL_PROFILE_PATH} className="font-medium underline underline-offset-4">
            {t('ownerSettlement.companies.fiscalProfileLink')}
          </Link>
        </Alert>
      ) : null}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">{t('ownerSettlement.companies.identity')}</legend>
        {legalNameField}
        <Field label={t('ownerSettlement.companies.fields.countryCode')} error={countryOk || organization ? undefined : 'ownerSettlement.errors.country'}>
          <Input value={form.countryCode} maxLength={2} autoCapitalize="characters" autoComplete="off" readOnly={organization} disabled={organization} onChange={(event) => set({ countryCode: event.target.value })} data-testid="company-countryCode" />
        </Field>
        <Field label={t('ownerSettlement.companies.fields.documentRegime')} optional={!organization}>
          <Select value={form.documentRegime} disabled={organization} onChange={(event) => set({ documentRegime: event.target.value as DocumentRegime | '' })} data-testid="company-documentRegime">
            <option value="">{t('ownerSettlement.companies.chooseRegime')}</option>
            {DOCUMENT_REGIMES.map((regime) => (
              <option key={regime} value={regime}>
                {t(`billingWizard.labels.regime.${regime}`)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end">
          {organization ? null : (
            <CheckboxField label={t('ownerSettlement.companies.fields.vatRegistered')} checked={form.vatRegistered} onChange={(vatRegistered) => set({ vatRegistered })} testId="company-vatRegistered" />
          )}
        </div>
        {TEXT_FIELDS.filter(([field]) => field !== 'legalName' && field !== 'ownerInvoiceSeries').map(([field, maxLength]) => textField(field, maxLength))}
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-semibold">{t('ownerSettlement.companies.numbering')}</legend>
        <Field label={t('ownerSettlement.companies.fields.bic')} optional error={bicOk ? undefined : 'ownerSettlement.errors.bic'}>
          <Input value={form.bic} maxLength={11} autoCapitalize="characters" autoComplete="off" onChange={(event) => set({ bic: event.target.value })} data-testid="company-bic" />
        </Field>
        {seriesField}
        <Field label={t('ownerSettlement.companies.fields.ownerInvoiceNumberDigits')} hint={t('ownerSettlement.companies.digitsHint')} error={digitsOk ? undefined : 'ownerSettlement.errors.digits'}>
          <Input inputMode="numeric" maxLength={1} value={form.ownerInvoiceNumberDigits} autoComplete="off" onChange={(event) => set({ ownerInvoiceNumberDigits: event.target.value })} data-testid="company-digits" />
        </Field>
        <Field label={t('ownerSettlement.companies.fields.ownerInvoiceSeriesPlacement')}>
          <Select value={form.ownerInvoiceSeriesPlacement} onChange={(event) => set({ ownerInvoiceSeriesPlacement: event.target.value as InvoiceSeriesPlacement })} data-testid="company-placement">
            {INVOICE_SERIES_PLACEMENTS.map((placement) => (
              <option key={placement} value={placement}>
                {t(`ownerSettlement.companies.placement.${placement}`)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <NumberingExample
            series={form.ownerInvoiceSeries.trim() === '' ? (company?.ownerInvoiceSeries ?? null) : form.ownerInvoiceSeries}
            digits={digitsOk ? Number(form.ownerInvoiceNumberDigits) : 0}
            placement={form.ownerInvoiceSeriesPlacement}
          />
        </div>
      </fieldset>
    </FormDialog>
  );
}
