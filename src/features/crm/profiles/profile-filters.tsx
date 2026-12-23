import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { GUEST_LOCALE_OPTIONS } from '@/features/checkin/lib/guest-locale';
import { CRM_CHANNELS } from '@/features/crm/lib/crm-labels';
import type { CrmProfileSort } from '@/types/crm.types';
import { PROFILE_SORTS, type EmailFilter, type ProfileFilterPatch, type ProfileFilterState } from './profile-filter-state';

const TEXT_DEBOUNCE_MS = 350;

const MIN_STAYS_CHOICES = [1, 2, 3, 5, 10];

/**
 * A text that is typed: it shows at once and goes to the address, trimmed, a moment after the last key, on Enter or when the field loses
 * the focus. It follows the address when that changes by itself (Back, "Clear filters") and never overwrites what is being typed: the
 * space after "mario" stays in the box while the host goes on with "rossi", though the address has "mario".
 */
function useCommittedText(value: string, onCommit: (text: string) => void) {
  const [draft, setDraft] = useState(value);
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setDraft(value);
      setSent(value);
    }
  }

  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    const text = draft.trim();
    if (text === sent) return undefined;
    const timer = setTimeout(() => {
      setSent(text);
      commit.current(text);
    }, TEXT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, sent]);

  const flush = () => {
    const text = draft.trim();
    if (text === sent) return;
    setSent(text);
    onCommit(text);
  };
  return { draft, setDraft, flush };
}

interface TextFilterProps {
  label: string;
  value: string;
  onCommit: (text: string) => void;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
}

function TextFilter({ label, value, onCommit, placeholder, hint, maxLength }: TextFilterProps) {
  const { draft, setDraft, flush } = useCommittedText(value, onCommit);
  return (
    <Field label={label} hint={hint}>
      <Input
        value={draft}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={flush}
        onKeyDown={(event) => {
          if (event.key === 'Enter') flush();
        }}
      />
    </Field>
  );
}

function SearchBox({ value, onCommit }: { value: string; onCommit: (text: string) => void }) {
  const { t } = useTranslation();
  const { draft, setDraft, flush } = useCommittedText(value, onCommit);
  return (
    <form
      role="search"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        flush();
      }}
    >
      <FilterSearchInput
        label={t('crm.filters.search.label')}
        title={t('crm.filters.search.hint')}
        name="q"
        value={draft}
        placeholder={t('crm.filters.search.placeholder')}
        onChange={(event) => setDraft(event.target.value)}
      />
    </form>
  );
}

type OnFilterChange = (patch: ProfileFilterPatch, options?: { replace?: boolean }) => void;

interface FilterPanelProps {
  filters: ProfileFilterState;
  onChange: OnFilterChange;
}

function FilterPanel({ filters, onChange }: FilterPanelProps) {
  const { t } = useTranslation();
  const minStays = [...new Set([...MIN_STAYS_CHOICES, ...(filters.minStays === null ? [] : [filters.minStays])])].sort((a, b) => a - b);

  return (
    <FiltersFields>
      <Field label={t('crm.filters.sort.label')}>
        <Select value={filters.sort} onChange={(event) => onChange({ sort: event.target.value as CrmProfileSort })}>
          {PROFILE_SORTS.map((entry) => (
            <option key={entry.sort} value={entry.sort}>
              {t(entry.labelKey)}
            </option>
          ))}
        </Select>
      </Field>
      <TextFilter
        label={t('crm.filters.country.label')}
        value={filters.country}
        placeholder={t('crm.filters.country.placeholder')}
        hint={t('crm.filters.country.hint')}
        maxLength={100}
        onCommit={(country) => onChange({ country }, { replace: true })}
      />
      <Field label={t('crm.filters.language.label')}>
        <Select value={filters.language} onChange={(event) => onChange({ language: event.target.value })}>
          <option value="">{t('crm.filters.language.all')}</option>
          {GUEST_LOCALE_OPTIONS.map((option) => (
            <option key={option.locale} value={option.locale}>
              {t(option.nameKey)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('crm.filters.channel.label')}>
        <Select value={filters.channel} onChange={(event) => onChange({ channel: event.target.value })}>
          <option value="">{t('crm.filters.channel.all')}</option>
          {CRM_CHANNELS.map((entry) => (
            <option key={entry.channel} value={entry.channel}>
              {t(entry.labelKey)}
            </option>
          ))}
        </Select>
      </Field>
      <TextFilter
        label={t('crm.filters.tag.label')}
        value={filters.tag}
        placeholder={t('crm.filters.tag.placeholder')}
        maxLength={40}
        onCommit={(tag) => onChange({ tag }, { replace: true })}
      />
      <Field label={t('crm.filters.minStays.label')}>
        <Select
          value={filters.minStays === null ? '' : String(filters.minStays)}
          onChange={(event) => onChange({ minStays: event.target.value ? Number(event.target.value) : null })}
        >
          <option value="">{t('crm.filters.minStays.any')}</option>
          {minStays.map((count) => (
            <option key={count} value={count}>
              {t('crm.filters.minStays.option', { count })}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('crm.filters.email.label')}>
        <Select value={filters.email} onChange={(event) => onChange({ email: event.target.value as EmailFilter })}>
          <option value="any">{t('crm.filters.email.any')}</option>
          <option value="reachable">{t('crm.filters.email.reachable')}</option>
          <option value="unreachable">{t('crm.filters.email.unreachable')}</option>
        </Select>
      </Field>
    </FiltersFields>
  );
}

interface ProfileFiltersProps {
  filters: ProfileFilterState;
  activeCount: number;
  hasFilters: boolean;
  pills?: ReactNode;
  onChange: OnFilterChange;
  onClear: () => void;
}

export function ProfileFilters({ filters, activeCount, hasFilters, pills, onChange, onClear }: ProfileFiltersProps) {
  const { t } = useTranslation();
  return (
    <FilterRow
      testId="crm-filters"
      label={t('crm.filters.region')}
      search={<SearchBox value={filters.search} onCommit={(search) => onChange({ search }, { replace: true })} />}
      pillsLabel={t('crm.overview.label')}
      pillsTestId="crm-overview"
      pills={pills}
      end={
        <FiltersMenu count={activeCount} onClear={hasFilters ? onClear : undefined} clearLabel={t('crm.filters.clear')} clearTestId="crm-filters-clear" triggerTestId="crm-filters-toggle" panelTestId="crm-filters-panel">
          <FilterPanel filters={filters} onChange={onChange} />
        </FiltersMenu>
      }
    />
  );
}
