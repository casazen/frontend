import { useTranslation } from 'react-i18next';
import type { ReportNight, ReportNightsMonth } from '@/api/report-suite-views.api';
import { REPORT_COLORS } from './report-colors';
import { monthName } from './report-periods';

const COLORS: Record<ReportNight, string> = {
  Sold: REPORT_COLORS.current,
  Held: REPORT_COLORS.current,
  Free: REPORT_COLORS.free,
  Isolated: REPORT_COLORS.isolated,
  Closed: REPORT_COLORS.closed,
  NotYet: 'transparent',
};

const LEGEND = ['Sold', 'Free', 'Isolated', 'Closed'] as const;

export function ReportNightsGrid({ caption, month }: { caption: string; month: ReportNightsMonth }) {
  const { t, i18n } = useTranslation();
  const days = Array.from({ length: month.rows[0]?.nights.length ?? 0 }, (_, index) => index + 1);
  return (
    <>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
        {LEGEND.map((night) => (
          <li key={night} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ backgroundColor: COLORS[night] }} />
            {t(`reportsSuite.nights.${night}`)}
          </li>
        ))}
      </ul>
      <div className="relative overflow-x-auto" role="region" aria-label={caption} tabIndex={0}>
        <table className="w-full min-w-[860px] table-fixed border-separate border-spacing-0.5 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky start-0 z-10 w-28 bg-card text-start text-xs font-semibold capitalize text-(--stone-700) md:w-36">{monthName(month.month, i18n.language)}</th>
              {days.map((day) => <th key={day} scope="col" className="text-center text-xs font-semibold tabular-nums text-(--stone-700)">{day}</th>)}
            </tr>
          </thead>
          <tbody>
            {month.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="sticky start-0 z-10 truncate bg-card pe-2 text-start font-semibold" title={row.name}>{row.name}</th>
                {row.nights.map((night, index) => (
                  <td key={index} className="h-7 rounded-[3px] p-0" style={{ backgroundColor: COLORS[night] }} title={`${index + 1}: ${t(`reportsSuite.nights.${night}`)}`} data-night={night}>
                    <span className="sr-only">{t(`reportsSuite.nights.${night}`)}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
