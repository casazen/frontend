import { awaitingPaymentCheck, dueOrder } from './lib/due-order';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, CircleCheck, FileText, Plus } from 'lucide-react';
import type { TFunction } from 'i18next';
import { PageHeader } from '@/components/layout/page-header';
import { FocusBlock } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { rentBreakdown } from '@/features/leases/lib/rent-breakdown';
import { monthName, monthOfDate } from '@/features/leases/lib/rent-register';
import { useTenantContracts, useTenantMaintenance } from '@/queries/use-tenant-area';
import type { TenantContractArea, TenantDue } from '@/types';
import { withoutUnacceptedExtraordinary } from './lib/extraordinary';
import { tenantContractPath, tenantDocumentsPath, tenantDuesPath, tenantMaintenancePath } from './paths';
import { TenantGate, TenantLoading } from './tenant-gate';
import { useTenantContractPage } from './use-tenant-contract';

export function TenantContractsPage() {
  const { t } = useTranslation();
  const contracts = useTenantContracts();

  if (contracts.isLoading) return <TenantLoading />;
  if (contracts.isError) {
    return <ErrorState title={t('tenantArea.loadError')} error={contracts.error} onRetry={() => void contracts.refetch()} testId="tenant-error" />;
  }

  const items = contracts.data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader title={t('tenantArea.nav.contracts')} description={t('tenantArea.contractsDescription')} />
      {items.length === 0 ? (
        <div data-testid="tenant-no-contracts">
          <EmptyState icon={FileText} title={t('tenantArea.noContracts')} description={t('tenantArea.noContractsHint')} />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2" data-testid="tenant-contracts">
          {items.map((contract) => (
            <li key={contract.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{contract.label}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm">{contract.propertyName}</p>
                  <Button asChild size="sm">
                    <Link to={tenantContractPath(contract.id)}>{t('tenantArea.openContract')}</Link>
                  </Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TenantContractPage() {
  const { t } = useTranslation();
  const contract = useTenantContractPage();
  if (contract.status !== 'ready') return <TenantGate status={contract.status} error={contract.error} refetch={contract.refetch} />;
  const area = contract.area;
  const openDues = area.dues.map(withoutUnacceptedExtraordinary).sort(dueOrder).filter((due) => due.status !== 'Paid' && due.status !== 'Cancelled');
  const payable = openDues.find((due) => rentBreakdown(due).residual > 0.01);
  const openDue = openDues[0];
  const term = area.contract.startDate
    ? t('tenantArea.contract.term', {
        from: formatDate(area.contract.startDate),
        to: area.contract.endDate ? formatDate(area.contract.endDate) : t('tenantArea.contract.openEnd'),
      })
    : null;

  return (
    <div className="space-y-6" data-testid="tenant-contract">
      <PageHeader title={area.contract.label} description={[area.property.name, area.property.address, term].filter(Boolean).join(' · ')} />
      {payable ? (
        <NextPayment leaseId={area.contract.id} due={payable} />
      ) : openDue ? (
        <Button asChild variant="outline">
          <Link to={tenantDuesPath(area.contract.id, openDue.id)}>{t('tenantArea.contract.openDue')}</Link>
        </Button>
      ) : (
        <div className="space-y-2" data-testid="tenant-contract-no-payment">
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset', STATUS_TONE_CLASSES.success)} data-testid="tenant-contract-even">
            <CircleCheck aria-hidden="true" className="size-4" />
            {t('tenantArea.contract.even')}
          </span>
          <p className="text-sm text-muted-foreground">{t('tenantArea.contract.noPayment')}</p>
        </div>
      )}
      <ContractSections area={area} />
    </div>
  );
}

const PART_KEYS: Readonly<Record<string, string>> = {
  CondominiumAdvance: 'tenantArea.contract.parts.condominiumAdvance',
  CondominiumSettlement: 'tenantArea.contract.parts.condominiumSettlement',
  Other: 'tenantArea.contract.parts.other',
};

/** What the amount is made of, in words: «Canone di gennaio 1.150,00 € + acconto condominiale 60,00 €». Nothing when the server sends no parts. */
function compositionText(due: TenantDue, t: TFunction, language: string): string | null {
  const parts = (due.components ?? []).filter((part) => typeof part.amount === 'number' && part.amount > 0);
  if (parts.length === 0) return null;
  const month = monthName(monthOfDate(due.periodStart || due.dueDate), language, false);
  return parts
    .map((part) =>
      part.kind === 'Rent'
        ? t('tenantArea.contract.parts.rent', { month, amount: formatCurrency(part.amount, due.currency) })
        : t(PART_KEYS[part.kind] ?? PART_KEYS.Other, { amount: formatCurrency(part.amount, due.currency) }),
    )
    .join(' + ');
}

/** The contract names the next amount, as the one block of the page (a late one in the tone of a warning). The payment itself stays on Pagamenti. */
function NextPayment({ leaseId, due }: { leaseId: string; due: TenantDue }) {
  const { t, i18n } = useTranslation();
  const awaiting = awaitingPaymentCheck(due);
  const href = tenantDuesPath(leaseId, due.id);
  return (
    <FocusBlock
      data-testid="tenant-contract-next"
      tone={due.isOverdue ? 'warning' : 'neutral'}
      kicker={t('tenantArea.contract.nextDue')}
      title={t('tenantArea.contract.nextDueTitle', { amount: formatCurrency(rentBreakdown(due).residual, due.currency), date: formatDate(due.dueDate) })}
      body={compositionText(due, t, i18n.language) ?? undefined}
      when={due.isOverdue ? t('tenantArea.dues.overdue') : undefined}
      primary={{ label: t(awaiting ? 'tenantArea.contract.openDue' : 'tenantArea.contract.payDue'), href }}
      secondary={awaiting ? undefined : { label: t('tenantArea.contract.openDue'), href }}
    />
  );
}

const OPEN_MAINTENANCE = new Set(['Sent', 'InReview', 'NeedsInfo', 'Accepted', 'InProgress']);

function SectionLink({ to, title, hint, testId }: { to: string; title: string; hint: string; testId: string }) {
  return (
    <li>
      <Link to={to} className="group flex min-h-11 items-center justify-between gap-3 py-3 hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid={testId}>
        <span className="min-w-0">
          <span className="block font-medium group-hover:underline">{title}</span>
          <span className="block text-sm text-muted-foreground">{hint}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

/** The three parts of the contract with a word on each, and the new maintenance request straight from here. */
function ContractSections({ area }: { area: TenantContractArea }) {
  const { t } = useTranslation();
  const leaseId = area.contract.id;
  const maintenance = useTenantMaintenance(leaseId);
  const open = (maintenance.data ?? []).filter((request) => OPEN_MAINTENANCE.has(request.status)).length;

  return (
    <Card data-testid="tenant-contract-sections">
      <CardHeader>
        <CardTitle className="text-base">{t('tenantArea.contract.sections.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul role="list" className="divide-y">
          <SectionLink to={tenantDuesPath(leaseId)} title={t('tenantArea.nav.dues')} hint={t('tenantArea.contract.sections.duesHint')} testId="tenant-contract-section-dues" />
          <SectionLink to={tenantDocumentsPath(leaseId)} title={t('tenantArea.nav.documents')} hint={t('tenantArea.contract.sections.documentsHint')} testId="tenant-contract-section-documents" />
          <SectionLink
            to={tenantMaintenancePath(leaseId)}
            title={t('tenantArea.nav.maintenance')}
            hint={maintenance.data ? t('tenantArea.contract.sections.maintenanceOpen', { count: open }) : t('tenantArea.contract.sections.maintenanceHint')}
            testId="tenant-contract-section-maintenance"
          />
        </ul>
        <Button asChild variant="outline" className="min-h-11">
          <Link to={tenantMaintenancePath(leaseId, 'nuova')}>
            <Plus aria-hidden="true" className="me-2 size-4" />
            {t('tenantArea.maintenance.new')}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
