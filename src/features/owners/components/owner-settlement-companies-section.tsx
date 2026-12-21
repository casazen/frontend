import { useState, type FormEvent } from 'react';
import { Building2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useOwnerSettlementCompanies, useSetOwnerSettlementCompanies, useSettlementCompanies } from '@/queries/use-owner-settlement';
import type { OwnerSettlementCompanies, SettlementCompany } from '@/types';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { messageOf } from '@/features/owner-accounting/owner-accounting-model';
import { SETTLEMENT_COMPANIES_PATH } from '@/features/owner-settlement/settlement-model';
import { OwnerCard } from './owner-ui';

const ORGANIZATION = '';

export function OwnerSettlementCompaniesSection({ ownerId, canManage }: { ownerId: string; canManage: boolean }) {
  const { flags } = useFeatureFlags();
  if (!isFeatureEnabled(flags, 'ownerSettlementRules')) return null;
  return <CompaniesCard ownerId={ownerId} canManage={canManage} />;
}

function CompaniesCard({ ownerId, canManage }: { ownerId: string; canManage: boolean }) {
  const { t } = useTranslation();
  const companies = useSettlementCompanies();
  const chosen = useOwnerSettlementCompanies(ownerId);

  let body;
  if (companies.isPending || chosen.isPending) {
    body = (
      <p role="status" className="text-sm text-foreground/70">
        {t('ownerSettlement.ownerCompanies.loading')}
      </p>
    );
  } else if (companies.isError || chosen.isError) {
    body = (
      <OwnerAccountingError
        error={companies.error ?? chosen.error}
        title={t('ownerSettlement.ownerCompanies.loadError')}
        onRetry={() => {
          void companies.refetch();
          void chosen.refetch();
        }}
      />
    );
  } else {
    body = <CompaniesForm key={`${chosen.data.slipCompanyId}|${chosen.data.invoiceCompanyId}`} ownerId={ownerId} canManage={canManage} companies={companies.data} saved={chosen.data} />;
  }

  return (
    <OwnerCard icon={Building2} title={t('ownerSettlement.ownerCompanies.title')} data-testid="owner-settlement-companies">
      <p className="break-words text-sm text-foreground/70">
        {t('ownerSettlement.ownerCompanies.description')}{' '}
        <Link to={SETTLEMENT_COMPANIES_PATH} className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
          {t('ownerSettlement.ownerCompanies.manageLink')}
        </Link>
      </p>
      {body}
    </OwnerCard>
  );
}

interface CompaniesFormProps {
  ownerId: string;
  canManage: boolean;
  companies: SettlementCompany[];
  saved: OwnerSettlementCompanies;
}

function CompaniesForm({ ownerId, canManage, companies, saved }: CompaniesFormProps) {
  const { t } = useTranslation();
  const save = useSetOwnerSettlementCompanies(ownerId);
  const [slip, setSlip] = useState(saved.slipCompanyId ?? ORGANIZATION);
  const [invoice, setInvoice] = useState(saved.invoiceCompanyId ?? ORGANIZATION);
  const [error, setError] = useState<string | null>(null);
  const additional = companies.filter((company) => !company.isOrganization);
  const changed = slip !== (saved.slipCompanyId ?? ORGANIZATION) || invoice !== (saved.invoiceCompanyId ?? ORGANIZATION);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!changed || save.isPending) return;
    setError(null);
    try {
      await save.mutateAsync({ slipCompanyId: slip === ORGANIZATION ? null : slip, invoiceCompanyId: invoice === ORGANIZATION ? null : invoice });
      toast.success(t('ownerSettlement.ownerCompanies.saved'));
    } catch (failure) {
      setError(messageOf(failure, t));
    }
  };

  const select = (value: string, onChange: (value: string) => void, testId: string) => (
    <Select value={value} disabled={!canManage} onChange={(event) => onChange(event.target.value)} data-testid={testId}>
      <option value={ORGANIZATION}>{t('ownerSettlement.ownerCompanies.organization')}</option>
      {additional.map((company) => (
        <option key={company.id} value={company.id}>
          {company.legalName ?? t('ownerSettlement.companies.unnamed')}
        </option>
      ))}
    </Select>
  );

  const slipSelect = select(slip, setSlip, 'owner-slip-company');
  const invoiceSelect = select(invoice, setInvoice, 'owner-invoice-company');

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4" data-testid="owner-settlement-companies-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('ownerSettlement.ownerCompanies.slip')}>{slipSelect}</Field>
        <Field label={t('ownerSettlement.ownerCompanies.invoice')}>{invoiceSelect}</Field>
      </div>
      {error ? (
        <Alert variant="danger" data-testid="owner-settlement-companies-error">
          {error}
        </Alert>
      ) : null}
      {canManage ? (
        <Button type="submit" size="sm" loading={save.isPending} disabled={!changed} data-testid="owner-settlement-companies-save">
          {t('ownerSettlement.ownerCompanies.save')}
        </Button>
      ) : null}
    </form>
  );
}
