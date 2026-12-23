import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Euro, Plus, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { useWorkspace } from '@/hooks/use-workspace';
import { useHeldKeys } from '@/lib/hold-for-undo';
import { todayInRome } from '@/lib/stay-dates';
import { cn, formatCurrency } from '@/lib/utils';
import { useLeases } from '@/queries/use-leases';
import { useRentRegister } from '@/queries/use-rent-register';
import type { RentRegisterPage, RentRegisterRow } from '@/types';
import { BankStatementImportDialog } from './components/bank-statement-import-dialog';
import { RecordRentPaymentDialog } from './components/record-rent-payment-dialog';
import { RentMonthPicker } from './components/rent-month-picker';
import { RentReminderDialog } from './components/rent-reminder-dialog';
import { BANK_IMPORT_KEY } from './lib/bank-import';
import { isRentMonth, monthName, monthOfDate, rentStatusOfChip } from './lib/rent-register';
import { useRentsList } from './rents-list';

const LEASE_CREATE_PATH = '/app/long-rent/leases/new';
const PAGE_SIZE = 25;
const NO_ROWS: readonly RentRegisterRow[] = [];

function RentMonthNumbers({ data, month, dimmed }: { data: RentRegisterPage; month: string; dimmed: boolean }) {
  const { t, i18n } = useTranslation();
  const { counters } = data;
  const euros = (amount: number) => formatCurrency(amount);
  return (
    <p className={cn('text-sm tabular-nums text-muted-foreground', dimmed && 'opacity-60')} data-testid="rents-numbers">
      {t('longRentRents.stats.collected', { month: monthName(month, i18n.language, false) })}{' '}
      <strong className="text-foreground">{euros(counters.collected.amount)}</strong>{' '}
      {t('longRentRents.stats.collectedDelta', {
        count: counters.expected.count, paid: counters.collected.count, expected: euros(counters.expected.amount),
      })}
    </p>
  );
}

export function RentsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canManage = hasPermission('long-rent', 'lease.create');
  const held = useHeldKeys();

  const [params, setParams] = useSearchParams();
  const currentMonth = monthOfDate(todayInRome());
  const requestedMonth = params.get('mese');
  const month = isRentMonth(requestedMonth) ? requestedMonth : currentMonth;

  const [reminding, setReminding] = useState<RentRegisterRow | null>(null);
  const [recording, setRecording] = useState<{ row: RentRegisterRow | null } | null>(null);
  const [importing, setImporting] = useState(false);
  const recordRow = useCallback((row: RentRegisterRow) => setRecording({ row }), []);

  const actions = {
    canManage,
    held,
    onRecord: recordRow,
    onRemind: setReminding,
  };
  const definition = useRentsList(actions);
  const { state } = useListState(definition);
  const status = rentStatusOfChip(state.chip);

  const register = useRentRegister({ month, status, page: state.page, pageSize: PAGE_SIZE });
  const data = register.data;
  const counters = register.isPlaceholderData ? undefined : data?.counters;
  const list = useMemo(() => ({
    ...definition,
    chips: definition.chips?.map((chip) => {
      const key = chip.id === 'paid' ? 'collected' : chip.id;
      if (!counters || (key !== 'overdue' && key !== 'pending' && key !== 'collected')) return chip;
      return { ...chip, label: `${chip.label} · ${formatCurrency(counters[key].amount)}` };
    }),
  }), [definition, counters]);
  const showImport = canManage && data && !register.isError && data.counters.overdue.count + data.counters.pending.count > 0;
  const rows = data?.items ?? NO_ROWS;
  const shownMonth = data && isRentMonth(data.month) ? data.month : month;

  const monthIsEmpty = !!data && !register.isPlaceholderData && data.total === 0 && status === 'All';
  const leases = useLeases(undefined, { enabled: monthIsEmpty });
  const noContracts = monthIsEmpty && leases.isSuccess && leases.data.length === 0;

  const goToMonth = (next: string) => {
    const copy = new URLSearchParams(params);
    if (next === currentMonth) copy.delete('mese');
    else copy.set('mese', next);
    copy.delete('page');
    setParams(copy, { preventScrollReset: true });
  };

  const monthPicker = <RentMonthPicker month={month} currentMonth={currentMonth} onChange={goToMonth} />;

  return (
    <div className="min-w-0 space-y-3" data-testid="rents-page">
      <PageHeader
        title={t('nav.rents')}
        crumbs="auto"
        primary={
          canManage
            ? { label: t('longRentRents.actions.recordNew'), icon: Plus, onClick: () => setRecording({ row: null }), testId: 'rents-record-new' }
            : undefined
        }
        secondary={
          canManage && (!showImport || held.has(BANK_IMPORT_KEY))
            ? [
                {
                  label: t('longRentRents.bankImport.action'),
                  icon: Upload,
                  onClick: () => setImporting(true),
                  disabled: held.has(BANK_IMPORT_KEY),
                  testId: 'rents-import-statement',
                },
              ]
            : undefined
        }
        mobilePrimary="none"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
      {noContracts ? monthPicker : null}

      {data && !register.isError && !noContracts ? (
        <RentMonthNumbers data={data} month={shownMonth} dimmed={register.isPlaceholderData} />
      ) : null}

      {showImport && !noContracts ? (
        <div className="text-sm" data-testid="rents-import-hint">
          <span className="sr-only">{t('longRentRents.bankImport.hint')}</span>
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border bg-background px-3 font-medium text-primary disabled:opacity-60"
            disabled={held.has(BANK_IMPORT_KEY)}
            onClick={() => setImporting(true)}
            data-testid="rents-import-hint-button"
          >
            <Upload aria-hidden="true" className="size-4" />{t('longRentRents.bankImport.action')}
          </button>
        </div>
      ) : null}

      </div>

      {noContracts ? (
        <div className="rounded-lg border bg-card" data-testid="rents-no-contracts">
          <EmptyState
            icon={Euro}
            title={t('longRentRents.empty.noContractsTitle')}
            description={t('longRentRents.empty.noContractsDescription')}
            action={canManage ? { label: t('longRentRents.empty.noContractsAction'), href: LEASE_CREATE_PATH } : undefined}
          />
        </div>
      ) : (
        <ListView<RentRegisterRow>
          list={list}
          filterStart={monthPicker}
          mode="server"
          rows={rows}
          totalCount={data?.total}
          pageSize={PAGE_SIZE}
          isLoading={register.isLoading}
          isRefreshing={register.isPlaceholderData}
          isError={register.isError && !register.isLoading}
          error={register.error}
          errorTitle={t('longRentRents.loadError')}
          onRetry={() => void register.refetch()}
          chipCounts={{ overdue: counters?.overdue.count, pending: counters?.pending.count, paid: counters?.collected.count }}
          testId="rents-list"
        />
      )}

      {reminding ? (
        <RentReminderDialog
          key={reminding.id}
          row={reminding}
          onlinePaymentsAvailable={data?.onlinePaymentsAvailable ?? false}
          intervalHours={data?.reminderIntervalHours ?? 24}
          onClose={() => setReminding(null)}
        />
      ) : null}

      {recording ? (
        <RecordRentPaymentDialog key={recording.row?.id ?? 'choose'} row={recording.row ?? undefined} onClose={() => setRecording(null)} />
      ) : null}

      {importing ? <BankStatementImportDialog onClose={() => setImporting(false)} /> : null}
    </div>
  );
}
