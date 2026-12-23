import { useRef, useState, type ChangeEvent } from 'react';
import { Building2, ImageUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { SettingsCard } from '@/components/shared/settings-card';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useDeleteSettlementCompany, useSettlementCompanies, useUploadCompanyLogo } from '@/queries/use-owner-settlement';
import type { SettlementCompany } from '@/types';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { messageOf } from '@/features/owner-accounting/owner-accounting-model';
import { CompanyCounters } from './components/company-counters';
import { CompanyDialog } from './components/company-dialog';
import { NumberingExample } from './components/numbering-example';
import { OWNER_SETTLEMENT_PATH } from './settlement-model';

const LOGO_MAX_BYTES = 1024 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg'];

type Editing = { company: SettlementCompany | null } | null;

export function SettlementCompaniesPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate
      testId="settlement-companies-page"
      title={t('ownerSettlement.companies.title')}
      description={t('ownerSettlement.companies.description')}
      loadingLabel={t('ownerSettlement.companies.loading')}
    >
      <CompaniesBody />
    </AgencyFinanceGate>
  );
}

function CompaniesBody() {
  const { t } = useTranslation();
  const companies = useSettlementCompanies();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<SettlementCompany | null>(null);
  const remove = useDeleteSettlementCompany();

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(t('ownerSettlement.companies.deleted'));
      setDeleting(null);
    } catch (error) {
      toast.error(messageOf(error, t));
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-4" data-testid="settlement-companies-page">
      <PageHeader
        title={t('ownerSettlement.companies.title')}
        description={t('ownerSettlement.companies.description')}
        crumbs="auto"
        primary={{ label: t('ownerSettlement.companies.add'), icon: Plus, onClick: () => setEditing({ company: null }), testId: 'company-add' }}
      />
      <p className="break-words text-sm text-foreground/70">
        {t('ownerSettlement.companies.rulesHint')}{' '}
        <Link to={OWNER_SETTLEMENT_PATH} className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
          {t('ownerSettlement.companies.rulesLink')}
        </Link>
      </p>
      {companies.isPending ? (
        <SkeletonCard lines={4} label={t('ownerSettlement.companies.loading')} />
      ) : companies.isError ? (
        <OwnerAccountingError error={companies.error} title={t('ownerSettlement.companies.loadError')} onRetry={() => void companies.refetch()} />
      ) : (
        <>
          <SettingsCard title={t('ownerSettlement.companies.listTitle')} bodyClassName="divide-y space-y-0 py-0">
            {companies.data.map((company) => (
              <CompanyRow key={company.id} company={company} onEdit={() => setEditing({ company })} onDelete={() => setDeleting(company)} />
            ))}
          </SettingsCard>
          <CompanyNumbering companies={companies.data} />
        </>
      )}
      {editing ? <CompanyDialog company={editing.company} onClose={() => setEditing(null)} /> : null}
      <ConfirmationDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('ownerSettlement.companies.deleteTitle', { name: deleting?.legalName ?? '' })}
        description={t('ownerSettlement.companies.deleteDescription')}
        confirmLabel={t('ownerSettlement.companies.delete')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function CompanyNumbering({ companies }: { companies: readonly SettlementCompany[] }) {
  const { t } = useTranslation();
  const [companyId, setCompanyId] = useState('');
  const company = companies.find((item) => item.id === companyId) ?? companies[0];
  if (!company) return null;
  return (
    <SettingsCard title={t('ownerSettlement.counters.title')} description={t('ownerSettlement.counters.hint')}>
      {companies.length > 1 && (
        <Field label={t('ownerSettlement.counters.company')} className="max-w-md">
          <Select value={company.id} onChange={(event) => setCompanyId(event.target.value)} data-testid="counters-company">
            {companies.map((item) => (
              <option key={item.id} value={item.id}>
                {item.legalName ?? t('ownerSettlement.companies.unnamed')}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <CompanyCounters key={company.id} company={company} />
    </SettingsCard>
  );
}

function CompanyRow({ company, onEdit, onDelete }: { company: SettlementCompany; onEdit: () => void; onDelete: () => void }) {
  const { t, i18n } = useTranslation();
  const name = company.legalName ?? t('ownerSettlement.companies.unnamed');
  const address = [[company.addressStreet, company.addressCivic].filter(Boolean).join(' '), [company.postalCode, company.city, company.province].filter(Boolean).join(' '), company.countryCode]
    .filter(Boolean)
    .join(', ');
  const fieldName = (field: string) => {
    const key = `ownerSettlement.companies.fields.${field}`;
    return i18n.exists(key) ? t(key) : field;
  };
  return (
    <article aria-label={name} className="min-w-0 space-y-3 py-4" data-testid={`company-${company.id}`}>
      <header className="flex flex-wrap items-start gap-3">
        {company.logoUrl ? (
          <img src={company.logoUrl} alt={t('ownerSettlement.companies.logoAlt', { name })} className="h-12 w-24 shrink-0 rounded border border-border bg-white object-contain" />
        ) : (
          <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <Building2 className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-[1_1_12rem] space-y-1">
          <h3 className="break-words text-sm font-semibold">{name}</h3>
          {company.isOrganization ? <Badge variant="secondary">{t('ownerSettlement.companies.organization')}</Badge> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onEdit} aria-label={`${t('ownerSettlement.companies.edit')}: ${name}`} data-testid="company-edit">
            <Pencil aria-hidden="true" className="size-4" />
            {t('ownerSettlement.companies.edit')}
          </Button>
          <LogoUpload company={company} name={name} />
          {company.isOrganization ? null : (
            <Button type="button" size="sm" variant="danger-outline" onClick={onDelete} aria-label={`${t('ownerSettlement.companies.delete')}: ${name}`} data-testid="company-delete">
              <Trash2 aria-hidden="true" className="size-4" />
              {t('ownerSettlement.companies.delete')}
            </Button>
          )}
        </div>
      </header>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
        <Fact label={t('ownerSettlement.companies.fields.vatNumber')} value={company.vatNumber ?? company.swissVatNumber} />
        <Fact label={t('ownerSettlement.companies.fields.fiscalCode')} value={company.fiscalCode} />
        <Fact label={t('ownerSettlement.companies.address')} value={address} />
        <Fact label={t('ownerSettlement.companies.fields.iban')} value={company.iban} />
        <Fact label={t('ownerSettlement.companies.fields.bic')} value={company.bic} />
      </dl>
      <NumberingExample series={company.ownerInvoiceSeries} digits={company.ownerInvoiceNumberDigits} placement={company.ownerInvoiceSeriesPlacement} />
      {company.missingFields.length > 0 ? (
        <Alert variant="warning" title={t('ownerSettlement.companies.missingTitle')} data-testid="company-missing">
          {company.missingFields.map(fieldName).join(', ')}
        </Alert>
      ) : null}
    </article>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0">
      <dt className="text-foreground/70">{label}</dt>
      <dd className="break-words font-medium">{value && value.trim() !== '' ? value : <span className="font-normal text-foreground/50">{t('ownerSettlement.companies.empty')}</span>}</dd>
    </div>
  );
}

function LogoUpload({ company, name }: { company: SettlementCompany; name: string }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadCompanyLogo();

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type) || file.size > LOGO_MAX_BYTES) {
      toast.error(t('ownerSettlement.companies.logoInvalid'));
      return;
    }
    try {
      await upload.mutateAsync({ companyId: company.id, file });
      toast.success(t('ownerSettlement.companies.logoSaved'));
    } catch (error) {
      toast.error(messageOf(error, t));
    }
  };

  return (
    <>
      <input ref={input} type="file" accept="image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => void onFile(event)} data-testid="company-logo-input" />
      <Button type="button" size="sm" variant="outline" loading={upload.isPending} onClick={() => input.current?.click()} aria-label={`${t('ownerSettlement.companies.uploadLogo')}: ${name}`} data-testid="company-logo">
        <ImageUp aria-hidden="true" className="size-4" />
        {t('ownerSettlement.companies.uploadLogo')}
      </Button>
    </>
  );
}
