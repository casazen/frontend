import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Banknote, Files, ReceiptText } from 'lucide-react';
import { AgencyPayoutRegister } from '@/features/owner-documents/agency-payout-register';
import { OwnerPdfPreview } from '@/features/owner-documents/pdf-preview';
import { ownerInvoicesApi } from '@/api/owner-invoices.api';
import { FilterPill, FilterRow, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { toast } from 'sonner';
import { AgencyAccessRefused, AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { PageHeader } from '@/components/layout/page-header';
import { PlainSection } from '@/components/shared/calm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { SkeletonCard } from '@/components/ui/skeleton';
import { Monogram } from '@/components/shared/monogram';
import { getHttpStatus } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { useDownloadOwnerInvoicePdf, useOwnerInvoices } from '@/queries/use-owner-invoices';
import { useOwnerNames } from '@/queries/use-owner-accounting';
import type { OwnerInvoiceListItem } from '@/types';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { OWNER_CLOSE_PATH, messageOf, parsePeriod, periodParam, shiftPeriod, shortId, statementPath } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { InvoiceSettlement } from './invoice-settlement';
import { OwnerInvoiceDrawer } from './owner-invoice-drawer';
import { isDraft, isIssued } from './owner-invoice-model';
import { hasNoCurrency, useInvoiceMoney } from './use-invoice-money';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

const MONTHS_OFFERED = 24;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * «Fatture ai proprietari» of the Amministrazione (E13/F02/US01/T03, NF-114): every invoice the agency made out to its owners from their statements, drafts and issued ones, newest month
 * first, with its number, owner, total in its own currency, state and PDF, and the filters of the month and of the owner (kept in the address, so a link says what it shows). It is behind
 * the flag `ownerInvoicing` (off: no page, no entry in the menu), and behind the agency plan and the role of the owner and the administrators, like the other pages of the agency's money.
 */
export function OwnerInvoicesPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="owner-invoices-page" title={t('ownerInvoice.page.title')} description={t('ownerInvoice.page.description')} loadingLabel={t('ownerInvoice.page.loading')}>
      <OwnerInvoicesBody />
    </AgencyFinanceGate>
  );
}

function OwnerInvoicesBody() {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const [params, setParams] = useSearchParams();
  const today = todayInRome();
  const thisMonth = useMemo(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }), [today]);
  const periodValue = parsePeriod(params.get('period'), { year: 0, month: 0 });
  const period = periodValue.year === 0 ? undefined : periodParam(periodValue);
  const ownerParam = params.get('owner') ?? '';
  const ownerId = ID.test(ownerParam) ? ownerParam : undefined;

  const { flags } = useFeatureFlags();
  const slipsEnabled = flags.ownerSettlementRules === true;
  const view = slipsEnabled && params.get('view') === 'slips' ? 'slips' : 'invoices';
  const owners = useOwnerNames();
  const invoices = useOwnerInvoices({ period, ownerId }, view === 'invoices');
  const pdf = useDownloadOwnerInvoicePdf();
  const [opened, setOpened] = useState<string | null>(null);
  const header = <PageHeader icon={Files} title={t(slipsEnabled ? 'ownerDocumentDesk.agencyTitle' : 'ownerInvoice.page.title')}
    description={t(slipsEnabled ? 'ownerDocumentDesk.agencyDescription' : 'ownerInvoice.page.description')} crumbs="auto" />;

  const setFilter = (key: 'period' | 'owner' | 'view', value: string) => {
    const next = new URLSearchParams(params);
    if (value === '') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  let content;
  if (view === 'slips') {
    content = <AgencyPayoutRegister period={period} ownerId={ownerId} owners={owners.data ?? []} />;
  } else if (getHttpStatus(invoices.error) === 404) {
    content = (
      <p className="break-words text-sm text-foreground/70" data-testid="owner-invoices-unavailable">
        {t('ownerInvoice.page.unavailable')}
      </p>
    );
  } else if (invoices.isPending) {
    content = <SkeletonCard lines={4} label={t('ownerInvoice.page.loading')} />;
  } else if (invoices.isError) {
    content = <OwnerAccountingError error={invoices.error} title={t('ownerInvoice.page.loadError')} onRetry={() => void invoices.refetch()} />;
  } else if (invoices.data === null) {
    content = <AgencyAccessRefused />;
  } else {
    const list = invoices.data;
    content =
      list.length === 0 ? (
        <div className="space-y-3" data-testid="owner-invoices-empty">
          <p className="break-words text-sm text-foreground/70">{period || ownerId ? t('ownerInvoice.page.emptyFiltered') : t('ownerInvoice.page.empty')}</p>
          <Button asChild size="sm" variant="outline">
            <Link to={pathOf(OWNER_CLOSE_PATH)}>{t('ownerInvoice.page.emptyAction')}</Link>
          </Button>
        </div>
      ) : (
        <PlainSection title={t('ownerInvoice.page.listTitle')} count={list.length} data-testid="owner-invoices-list">
          {list.some((invoice) => hasNoCurrency(invoice)) ? (
            <p className="break-words text-sm text-foreground/70" data-testid="owner-invoices-currency-missing">
              {t('ownerInvoice.currencyMissing')}
            </p>
          ) : null}
          <ul role="list" className="divide-y divide-border rounded-2xl border bg-card px-4 sm:px-5">
            {list.map((invoice) => (
              <InvoiceRow
                key={invoice.id}
                invoice={invoice}
                downloading={pdf.isPending && pdf.variables?.invoiceId === invoice.id}
                locked={pdf.isPending}
                onOpen={() => setOpened(invoice.id)}
                onPdf={() =>
                  pdf.mutate(
                    { invoiceId: invoice.id, fileName: `fattura-${(invoice.number ?? invoice.id).replace(/[\\/]/g, '-')}.pdf` },
                    { onError: (error) => toast.error(messageOf(error, t)) },
                  )
                }
              />
            ))}
          </ul>
        </PlainSection>
      );
  }

  return (
    <div className="space-y-6" data-testid="owner-invoices-page">
      {header}
      <FilterBar
        view={view}
        slipsEnabled={slipsEnabled}
        onView={(value) => setFilter('view', value === 'slips' ? 'slips' : '')}
        onClear={() => {
          const next = new URLSearchParams(params);
          next.delete('period');
          next.delete('owner');
          setParams(next, { replace: true });
        }}
        period={period ?? ''}
        ownerId={ownerId ?? ''}
        thisMonth={thisMonth}
        owners={owners.data ?? []}
        onPeriod={(value) => setFilter('period', value)}
        onOwner={(value) => setFilter('owner', value)}
      />
      {content}
      <OwnerInvoiceDrawer invoiceId={opened} onClose={() => setOpened(null)} />
    </div>
  );
}

interface FilterBarProps {
  view: 'invoices' | 'slips';
  slipsEnabled: boolean;
  onView: (value: 'invoices' | 'slips') => void;
  onClear: () => void;
  period: string;
  ownerId: string;
  thisMonth: { year: number; month: number };
  owners: readonly { id: string; firstName: string; lastName: string }[];
  onPeriod: (value: string) => void;
  onOwner: (value: string) => void;
}

function FilterBar({ view, slipsEnabled, onView, onClear, period, ownerId, thisMonth, owners, onPeriod, onOwner }: FilterBarProps) {
  const { t } = useTranslation();
  const { month } = useOwnerFormat();
  const months = useMemo(() => Array.from({ length: MONTHS_OFFERED }, (_, index) => periodParam(shiftPeriod(thisMonth, -index))), [thisMonth]);
  const monthOptions = period !== '' && !months.includes(period) ? [period, ...months] : months;
  const ownerOptions = owners.map((owner) => ({ id: owner.id, label: `${owner.firstName} ${owner.lastName}`.trim() || t('ownerAccounting.owner.unnamed', { id: shortId(owner.id) }) }));
  if (ownerId !== '' && !ownerOptions.some((option) => option.id === ownerId)) ownerOptions.unshift({ id: ownerId, label: t('ownerAccounting.owner.unnamed', { id: shortId(ownerId) }) });

  return (
    <FilterRow
      testId="owner-invoices-filters"
      label={t('listView.filters.title')}
      pillsLabel={t('ownerDocumentDesk.type')}
      pills={
        slipsEnabled
          ? ([['invoices', ReceiptText], ['slips', Banknote]] as const).map(([value, icon]) => (
              <FilterPill key={value} icon={icon} aria-pressed={view === value} onClick={() => onView(value)} data-testid={`owner-invoices-view-${value}`}>
                {t(`ownerDocumentDesk.${value}`)}
              </FilterPill>
            ))
          : null
      }
      end={
        <FiltersMenu count={[period, ownerId].filter(Boolean).length} onClear={period || ownerId ? onClear : undefined} triggerTestId="owner-invoices-filters-button" panelTestId="owner-invoices-filters-panel">
          <FiltersFields>
      <Field label={t(view === 'slips' ? 'ownerDocumentDesk.paymentMonth' : 'ownerInvoice.page.filterPeriod')}>
        <Select value={period} onChange={(event) => onPeriod(event.target.value)} data-testid="owner-invoices-filter-period">
          <option value="">{t('ownerInvoice.page.allMonths')}</option>
          {monthOptions.map((value) => {
            const parsed = parsePeriod(value, thisMonth);
            return (
              <option key={value} value={value}>
                {month(parsed.year, parsed.month)}
              </option>
            );
          })}
        </Select>
      </Field>
      <Field label={t('ownerInvoice.page.filterOwner')}>
        <Select value={ownerId} onChange={(event) => onOwner(event.target.value)} data-testid="owner-invoices-filter-owner">
          <option value="">{t('ownerInvoice.page.allOwners')}</option>
          {ownerOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
          </FiltersFields>
        </FiltersMenu>
      }
    />
  );
}

interface InvoiceRowProps {
  invoice: OwnerInvoiceListItem;
  downloading: boolean;
  locked: boolean;
  onOpen: () => void;
  onPdf: () => void;
}

function InvoiceRow({ invoice, downloading, locked, onOpen, onPdf }: InvoiceRowProps) {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { month } = useOwnerFormat();
  const money = useInvoiceMoney();
  const owner = invoice.ownerName?.trim() || t('ownerAccounting.owner.unnamed', { id: shortId(invoice.ownerId) });

  return (
    <li className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between" data-testid="owner-invoice-row" data-status={invoice.status} data-invoice={invoice.id}>
      <div className="min-w-0 space-y-1">
        <h3 className="break-words text-base font-semibold" data-testid="owner-invoice-row-number">
          {invoice.number ? t('ownerInvoice.page.row.number', { number: invoice.number }) : t('ownerInvoice.page.row.draft')}
        </h3>
        <p className="flex min-w-0 items-center gap-2 break-words text-sm text-foreground/70" data-testid="owner-invoice-row-owner">
          <Monogram name={owner} className="size-6 rounded-full text-[0.6rem]" />
          <span className="min-w-0">{t('ownerInvoice.page.row.ownerAndMonth', { owner, month: month(invoice.periodYear, invoice.periodMonth) })}</span>
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-lg font-semibold tracking-tight tabular-nums" data-testid="owner-invoice-row-total">
            {money(invoice.total, invoice.currency)}
          </span>
          {invoice.creditedInFull ? (
            <Badge variant="outline">{t('ownerInvoice.status.Credited')}</Badge>
          ) : isDraft(invoice) ? (
            <Badge variant="warning">{t('ownerInvoice.status.Draft')}</Badge>
          ) : isIssued(invoice) ? (
            <Badge variant="success">{t('ownerInvoice.status.Issued')}</Badge>
          ) : (
            <Badge variant="outline">{invoice.status}</Badge>
          )}
          <InvoiceSettlement invoice={invoice} />
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 self-start">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={locked}
          onClick={onOpen}
          data-testid="owner-invoice-row-open"
          aria-label={t('ownerInvoice.detail.openLabel', { name: invoice.number ? t('ownerInvoice.page.row.number', { number: invoice.number }) : t('ownerInvoice.page.row.draft') })}
        >
          {t('ownerInvoice.detail.open')}
        </Button>
        {isIssued(invoice) && <OwnerPdfPreview title={t('ownerInvoice.page.row.number', { number: invoice.number })}
          fileName={`fattura-${(invoice.number ?? invoice.id).replace(/[\\/]/g, '-')}.pdf`}
          read={async () => (await ownerInvoicesApi.downloadPdf(invoice.id)).blob} />}
        {isIssued(invoice) ? (
          <Button type="button" size="sm" variant="outline" loading={downloading} disabled={locked && !downloading} onClick={onPdf} data-testid="owner-invoice-row-pdf" aria-label={t('ownerInvoice.page.row.pdfLabel', { number: invoice.number ?? '' })}>
            {t('ownerInvoice.panel.pdf')}
          </Button>
        ) : null}
        {invoice.statementVersionId ? (
          <Button asChild size="sm" variant="ghost">
            <Link to={pathOf(statementPath(invoice.statementVersionId))} data-testid="owner-invoice-row-statement">
              {t('ownerInvoice.page.row.statement')}
            </Link>
          </Button>
        ) : null}
      </div>
    </li>
  );
}
