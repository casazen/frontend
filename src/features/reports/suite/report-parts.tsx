import { useId, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { REPORT_COLORS } from './report-colors';

type Better = 'up' | 'down';

export interface DeltaProps {
  value: number | null;
  unit?: 'percent' | 'points';
  /** Which way is good for the host: a commission that grows is not. */
  better?: Better;
  /** What it is measured on: `format.onComparison`. */
  on?: string;
}

/** A change with its arrow and its words: the colour is never the only sign. Nothing when there is nothing to compare with. */
export function Delta({ value, unit = 'percent', better = 'up', on }: DeltaProps) {
  const { t, i18n } = useTranslation();
  if (value === null) return null;
  const rounded = Math.round(value);
  const Icon = rounded > 0 ? ArrowUp : rounded < 0 ? ArrowDown : ArrowRight;
  const good = rounded === 0 ? null : (rounded > 0) === (better === 'up');
  const text = new Intl.NumberFormat(i18n.language, { signDisplay: 'exceptZero' }).format(rounded);
  return (
    <span className={cn('inline-flex items-center gap-1 text-[13px] font-semibold leading-tight', good === true && 'text-[#166534]', good === false && 'text-[#b4232a]', good === null && 'text-(--stone-700)')}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{rounded === 0 ? t('reportsSuite.delta.same') : unit === 'points' ? t('reportsSuite.delta.points', { count: Math.abs(rounded), value: text }) : `${text}%`}{on ? ` ${on}` : ''}</span>
    </span>
  );
}

export function EstimateBadge() {
  const { t } = useTranslation();
  return <span className="ms-1.5 rounded-full border border-[#f5d49a] bg-[#fef4e2] px-2 py-px text-xs font-semibold text-[#8a4b05]">{t('reportsSuite.estimate')}</span>;
}

export interface KpiProps {
  label: string;
  /** Null when the number is not known: the tile says so, and never shows a zero in its place. */
  value: string | null;
  delta?: DeltaProps;
  note?: ReactNode;
  estimate?: boolean;
  testId?: string;
}

export function Kpi({ label, value, delta, note, estimate, testId }: KpiProps) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-(--stone-200) bg-card px-4 py-3.5" data-testid={testId}>
      <dt className="text-[13px] font-semibold leading-snug text-(--stone-700)">{label}{estimate ? <EstimateBadge /> : null}</dt>
      <dd className="flex flex-col gap-0.5">
        <span className={cn('break-words tabular-nums leading-tight', value === null ? 'py-1 text-sm text-(--stone-700)' : 'text-2xl font-bold text-(--ink-800)')}>
          {value ?? t('reportsSuite.notKnown')}
        </span>
        {delta ? <Delta {...delta} /> : null}
        {note ? <span className="text-[12.5px] leading-snug text-(--stone-600)">{note}</span> : null}
      </dd>
    </div>
  );
}

/** The numbers on top of a view: three in a row with `wide` (Panoramica), as many as they fit otherwise; two on a phone. */
export function KpiGrid({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <dl aria-label={label} className={cn('grid grid-cols-2 gap-3', wide ? 'lg:grid-cols-3' : 'md:grid-cols-[repeat(auto-fit,minmax(168px,1fr))]')}>
      {children}
    </dl>
  );
}

export interface WatchItem {
  key: string;
  title: string;
  text: string;
  linkLabel: string;
  to: string;
}

/** «Da guardare»: what asks for a decision, each with the page where to take it. Nothing at all when there is nothing. */
export function WatchList({ items }: { items: readonly WatchItem[] }) {
  const { t } = useTranslation();
  const id = useId();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="space-y-2.5" data-testid="report-suite-watch">
      <h2 id={id} className="text-base font-semibold">{t('reportsSuite.watch.title')}</h2>
      <ul className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
        {items.map((item) => (
          <li key={item.key} className="flex flex-col gap-1 rounded-lg border border-[#f5d49a] bg-[#fffaf1] px-4 py-3.5">
            <p className="text-[15px] font-semibold">{item.title}</p>
            <p className="text-sm text-(--stone-700)">{item.text}</p>
            <Link to={item.to} className="mt-auto inline-flex min-h-9 items-center self-start pt-1.5 text-sm font-semibold text-(--terra-800) underline underline-offset-4 pointer-coarse:min-h-11">
              {item.linkLabel}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface ReportTableColumn<Row> {
  key: string;
  label: string;
  number?: boolean;
  cell: (row: Row) => ReactNode;
}

export function ReportTable<Row>({ caption, columns, rows, rowKey }: {
  caption: string;
  columns: readonly ReportTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
}) {
  return (
    <div className="relative overflow-x-auto" role="region" aria-label={caption} tabIndex={0}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-(--stone-200)">
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cn('whitespace-nowrap px-2.5 py-2.5 text-[13px] font-semibold text-(--stone-700) first:ps-0 last:pe-0', column.number ? 'text-end' : 'text-start')}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-(--stone-200) last:border-b-0">
              {columns.map((column, index) => index === 0 ? (
                <th key={column.key} scope="row" className="whitespace-nowrap px-2.5 py-2.5 text-start font-normal first:ps-0">{column.cell(row)}</th>
              ) : (
                <td key={column.key} className={cn('whitespace-nowrap px-2.5 py-2.5 last:pe-0', column.number && 'text-end tabular-nums')}>{column.cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ReportCardProps {
  title: string;
  description?: ReactNode;
  /** The numbers of the chart as a table: with it the card has the button that swaps the two. */
  table?: ReactNode;
  className?: string;
  testId?: string;
  children: ReactNode;
}

export function ReportCard({ title, description, table, className, testId, children }: ReportCardProps) {
  const { t } = useTranslation();
  const id = useId();
  const [asTable, setAsTable] = useState(false);
  return (
    <section aria-labelledby={id} className={cn('min-w-0 rounded-lg border border-(--stone-200) bg-card p-4 md:p-5', className)} data-testid={testId}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold">{title}</h2>
          {description ? <p className="mt-0.5 text-[13.5px] text-(--stone-700)">{description}</p> : null}
        </div>
        {table ? (
          <Button type="button" variant="link" size="sm" className="h-auto shrink-0 px-0 py-1 pointer-coarse:min-h-11" aria-pressed={asTable} onClick={() => setAsTable((shown) => !shown)}>
            {t(asTable ? 'reportsSuite.chart.showChart' : 'reportsSuite.chart.showTable')}
          </Button>
        ) : null}
      </div>
      {asTable ? table : children}
    </section>
  );
}

export interface BarRow {
  key: string;
  label: string;
  note?: string;
  value: number;
  text: string;
  color?: string;
}

/** One bar for each row, all on the same scale, the number written beside it. `max` is the end of the scale (the longest bar when missing). */
export function BarList({ rows, max }: { rows: readonly BarRow[]; max?: number }) {
  const end = max ?? (Math.max(0, ...rows.map((row) => row.value)) || 1);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[minmax(96px,34%)_1fr_auto] items-center gap-3 text-sm">
          <span className="min-w-0 break-words">{row.label}{row.note ? <small className="block text-[12.5px] leading-tight text-(--stone-700)">{row.note}</small> : null}</span>
          <span aria-hidden="true" className="h-4.5 rounded bg-(--stone-100)">
            <span className="block h-full rounded-e" style={{ width: `${Math.min(100, (Math.max(0, row.value) / end) * 100)}%`, backgroundColor: row.color ?? REPORT_COLORS.current }} />
          </span>
          <b className="whitespace-nowrap font-semibold tabular-nums">{row.text}</b>
        </li>
      ))}
    </ul>
  );
}

export interface SharePart {
  key: string;
  label: string;
  /** Between 0 and 1. */
  share: number;
  color: string;
}

/** One bar cut in parts, with each part named beside its share. */
export function ShareBar({ title, parts, text }: { title?: string; parts: readonly SharePart[]; text: (share: number) => string }) {
  return (
    <div>
      {title ? <p className="mb-1.5 font-semibold">{title}</p> : null}
      <div aria-hidden="true" className="flex h-6 gap-0.5">
        {parts.filter((part) => part.share > 0).map((part) => <span key={part.key} className="rounded-[3px]" style={{ width: `${part.share * 100}%`, backgroundColor: part.color }} />)}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
        {parts.map((part) => (
          <li key={part.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ backgroundColor: part.color }} />
            {part.label} <b className="font-semibold tabular-nums">{text(part.share)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
