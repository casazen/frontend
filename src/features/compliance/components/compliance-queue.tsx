import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterPill, FilterRow, FilterSearchInput } from '@/components/shared/filter-row';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { Button } from '@/components/ui/button';

interface ComplianceQueueProps<Row> {
  rows: readonly Row[];
  textOf: (row: Row) => string;
  needsAction: (row: Row) => boolean;
  children: (row: Row) => ReactNode;
  testId?: string;
}

export function ComplianceQueue<Row>({ rows, textOf, needsAction, children, testId }: ComplianceQueueProps<Row>) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [actionOnly, setActionOnly] = useState(false);
  const pending = rows.filter(needsAction);
  const ordered = actionOnly ? pending : [...pending, ...rows.filter(row => !needsAction(row))];
  const visible = ordered.filter(row => matchesSearch(textOf(row), query));
  const filtering = actionOnly || query.trim().length > 0;
  const clear = () => {
    setQuery('');
    setActionOnly(false);
  };

  return (
    <div className="min-w-0 space-y-3">
      {(rows.length > 1 || filtering) && (
        <FilterRow
          label={t('listView.filters.title')}
          search={<FilterSearchInput label={t('commandPalette.title')} placeholder={t('commandPalette.title')} value={query} onChange={(event) => setQuery(event.target.value)} />}
          pillsLabel={t('listView.chips.label')}
          pills={
            <>
              <FilterPill aria-pressed={!actionOnly} count={rows.length} onClick={() => setActionOnly(false)}>{t('listView.filters.all')}</FilterPill>
              <FilterPill aria-pressed={actionOnly} onClick={() => setActionOnly(true)}>{t('listView.chips.needAttention', { count: pending.length })}</FilterPill>
            </>
          }
        />
      )}
      <ul role="list" className="divide-y divide-border border-y bg-card" data-testid={testId}>{visible.map(children)}</ul>
      {filtering && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-muted-foreground">{t('listView.count', { count: visible.length })}</p>
          <Button type="button" variant="link" className="min-h-11" onClick={clear}>{t('listView.clear')}</Button>
        </div>
      )}
    </div>
  );
}
