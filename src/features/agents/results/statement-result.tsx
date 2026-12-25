import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { useAgencyPlan } from '@/hooks/use-agency-plan';
import { formatStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { useOwnerMonthlyStatement } from '@/queries/use-owner-monthly-statement';
import { FactList } from '../components/agent-parts';
import { NothingHere, ResultCard, ResultLoading } from './result-parts';

/** The month of an owner: the totals of its own page, one group for each currency. */
export function StatementResult({ url, ownerId, period }: { url: string; ownerId: string; period: string }) {
  const { t, i18n } = useTranslation();
  const plan = useAgencyPlan();
  const statement = useOwnerMonthlyStatement(plan.isAgency ? ownerId : undefined, period);
  if (!plan.isLoading && !plan.failed && !plan.isAgency) return null;
  const month = formatStayDate(`${period}-01`, i18n.language, { month: 'long', year: 'numeric' });
  const { data } = statement;
  const failed = plan.failed || statement.isError;
  return (
    <ResultCard
      title={data ? t('agents.results.statement.of', { name: data.ownerName, month }) : t('agents.results.statement.title')}
      testId="agent-result-statement"
      open={{ to: url, label: t('agents.results.statement.open') }}
    >
      {failed ? <ErrorState title={t('agents.results.statement.loadError')} error={statement.error ?? undefined} onRetry={() => (plan.failed ? plan.retry() : void statement.refetch())} testId="agent-result-statement-error" />
        : !data ? <ResultLoading />
          : data.totals.length === 0 ? <NothingHere>{t('agents.results.statement.none')}</NothingHere>
            : data.totals.map(({ currency, stay, channelCommission, agencyCommission, costs, expenses, ownerNet }) => {
              const money = (amount: number) => formatCurrency(amount, currency);
              return (
                <FactList key={currency} className="not-first:mt-4" facts={[
                  { term: t('agents.results.statement.stays'), value: money(stay) },
                  { term: t('agents.results.statement.commissions'), value: money(channelCommission + agencyCommission) },
                  { term: t('agents.results.statement.costs'), value: money(costs + expenses) },
                  { term: t('agents.results.statement.net'), value: money(ownerNet) },
                ]} />
              );
            })}
    </ResultCard>
  );
}
