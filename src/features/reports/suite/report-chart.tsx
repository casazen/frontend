import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { REPORT_COLORS } from './report-colors';
import { ReportCard, ReportTable } from './report-parts';

export interface ChartPoint {
  key: string;
  /** Under the axis. */
  label: string;
  /** In the tooltip and in the table. */
  name: string;
  current: number | null;
  previous?: number | null;
  /** Days of it are still to pass: its bar is hatched. */
  open?: boolean;
}

interface ReportChartProps {
  title: string;
  description?: string;
  kind: 'bars' | 'lines';
  points: readonly ChartPoint[];
  currentName: string;
  /** Empty without a comparison: the second series is not drawn. */
  previousName: string;
  text: (value: number) => string;
  /** On the axis, when shorter than `text`. */
  axisText?: (value: number) => string;
  max?: number;
  className?: string;
  testId?: string;
}

/** The ends of the axis: round numbers, never more than six. */
export function axisTicks(top: number): number[] {
  if (top <= 0) return [0, 1];
  const rough = top / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((unit) => unit >= rough) ?? 10 * power;
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, index) => Number((index * step).toPrecision(12)));
}

const HATCH = `repeating-linear-gradient(135deg, ${REPORT_COLORS.current} 0 3px, #8fb0b1 3px 6px)`;

export function ReportChart({ title, description, kind, points, currentName, previousName, text, axisText = text, max, className, testId }: ReportChartProps) {
  const { t } = useTranslation();
  const compared = previousName !== '';
  const values = points.flatMap((point) => [point.current, compared ? point.previous ?? null : null]).filter((value): value is number => value !== null);
  const ticks = max ? [0, 1, 2, 3, 4].map((step) => (max / 4) * step) : axisTicks(Math.max(0, ...values));
  const top = ticks[ticks.length - 1];
  const height = (value: number) => `${(Math.max(0, value) / top) * 100}%`;
  const every = Math.max(1, Math.ceil(points.length / 12));

  const line = (pick: (point: ChartPoint) => number | null | undefined) => {
    let started = false;
    return points.map((point, index) => {
      const value = pick(point);
      if (value === null || value === undefined) {
        started = false;
        return '';
      }
      const command = `${started ? 'L' : 'M'}${((index + 0.5) / points.length) * 100} ${100 - (Math.max(0, value) / top) * 100}`;
      started = true;
      return command;
    }).join(' ');
  };

  const table = (
    <ReportTable
      caption={title}
      rows={points}
      rowKey={(point) => point.key}
      columns={[
        { key: 'name', label: t('reportsSuite.chart.when'), cell: (point) => point.name },
        { key: 'current', label: currentName, number: true, cell: (point) => (point.current === null ? '–' : text(point.current)) },
        ...(compared ? [{ key: 'previous', label: previousName, number: true, cell: (point: ChartPoint) => (point.previous === null || point.previous === undefined ? '–' : text(point.previous)) }] : []),
      ]}
    />
  );

  return (
    <ReportCard title={title} description={description} table={table} className={className} testId={testId}>
      {compared ? (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
          {[[currentName, REPORT_COLORS.current], [previousName, kind === 'bars' ? REPORT_COLORS.previous : REPORT_COLORS.previousLine]].map(([name, color], index) => (
            <li key={index} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={kind === 'bars' ? 'size-3 rounded-[3px]' : 'h-0.5 w-4 rounded-full'} style={{ backgroundColor: color }} />
              {name}
            </li>
          ))}
        </ul>
      ) : null}
      <div role="img" aria-label={t('reportsSuite.chart.label', { title })} className="flex gap-2">
        <div aria-hidden="true" className="relative w-auto text-xs tabular-nums text-(--stone-700)">
          <span className="invisible block h-0 whitespace-nowrap">{axisText(top)}</span>
          {ticks.map((tick) => <span key={tick} className="absolute end-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `calc((100% - 1.5rem) * ${1 - tick / top})` }}>{axisText(tick)}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52 md:h-60">
            {ticks.map((tick) => <span key={tick} aria-hidden="true" className="absolute inset-x-0 border-t border-(--stone-200)" style={{ bottom: height(tick) }} />)}
            {kind === 'lines' ? (
              <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                {compared ? <path d={line((point) => point.previous)} fill="none" stroke={REPORT_COLORS.previousLine} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" /> : null}
                <path d={line((point) => point.current)} fill="none" stroke={REPORT_COLORS.current} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            ) : null}
            <div className="absolute inset-0 flex">
              {points.map((point, index) => (
                <div key={point.key} className="group/column relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 px-[8%] hover:bg-(--stone-900)/4">
                  {kind === 'bars' ? (
                    <>
                      {compared ? <span className="w-1/2 max-w-5 rounded-t" style={{ height: height(point.previous ?? 0), backgroundColor: REPORT_COLORS.previous }} /> : null}
                      <span className="w-1/2 max-w-5 rounded-t" style={{ height: height(point.current ?? 0), background: point.open ? HATCH : REPORT_COLORS.current }} />
                    </>
                  ) : point.current !== null ? (
                    <span className="absolute size-2 translate-y-1/2 rounded-full ring-2 ring-white" style={{ bottom: height(point.current), backgroundColor: REPORT_COLORS.current }} />
                  ) : null}
                  <span
                    className={cn(
                      'pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md group-hover/column:block',
                      index < points.length / 2 ? 'start-1/2' : 'end-1/2',
                    )}
                  >
                    <b className="block font-semibold">{point.name}</b>
                    <span className="block tabular-nums">{compared ? `${currentName}: ` : ''}{point.current === null ? '–' : text(point.current)}</span>
                    {compared ? <span className="block tabular-nums">{previousName}: {point.previous === null || point.previous === undefined ? '–' : text(point.previous)}</span> : null}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="flex h-6 items-end text-xs text-(--stone-700)">
            {points.map((point, index) => (
              <span key={point.key} className={cn('min-w-0 flex-1 text-center', points.length > 8 && index % 2 === 1 && 'max-md:invisible')}>
                <span className="inline-block whitespace-nowrap">{index % every === 0 ? point.label : ''}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </ReportCard>
  );
}
