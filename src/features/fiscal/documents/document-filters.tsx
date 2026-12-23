import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterPill, FilterRow, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  DOCUMENT_DAY_LIMITS,
  DOCUMENT_KIND_OPTIONS,
  DOCUMENT_SOURCE_OPTIONS,
  DOCUMENT_STATUS_OPTIONS,
  hasActiveFilters,
  secondaryFilterCount,
  type DocumentFilters,
  type PeriodProblem,
} from './document-model';

interface DocumentFilterBarProps {
  filters: DocumentFilters;
  problem: PeriodProblem | null;
  onChange: (filters: DocumentFilters) => void;
  onReset: () => void;
}

export function DocumentFilterBar({ filters, problem, onChange, onReset }: DocumentFilterBarProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const set = (part: keyof DocumentFilters, value: string) => onChange({ ...filters, [part]: value });
  const alert = problem ? (
    <p role="alert" className="text-sm text-destructive" data-testid="fiscal-documents-period-problem" data-problem={problem}>
      {t(problem === 'order' ? 'fiscalDocuments.list.filters.dateOrder' : 'fiscalDocuments.list.filters.dateRange')}
    </p>
  ) : null;

  return (
    <div className="space-y-2" data-testid="fiscal-documents-filters">
      <FilterRow
        label={t('fiscalDocuments.list.filters.label')}
        pillsLabel={t('fiscalDocuments.list.filters.status')}
        pillsTestId="fiscal-documents-status"
        pills={['', ...DOCUMENT_STATUS_OPTIONS].map((status) => (
          <FilterPill key={status || 'all'} aria-pressed={filters.status === status} onClick={() => set('status', status)} data-testid={`fiscal-documents-status-${status || 'all'}`}>
            {t(status ? `fiscalDocuments.list.filters.statuses.${status}` : 'fiscalDocuments.list.filters.all')}
          </FilterPill>
        ))}
        end={
          <FiltersMenu
            open={open}
            onOpenChange={setOpen}
            count={secondaryFilterCount(filters)}
            onClear={hasActiveFilters(filters) ? onReset : undefined}
            clearLabel={t('fiscalDocuments.list.filters.reset')}
            clearTestId="fiscal-documents-reset"
            triggerTestId="fiscal-documents-filters-button"
            panelTestId="fiscal-documents-filters-panel"
          >
            <FiltersFields>
              <Field label={t('fiscalDocuments.list.filters.from')} className="min-w-0">
                <Input
                  type="date"
                  value={filters.from}
                  min={DOCUMENT_DAY_LIMITS.min}
                  max={DOCUMENT_DAY_LIMITS.max}
                  onChange={(event) => set('from', event.target.value)}
                  data-testid="fiscal-documents-from"
                />
              </Field>
              <Field label={t('fiscalDocuments.list.filters.to')} className="min-w-0">
                <Input
                  type="date"
                  value={filters.to}
                  min={DOCUMENT_DAY_LIMITS.min}
                  max={DOCUMENT_DAY_LIMITS.max}
                  onChange={(event) => set('to', event.target.value)}
                  data-testid="fiscal-documents-to"
                />
              </Field>
              <Field label={t('fiscalDocuments.list.filters.kind')} className="min-w-0">
                <Select value={filters.kind} onChange={(event) => set('kind', event.target.value)} data-testid="fiscal-documents-kind">
                  <option value="">{t('fiscalDocuments.list.filters.all')}</option>
                  {DOCUMENT_KIND_OPTIONS.map((kind) => (
                    <option key={kind} value={kind}>
                      {t(`fiscalDocuments.list.kind.${kind}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('fiscalDocuments.list.filters.source')} className="min-w-0">
                <Select value={filters.source} onChange={(event) => set('source', event.target.value)} data-testid="fiscal-documents-source">
                  <option value="">{t('fiscalDocuments.list.filters.all')}</option>
                  {DOCUMENT_SOURCE_OPTIONS.map((source) => (
                    <option key={source} value={source}>
                      {t(`fiscalDocuments.list.source.${source}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              {alert}
            </FiltersFields>
          </FiltersMenu>
        }
      />
      {open ? null : alert}
    </div>
  );
}
