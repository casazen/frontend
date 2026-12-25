import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { monthRange, nextPayout } from '@/features/owner-accounting/monthly-statement/monthly-statement-model';
import { useAgencyPlan } from '@/hooks/use-agency-plan';
import { formatStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { useOwnerPayoutSchedule } from '@/queries/use-owner-monthly-statement';
import { FactList } from '../components/agent-parts';
import type { AgentResult } from './proof-model';
import { NothingHere, ResultCard, ResultLoading } from './result-parts';

type Payouts = Extract<AgentResult, { kind: 'payouts' }>;

/** The transfers to the owners in a month: the totals of their own page, one group for each currency. */
export function PayoutsResult({ payouts }: { payouts: Payouts }) {
  const { t, i18n } = useTranslation();
  const plan = useAgencyPlan();
  if (!plan.isLoading && !plan.failed && !plan.isAgency) return null;
  const month = formatStayDate(`${payouts.period}-01`, i18n.language, { month: 'long', year: 'numeric' });
  return (
    <ResultCard title={t('agents.results.payouts.of', { month })} testId="agent-result-payouts" open={{ to: payouts.url, label: t('agents.results.payouts.open') }}>
      {plan.failed ? <ErrorState title={t('agents.results.payouts.loadError')} onRetry={() => plan.retry()} testId="agent-result-payouts-error" />
        : plan.isAgency ? <Totals payouts={payouts} /> : <ResultLoading />}
    </ResultCard>
  );
}

function Totals({ payouts: { ownerId, period } }: { payouts: Payouts }) {
  const { t, i18n } = useTranslation();
  const [year, month] = period.split('-').map(Number);
  const schedule = useOwnerPayoutSchedule({ ...monthRange({ year, month }), ...(ownerId ? { ownerId } : {}) });
  if (schedule.isError) return <ErrorState title={t('agents.results.payouts.loadError')} error={schedule.error} onRetry={() => void schedule.refetch()} testId="agent-result-payouts-error" />;
  if (!schedule.data) return <ResultLoading />;
  const { rows, totals } = schedule.data;
  if (rows.length === 0) return <NothingHere>{t('agents.results.payouts.none')}</NothingHere>;
  const next = nextPayout(rows);
  return (
    <>
      {totals.map(({ currency, upcoming, past }) => (
        <FactList key={currency} className="not-first:mt-4" facts={[
          { term: t('agents.results.payouts.toPay'), value: formatCurrency(upcoming, currency) },
          { term: t('agents.results.payouts.paid'), value: formatCurrency(past, currency) },
        ]} />
      ))}
      {next ? <p className="mt-3 text-sm text-(--stone-700)">{t('agents.results.payouts.next', { date: formatStayDate(next.date, i18n.language, { day: 'numeric', month: 'long' }), names: next.owners.join(', ') })}</p> : null}
    </>
  );
}
