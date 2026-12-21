import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { LongRentDeadline } from '@/types';
import { shortDay } from '../lib/rent-register';
import { deadlineTableRow, type DeadlineContext } from './deadlines-model';

export function DeadlineTable({ caption, items, context }: { caption: string; items: readonly LongRentDeadline[]; context: DeadlineContext }) {
  const { t, i18n } = useTranslation();
  const rows = items.map((item) => deadlineTableRow(item, context));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b text-left text-xs text-foreground/70">
            <th scope="col" className="py-2 pe-3 font-medium">{t('longRentDeadlines.table.date')}</th>
            <th scope="col" className="py-2 pe-3 font-medium">{t('longRentDeadlines.table.deadline')}</th>
            <th scope="col" className="py-2 pe-3 font-medium">{t('longRentDeadlines.table.tenant')}</th>
            <th scope="col" className="py-2 pe-3 text-end font-medium">{t('longRentDeadlines.table.amount')}</th>
            <th scope="col" className="py-2 pe-3 font-medium">{t('longRentDeadlines.table.status')}</th>
            <th scope="col" className="py-2 text-end font-medium">{t('longRentDeadlines.table.action')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.id} data-testid={`long-rent-deadline-${row.id}`}>
              <td className="whitespace-nowrap py-2 pe-3 tabular-nums">{shortDay(row.date, i18n.language)}</td>
              <th scope="row" className="py-2 pe-3 text-left font-medium">{row.title}</th>
              <td className="py-2 pe-3">
                <span className="block break-words">{row.tenant}</span>
                <span className="text-foreground/70">{row.propertyName}</span>
              </td>
              <td className="py-2 pe-3 text-end tabular-nums">{row.amount ?? '—'}</td>
              <td className={cn('py-2 pe-3', row.tone === 'danger' && 'font-medium text-danger-foreground')}>{row.when}</td>
              <td className="py-2 text-end">
                <Link to={row.href} className="inline-flex min-h-11 items-center font-medium text-primary-text hover:underline">
                  {t('longRentDeadlines.table.open')}
                  <span className="sr-only">{` · ${row.title} · ${row.tenant}`}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
