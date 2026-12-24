import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import type { VerificationCase } from '@/types/verification.types';
import { comparisonRows, type ComparisonOutcome } from './case-comparison-model';

const OUTCOME_LOOK: Record<ComparisonOutcome, { tone: StatusTone; text: string }> = {
  same: { tone: 'success', text: 'text-success-foreground' },
  valid: { tone: 'success', text: 'text-success-foreground' },
  different: { tone: 'danger', text: 'text-danger-foreground' },
  expired: { tone: 'danger', text: 'text-danger-foreground' },
  toCheck: { tone: 'warning', text: 'text-warning-foreground' },
};

export function CaseComparison({ item, today }: { item: VerificationCase; today: string }) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const rows = comparisonRows(item, today, i18n.language);
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('verification.workbench.data.none')}</p>;

  const field = (key: string) => t(`verification.workbench.data.row.${key}`);
  const read = (key: string) => t(`verification.workbench.data.read.${key}`);
  const outcome = (key: ComparisonOutcome) => t(`verification.workbench.data.outcome.${key}`);

  if (phone) {
    return (
      <div data-testid="workbench-comparison">
        <div aria-hidden="true" className="flex justify-between border-b px-1 pb-2 text-xs font-semibold text-muted-foreground">
          <span>{t('verification.workbench.data.field')}</span>
          <span>{t('verification.workbench.data.result')}</span>
        </div>
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.key} className="flex items-start justify-between gap-3 px-1 py-2 text-[0.8125rem]">
              <div className="min-w-0 break-words">
                <p className="font-semibold">{field(row.key)}</p>
                <p className="text-muted-foreground">{t('verification.workbench.data.readLine', { value: row.readValue ?? read(row.read) })}</p>
                <p className="text-muted-foreground">{t('verification.workbench.data.enteredLine', { value: row.entered || '—' })}</p>
              </div>
              <StatusPill tone={OUTCOME_LOOK[row.outcome].tone} icon={OUTCOME_LOOK[row.outcome].tone === 'success' ? Check : OUTCOME_LOOK[row.outcome].tone === 'danger' ? X : undefined} className="shrink-0">
                {outcome(row.outcome)}
              </StatusPill>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border" data-testid="workbench-comparison">
      <table aria-label={t('verification.workbench.data.title')} className="w-full text-[0.8125rem]">
        <thead className="bg-[var(--stone-50)] text-start">
          <tr>
            <th scope="col" className="h-9 px-3 text-start text-xs font-semibold text-foreground/75">{t('verification.workbench.data.field')}</th>
            <th scope="col" className="h-9 px-3 text-start text-xs font-semibold text-foreground/75">{t('verification.workbench.data.readColumn')}</th>
            <th scope="col" className="h-9 px-3 text-start text-xs font-semibold text-foreground/75">{t('verification.workbench.data.enteredColumn')}</th>
            <th scope="col" className="h-9 px-3 text-start text-xs font-semibold text-foreground/75">{t('verification.workbench.data.result')}</th>
          </tr>
        </thead>
        <tbody className="divide-y border-t">
          {rows.map((row) => (
            <tr key={row.key}>
              <td className="px-3 py-2.5 text-xs text-foreground/75">{field(row.key)}</td>
              <td className="break-words px-3 py-2.5">{row.readValue ?? read(row.read)}</td>
              <td className="break-words px-3 py-2.5">{row.entered || '—'}</td>
              <td className={cn('px-3 py-2.5 font-semibold', OUTCOME_LOOK[row.outcome].text)}>{outcome(row.outcome)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
