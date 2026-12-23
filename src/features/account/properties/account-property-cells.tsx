import { useTranslation } from 'react-i18next';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { useDayLabel } from '@/features/properties/mode/use-mode-labels';
import { missingText, type AccountPropertyRow } from './account-properties-model';

export function Unknown() {
  const { t } = useTranslation();
  return (
    <span className="text-foreground/70">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t('accountProperties.list.unknown')}</span>
    </span>
  );
}

export function ScheduledChange({ row, className }: { row: Pick<AccountPropertyRow, 'property'>; className?: string }) {
  const { t } = useTranslation();
  const dayLabel = useDayLabel();
  const change = row.property.scheduledModeChange;
  if (!change || change.status !== 'Scheduled') return null;

  return (
    <span className={className ?? 'break-words text-sm font-normal text-foreground/70'} data-testid="account-property-scheduled-change">
      {t(change.toMode === 'Long' ? 'propertyMode.notice.toLong' : 'propertyMode.notice.toShort', { date: dayLabel(change.effectiveDate) })}
    </span>
  );
}

export function ModeTag({ row }: { row: AccountPropertyRow }) {
  const { t } = useTranslation();
  return (
    <span className="flex min-w-0 max-w-full flex-col items-start gap-0.5">
      <span className="whitespace-nowrap">{t(row.mode === 'Long' ? 'accountProperties.mode.long' : 'accountProperties.mode.short')}</span>
      <ScheduledChange row={row} />
    </span>
  );
}

export function StateCell({ row }: { row: AccountPropertyRow }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {row.state?.kind === 'property' ? <StatusBadge kind="property" status={row.state.status} className="whitespace-nowrap" /> : null}
      {row.state?.kind === 'longRentProperty' ? <StatusBadge kind="longRentProperty" status={row.state.status} className="whitespace-nowrap" /> : null}
      {row.state === null ? <Unknown /> : null}
    </div>
  );
}

export function PropertyCode({ code }: { code: string }) {
  return <span className="shrink-0 rounded border bg-muted px-1 font-mono text-[0.6875rem] font-semibold leading-4">{code}</span>;
}

/** How much of the record is there, and what is not. The long-term properties have no such list, so theirs is not known. */
export function CompletenessCell({ row }: { row: AccountPropertyRow }) {
  const { t } = useTranslation();
  const missing = [...row.missing, ...row.advice];
  if (row.completeness === null) return missing.length > 0 ? <span className="text-xs text-muted-foreground">{missingText(missing, t)}</span> : <Unknown />;
  return (
    <div className="w-32 max-w-full space-y-1">
      <span aria-hidden="true" className="block h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${row.completeness}%` }} />
      </span>
      <span className="block break-words text-xs font-normal text-muted-foreground">
        {row.completeness}%{missing.length > 0 ? ` · ${missingText(missing, t, true)}` : ''}
      </span>
    </div>
  );
}

export function PeopleButton({ row, onWho }: { row: AccountPropertyRow; onWho: (row: AccountPropertyRow) => void }) {
  const { t } = useTranslation();
  if (row.people === null) return <Unknown />;
  return (
    <button
      type="button"
      className="inline-flex min-h-8 items-center rounded-sm text-left font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-11"
      aria-label={t('accountProperties.list.whoLabel', { count: row.people, name: row.property.name })}
      onClick={() => onWho(row)}
    >
      {t('accountProperties.list.people', { count: row.people })}
    </button>
  );
}
