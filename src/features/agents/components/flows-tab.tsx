import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState, type EmptyStateAction } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Select } from '@/components/ui/select';
import { useCurrentUser } from '@/queries/use-users';
import type { AgentFlowSummary } from '@/types/agents.types';
import { FLOW_AUTHORS, FLOW_FILTERS, FLOW_PARTS, filterFlows, NO_FLOW_FILTERS, type FlowAuthor, type FlowPart } from '../agents-model';
import { FlowTable } from './flow-table';
import { ListLoading, NothingFound } from './list-states';

const ALWAYS_THERE: ReadonlySet<string> = new Set(['all', 'active', 'testing', 'paused']);

interface FlowsTabProps {
  flows: readonly AgentFlowSummary[] | undefined;
  error: unknown;
  onRetry: () => void;
  phone: boolean;
  onOpenBuiltin: (flow: AgentFlowSummary) => void;
  emptyAction?: EmptyStateAction;
}

export function FlowsTab({ flows, error, onRetry, phone, onOpenBuiltin, emptyAction }: FlowsTabProps) {
  const { t } = useTranslation();
  const { user } = useCurrentUser();
  const [filters, setFilters] = useState(NO_FLOW_FILTERS);
  const change = (part: Partial<typeof filters>) => setFilters((current) => ({ ...current, ...part }));

  if (error && !flows) return <ErrorState title={t('agents.list.loadError')} error={error} onRetry={onRetry} testId="agent-flows-error" />;
  if (!flows) return <ListLoading testId="agent-flows-loading" />;
  if (flows.length === 0) {
    return <div data-testid="agent-flows-empty"><EmptyState icon={Sparkles} title={t('agents.list.empty.title')} description={t('agents.list.empty.text')} action={emptyAction} /></div>;
  }

  const inEveryStatus = filterFlows(flows, { ...filters, status: 'all' }, user?.id);
  const count = (status: (typeof FLOW_FILTERS)[number]) => (status === 'all' ? inEveryStatus.length : inEveryStatus.filter((flow) => flow.status === status).length);
  const shown = filterFlows(flows, filters, user?.id);
  const chosen = Number(filters.part !== null) + Number(filters.author !== null);

  return (
    <div className="space-y-3">
      <FilterRow
        label={t('listView.filters.title')}
        search={<FilterSearchInput label={t('agents.list.search')} placeholder={t('agents.list.search')} value={filters.text} onChange={(event) => change({ text: event.target.value })} />}
        pillsLabel={t('agents.list.byStatus')}
        pills={FLOW_FILTERS.filter((status) => ALWAYS_THERE.has(status) || filters.status === status || count(status) > 0).map((status) => (
          <FilterPill key={status} aria-pressed={filters.status === status} count={count(status)} onClick={() => change({ status })} data-testid={`agent-filter-${status}`}>
            {t(`agents.list.filter.${status}`)}
          </FilterPill>
        ))}
        end={(
          <FiltersMenu count={chosen} onClear={chosen > 0 ? () => change({ part: null, author: null }) : undefined}>
            <FiltersFields>
              <label className="block text-sm font-semibold">
                {t('agents.list.columns.contains')}
                <Select className="h-11 font-normal" wrapperClassName="mt-1.5" value={filters.part ?? ''} onChange={(event) => change({ part: (event.target.value || null) as FlowPart | null })}>
                  <option value="">{t('agents.list.everything')}</option>
                  {FLOW_PARTS.map((part) => <option key={part} value={part}>{t(`agents.list.part.${part}`)}</option>)}
                </Select>
              </label>
              <label className="block text-sm font-semibold">
                {t('agents.list.createdBy')}
                <Select className="h-11 font-normal" wrapperClassName="mt-1.5" value={filters.author ?? ''} onChange={(event) => change({ author: (event.target.value || null) as FlowAuthor | null })}>
                  <option value="">{t('agents.list.anyone')}</option>
                  {FLOW_AUTHORS.map((author) => <option key={author} value={author}>{t(`agents.list.author.${author}`)}</option>)}
                </Select>
              </label>
            </FiltersFields>
          </FiltersMenu>
        )}
      />
      {shown.length === 0
        ? <NothingFound onClear={() => setFilters(NO_FLOW_FILTERS)}>{t('agents.list.nothing')}</NothingFound>
        : <FlowTable flows={shown} phone={phone} userId={user?.id} onOpenBuiltin={onOpenBuiltin} />}
    </div>
  );
}
